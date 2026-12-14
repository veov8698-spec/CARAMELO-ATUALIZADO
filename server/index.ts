import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { PrismaClient } from '@prisma/client';
import { INITIAL_USERS } from '../src/data/initialData';
import { asaasService } from './services/asaasService';
import { syncInitialSkins } from './syncSkins';
import { ensureEconomyDefaults } from './syncEconomy';
import {
  DEFAULT_CUSTOM_COIN_BRL_VALUE,
  DEFAULT_MIN_CUSTOM_COINS,
} from '../src/data/currencyConfig';
import {
  clearSessionCookie,
  hashPassword,
  isSelfOrAdmin,
  requireAdmin,
  requireAuth,
  sanitizeUserForClient,
  setSessionCookie,
  signSessionToken,
  validateAuthEnvironment,
  verifyAsaasWebhookToken,
  verifyPassword,
  type AuthenticatedRequest,
} from './auth';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const prisma = new PrismaClient();
const app = express();
const port = process.env.PORT || 3001;

validateAuthEnvironment();
app.set('trust proxy', 1);

const configuredOrigins = (process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

app.use(
  cors({
    origin(origin, callback) {
      if (!origin) return callback(null, true);
      if (configuredOrigins.includes(origin)) return callback(null, true);
      try {
        const parsed = new URL(origin);
        const host = parsed.hostname;
        if (
          host === 'localhost' ||
          host === '127.0.0.1' ||
          host.startsWith('192.168.') ||
          host.startsWith('10.') ||
          origin.startsWith('capacitor://') ||
          origin.startsWith('ionic://')
        ) {
          return callback(null, true);
        }
        if (configuredOrigins.length === 0 && parsed.protocol === 'https:') {
          return callback(null, true);
        }
      } catch {
        // Ignora origin inválida
      }
      return callback(null, false);
    },
    credentials: true,
  }),
);
app.use(express.json({ limit: '5mb' }));

// Servir arquivos estáticos do frontend (pasta dist compilada pelo Vite)
let distPath = path.resolve(process.cwd(), 'dist');
if (!fs.existsSync(distPath)) {
  distPath = path.join(__dirname, 'dist');
}
if (!fs.existsSync(distPath)) {
  distPath = path.join(__dirname, '../dist');
}

// Headers apropriados para download de APK no Express em produção
app.get('/download/:file', (req, res, next) => {
  const safeName = path.basename(String(req.params.file || ''));
  if (!safeName.toLowerCase().endsWith('.apk')) return next();
  const candidates = [
    path.join(distPath, 'download', safeName),
    path.resolve(process.cwd(), 'public', 'download', safeName),
  ];
  const found = candidates.find((p) => fs.existsSync(p) && fs.statSync(p).isFile());
  if (!found) return res.status(404).json({ error: 'APK não encontrado.' });
  res.setHeader('Content-Type', 'application/vnd.android.package-archive');
  res.setHeader('Content-Disposition', `attachment; filename="${safeName}"`);
  res.setHeader('Cache-Control', 'no-cache');
  res.sendFile(found);
});

app.use(express.static(distPath));

async function loadActiveUserOrReject(userId: string, res: express.Response) {
  const user = await prisma.user.findUnique({ where: { id: userId } });
  if (!user) {
    res.status(404).json({ error: 'Usuário não encontrado.' });
    return null;
  }
  if (user.status === 'Banido') {
    res.status(403).json({ error: 'Esta conta foi banida da quebrada.' });
    return null;
  }
  return user;
}

// Seed Endpoint (Sincroniza skins/preços e popula usuários iniciais apenas no bootstrap ou por admin)
app.post('/api/seed', async (req: AuthenticatedRequest, res) => {
  try {
    const userCount = await prisma.user.count();
    if (userCount > 0) {
      return requireAuth(req, res, () =>
        requireAdmin(req, res, async () => {
          await syncInitialSkins(prisma);
          await ensureEconomyDefaults(prisma);
          res.json({ message: 'Catálogo de skins e economia sincronizados com sucesso!' });
        }),
      );
    }

    await syncInitialSkins(prisma);
    await ensureEconomyDefaults(prisma);
    const seedDefaultPassword = process.env.SEED_DEFAULT_PASSWORD?.trim() || 'caramelo123';

    for (const user of INITIAL_USERS) {
      await prisma.user.create({
        data: {
          id: user.id,
          nickname: user.nickname,
          email: user.email,
          senha: hashPassword(user.senha || seedDefaultPassword),
          role: user.role,
          ossoCoins: user.ossoCoins,
          skinEquipadaId: user.skinEquipadaId,
          status: user.status,
          isGuest: user.isGuest ?? false,
          maiorPontuacao: user.stats.maiorPontuacao,
          motoqueirosMordidos: user.stats.motoqueirosMordidos,
          chinelosDesviados: user.stats.chinelosDesviados,
          distanciaKm: user.stats.distanciaKm,
          conquistasDesbloqueadas: user.stats.conquistasDesbloqueadas,
          totalConquistas: user.stats.totalConquistas,
          statusQuebrada: user.stats.statusQuebrada,
          inventarioSkins: JSON.stringify(user.inventarioSkinIds)
        }
      });
    }
    res.json({ message: 'Banco de dados populado com sucesso!' });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: 'Erro ao popular o banco.' });
  }
});

// Autenticação (Login com verificação real de senha e emissão de sessão)
app.post('/api/auth/login', async (req, res) => {
  const { nickname, email, password } = req.body || {};
  const identifier = String(nickname || email || '').trim();
  const plainPassword = typeof password === 'string' ? password : '';

  if (!identifier || !plainPassword) {
    return res.status(400).json({ error: 'Informe Nickname/Email e Senha para entrar!' });
  }

  try {
    const loginCandidates =
      identifier.toLowerCase() === 'root'
        ? [{ nickname: 'RootMaster' }, { nickname: identifier }, { email: identifier }]
        : [{ nickname: identifier }, { email: identifier }];

    const user = await prisma.user.findFirst({
      where: {
        OR: loginCandidates
      }
    });

    if (!user) {
      return res.status(401).json({ error: 'Jogador não encontrado ou senha incorreta!' });
    }

    if (user.status === 'Banido') {
      return res.status(403).json({ error: 'Esta conta foi banida da quebrada.' });
    }

    const { valid, needsRehash } = verifyPassword(plainPassword, user.senha);
    if (!valid) {
      return res.status(401).json({ error: 'Jogador não encontrado ou senha incorreta!' });
    }

    const updated = await prisma.user.update({
      where: { id: user.id },
      data: {
        ultimoAcesso: new Date(),
        ...(needsRehash ? { senha: hashPassword(plainPassword) } : {}),
      }
    });

    const token = signSessionToken({ sub: updated.id, role: updated.role });
    setSessionCookie(res, token);
    res.json({ ...sanitizeUserForClient(updated), token });
  } catch (error) {
    res.status(500).json({ error: 'Erro no servidor.' });
  }
});

// Autenticação (Registro com hash scrypt e sessão)
app.post('/api/auth/register', async (req, res) => {
  const { nickname, email, password } = req.body || {};
  const cleanNick = typeof nickname === 'string' ? nickname.trim() : '';
  const cleanEmail =
    typeof email === 'string' && email.trim()
      ? email.trim()
      : `${cleanNick.toLowerCase()}@caramelomail.com`;
  const plainPassword = typeof password === 'string' ? password : '';

  if (cleanNick.length < 2) {
    return res.status(400).json({ error: 'O Nickname deve ter pelo menos 2 caracteres.' });
  }
  if (plainPassword.length < 6) {
    return res.status(400).json({ error: 'A senha deve ter pelo menos 6 caracteres.' });
  }

  try {
    const exists = await prisma.user.findFirst({
      where: {
        OR: [{ nickname: cleanNick }, { email: cleanEmail }],
      },
    });

    if (exists) {
      return res.status(400).json({ error: 'Este Nickname ou Email já está em uso na quebrada!' });
    }

    const newUser = await prisma.user.create({
      data: {
        nickname: cleanNick,
        email: cleanEmail,
        senha: hashPassword(plainPassword),
        ossoCoins: 0,
        inventarioSkins: JSON.stringify(['skin-tradicional'])
      }
    });

    const token = signSessionToken({ sub: newUser.id, role: newUser.role });
    setSessionCookie(res, token);
    res.json({ ...sanitizeUserForClient(newUser), token });
  } catch (error) {
    res.status(500).json({ error: 'Erro ao registrar.' });
  }
});

app.get('/api/auth/me', requireAuth, async (req: AuthenticatedRequest, res) => {
  try {
    const user = await loadActiveUserOrReject(req.authUser!.sub, res);
    if (!user) return;
    res.json(sanitizeUserForClient(user));
  } catch {
    res.status(500).json({ error: 'Erro ao validar sessão.' });
  }
});

app.post('/api/auth/logout', (_req, res) => {
  clearSessionCookie(res);
  res.json({ success: true });
});

// Status da Conexão com o Banco de Dados e Servidor
app.get('/api/status', async (req, res) => {
  try {
    const userCount = await prisma.user.count();
    const skinCount = await prisma.skin.count();
    res.json({
      status: 'online',
      database: 'connected',
      userCount,
      skinCount,
      asaasEnv: process.env.ASAAS_ENV === 'production' ? 'production' : 'sandbox',
      timestamp: new Date().toISOString()
    });
  } catch (error: any) {
    res.status(503).json({
      status: 'online',
      database: 'disconnected',
      error: error?.message || 'Banco de dados inacessível'
    });
  }
});

// Sincronizar dados do usuário (autenticado)
app.get('/api/user/sync/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
  const targetId = String(req.params.id);
  if (!isSelfOrAdmin(req.authUser, targetId)) {
    return res.status(403).json({ error: 'Acesso negado.' });
  }
  try {
    const user = await prisma.user.findUnique({
      where: { id: targetId }
    });
    if (!user) return res.status(404).json({ error: 'Usuário não encontrado' });
    res.json(sanitizeUserForClient(user));
  } catch (error) {
    res.status(500).json({ error: 'Erro ao sincronizar usuário.' });
  }
});

// Envio de Pontuação de Gameplay (com Anti-Cheat integrado ao Banco)
app.post('/api/game/score', requireAuth, async (req: AuthenticatedRequest, res) => {
  const { userId, score, motoboys = 0, chinelos = 0, duracaoSegundos = 1 } = req.body || {};
  const targetId = String(userId || req.authUser!.sub);
  if (!isSelfOrAdmin(req.authUser, targetId)) {
    return res.status(403).json({ error: 'Acesso negado para registrar pontuação de outro usuário.' });
  }

  try {
    const user = await loadActiveUserOrReject(targetId, res);
    if (!user) return;

    const rawScore = Number(score);
    const rawMotoboys = Number(motoboys);
    const rawChinelos = Number(chinelos);
    const rawDuration = Number(duracaoSegundos);

    if (
      !Number.isFinite(rawScore) ||
      !Number.isFinite(rawMotoboys) ||
      !Number.isFinite(rawChinelos) ||
      !Number.isFinite(rawDuration)
    ) {
      return res.status(400).json({ error: 'Valores numéricos inválidos na submissão.' });
    }

    const safeScore = Math.max(0, Math.min(10_000_000, Math.trunc(rawScore)));
    const safeMotoboys = Math.max(0, Math.min(500, Math.trunc(rawMotoboys)));
    const safeChinelos = Math.max(0, Math.min(2_000, Math.trunc(rawChinelos)));
    const safeDuration = Math.max(1, Math.min(86_400, Math.round(rawDuration)));

    let antiCheatFlagged = false;
    const pointsPerSec = safeScore / safeDuration;
    if (pointsPerSec > 2500 || (safeScore > 500000 && safeDuration < 60)) {
      antiCheatFlagged = true;
      await prisma.antiCheatLog.create({
        data: {
          playerId: user.id,
          nickname: user.nickname,
          scoreObtido: safeScore,
          duracaoSegundos: safeDuration,
          motoboysMordidos: safeMotoboys,
          motivoSuspeita: `Anomalia detectada: ${Math.round(pointsPerSec)} pts/s, ${safeMotoboys} motoboys em ${safeDuration}s.`,
          status: 'Suspeito',
          ip: req.ip || '127.0.0.1'
        }
      });
    }

    const coinsEarned = antiCheatFlagged ? 0 : Math.min(2, Math.floor(safeScore / 3500));
    const isNewHighScore = !antiCheatFlagged && safeScore > user.maiorPontuacao;
    const newHighScore = isNewHighScore ? safeScore : user.maiorPontuacao;

    let statusQuebrada = user.statusQuebrada;
    if (newHighScore > 150000) statusQuebrada = 'Lendário Alfa da Quebrada';
    else if (newHighScore > 80000) statusQuebrada = 'Terror dos Motoboys';
    else if (newHighScore > 30000) statusQuebrada = 'Cão de Guarda Alerta';
    else if (newHighScore > 10000) statusQuebrada = 'Vira-Lata Esguio';

    const updatedUser = await prisma.user.update({
      where: { id: user.id },
      data: {
        ossoCoins: { increment: coinsEarned },
        maiorPontuacao: newHighScore,
        motoqueirosMordidos: { increment: safeMotoboys },
        chinelosDesviados: { increment: safeChinelos },
        distanciaKm: { increment: parseFloat((safeDuration * 0.05).toFixed(1)) },
        statusQuebrada
      }
    });

    res.json({
      success: true,
      antiCheatFlagged,
      newHighScore: isNewHighScore,
      coinsEarned,
      user: sanitizeUserForClient(updatedUser)
    });
  } catch (error) {
    console.error('Erro ao registrar pontuação:', error);
    res.status(500).json({ error: 'Erro ao salvar pontuação no banco.' });
  }
});

// Comprar Skin e salvar no Banco
app.post('/api/shop/buy', requireAuth, async (req: AuthenticatedRequest, res) => {
  const { userId, skinId } = req.body || {};
  const targetId = String(userId || req.authUser!.sub);
  if (!isSelfOrAdmin(req.authUser, targetId)) {
    return res.status(403).json({ error: 'Acesso negado.' });
  }
  try {
    const user = await loadActiveUserOrReject(targetId, res);
    if (!user) return;

    const cleanSkinId = String(skinId || '').trim();
    const skin = await prisma.skin.findUnique({ where: { id: cleanSkinId } });
    if (!skin || !skin.ativaLoja) return res.status(404).json({ error: 'Skin não encontrada ou indisponível.' });

    if (skin.isRealMoneyOnly) {
      return res.status(400).json({ error: 'Esta skin só pode ser adquirida via PIX confirmado.' });
    }

    let finalPrice = skin.precoMoedas;
    if (skin.emPromocao && skin.descontoPercentual) {
      const clampedDiscount = Math.min(95, Math.max(0, Number(skin.descontoPercentual)));
      finalPrice = Math.max(1, Math.round(skin.precoMoedas * (1 - clampedDiscount / 100)));
    }

    const result = await prisma.$transaction(async (db) => {
      const freshUser = await db.user.findUnique({ where: { id: user.id } });
      if (!freshUser) throw new Error('NOT_FOUND');

      let inventory: string[] = [];
      try {
        const parsed = JSON.parse(freshUser.inventarioSkins);
        inventory = Array.isArray(parsed) ? parsed : ['skin-tradicional'];
      } catch {
        inventory = ['skin-tradicional'];
      }

      if (inventory.includes(cleanSkinId)) {
        throw new Error('ALREADY_OWNED');
      }

      const nextInventory = [...inventory, cleanSkinId];
      const shouldAutoEquip = cleanSkinId !== 'caramelo_diabo';

      const debitRes = await db.user.updateMany({
        where: {
          id: freshUser.id,
          ossoCoins: { gte: finalPrice },
        },
        data: {
          ossoCoins: { decrement: finalPrice },
          inventarioSkins: JSON.stringify(nextInventory),
          ...(shouldAutoEquip ? { skinEquipadaId: cleanSkinId } : {}),
        },
      });

      if (debitRes.count === 0) {
        throw new Error('INSUFFICIENT_COINS');
      }

      await db.transaction.create({
        data: {
          playerId: freshUser.id,
          nickname: freshUser.nickname,
          itemComprado: `Skin: ${skin.nome}`,
          tipoItem: 'SKIN',
          itemId: cleanSkinId,
          valorBrl: 0,
          valorOssoCoins: finalPrice,
          metodo: 'OSSOCOINS',
          status: 'Aprovado',
        },
      });

      return db.user.findUnique({ where: { id: freshUser.id } });
    });

    if (!result) return res.status(404).json({ error: 'Usuário não encontrado.' });
    res.json({ success: true, user: sanitizeUserForClient(result) });
  } catch (error: any) {
    if (error?.message === 'ALREADY_OWNED') {
      return res.status(400).json({ error: 'Você já possui esta skin no banco!' });
    }
    if (error?.message === 'INSUFFICIENT_COINS') {
      return res.status(400).json({ error: 'OssoCoins insuficientes!' });
    }
    console.error('Erro na compra:', error);
    res.status(500).json({ error: 'Erro ao processar compra no banco.' });
  }
});

// Equipar Skin no Banco
app.post('/api/shop/equip', requireAuth, async (req: AuthenticatedRequest, res) => {
  const { userId, skinId } = req.body || {};
  const targetId = String(userId || req.authUser!.sub);
  if (!isSelfOrAdmin(req.authUser, targetId)) {
    return res.status(403).json({ error: 'Acesso negado.' });
  }
  try {
    const user = await loadActiveUserOrReject(targetId, res);
    if (!user) return;

    let inventory: string[] = [];
    try {
      const parsed = JSON.parse(user.inventarioSkins);
      inventory = Array.isArray(parsed) ? parsed : ['skin-tradicional'];
    } catch {
      inventory = ['skin-tradicional'];
    }

    const cleanSkinId = String(skinId || '').trim();
    if (!inventory.includes(cleanSkinId)) {
      return res.status(400).json({ error: 'Você não possui esta skin no inventário.' });
    }

    const updatedUser = await prisma.user.update({
      where: { id: user.id },
      data: { skinEquipadaId: cleanSkinId }
    });

    res.json({ success: true, user: sanitizeUserForClient(updatedUser) });
  } catch (error) {
    res.status(500).json({ error: 'Erro ao equipar skin no banco.' });
  }
});

// Pacotes de OssoCoins & Cotação Avulsa (público para Loja + admin)
app.get('/api/economy/packages', async (_req, res) => {
  try {
    await ensureEconomyDefaults(prisma);
    const [config, packages] = await Promise.all([
      prisma.economyConfig.findUnique({ where: { id: 'default' } }),
      prisma.coinPackage.findMany({ orderBy: { ordem: 'asc' } }),
    ]);
    res.json({
      ossoCoinBrlValue: config?.ossoCoinBrlValue ?? DEFAULT_CUSTOM_COIN_BRL_VALUE,
      minCustomCoins: config?.minCustomCoins ?? DEFAULT_MIN_CUSTOM_COINS,
      packages,
    });
  } catch (error) {
    res.status(500).json({ error: 'Erro ao carregar pacotes de OssoCoins.' });
  }
});

// Catálogo público de Skins (sincronizado do MySQL para a Loja)
app.get('/api/skins', async (_req, res) => {
  try {
    const skins = await prisma.skin.findMany();
    res.json(
      skins.map((skin) => ({
        ...skin,
        tipo: skin.raridade,
        imagem: skin.imagemUrl,
      })),
    );
  } catch (error) {
    res.status(500).json({ error: 'Erro ao listar skins.' });
  }
});

// Leaderboard (sem expor campo senha)
app.get('/api/leaderboard', async (req, res) => {
  try {
    const users = await prisma.user.findMany({
      where: { status: 'Ativo' },
      orderBy: { maiorPontuacao: 'desc' },
      take: 100
    });
    res.json(users.map((u) => sanitizeUserForClient(u)));
  } catch (error) {
    res.status(500).json({ error: 'Erro ao buscar leaderboard.' });
  }
});

// ==========================================
// ADMIN ROUTES (Root Master — Protegidas por Role)
// ==========================================

// Visão Geral (Métricas reais do banco)
app.get('/api/admin/metrics', requireAuth, requireAdmin, async (req, res) => {
  try {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);

    const [jogadoresAtivos, novosCadastrosHoje, receitaHojeAgg, antiCheatLogs] = await Promise.all([
      prisma.user.count({ where: { status: 'Ativo' } }),
      prisma.user.count({ where: { criadoEm: { gte: startOfToday } } }),
      prisma.transaction.aggregate({
        _sum: { valorBrl: true },
        where: {
          status: 'Aprovado',
          dataHora: { gte: startOfToday },
        },
      }),
      prisma.antiCheatLog.count({ where: { status: 'Suspeito' } }),
    ]);

    res.json({
      jogadoresAtivos,
      receitaDoDiaBrl: Number(receitaHojeAgg._sum.valorBrl || 0),
      novosCadastrosHoje,
      antiCheatAlerts: antiCheatLogs
    });
  } catch (error) {
    res.status(500).json({ error: 'Erro ao buscar métricas.' });
  }
});

// Listar todos os usuários (sem expor senha)
app.get('/api/admin/users', requireAuth, requireAdmin, async (req, res) => {
  try {
    const users = await prisma.user.findMany({ orderBy: { criadoEm: 'desc' } });
    res.json(users.map((u) => sanitizeUserForClient(u)));
  } catch (error) {
    res.status(500).json({ error: 'Erro ao listar usuários.' });
  }
});

// Banir usuário
app.post('/api/admin/users/:id/ban', requireAuth, requireAdmin, async (req, res) => {
  const { id } = req.params;
  try {
    const user = await prisma.user.update({
      where: { id: String(id) },
      data: { status: 'Banido' }
    });
    res.json(sanitizeUserForClient(user));
  } catch (error) {
    res.status(500).json({ error: 'Erro ao banir usuário.' });
  }
});

// Adicionar/Remover Moedas (OssoCoins) mantendo saldo >= 0
app.post('/api/admin/users/:id/add-coins', requireAuth, requireAdmin, async (req, res) => {
  const { id } = req.params;
  const delta = Number(req.body?.amount);
  if (!Number.isFinite(delta) || delta === 0) {
    return res.status(400).json({ error: 'Quantidade inválida.' });
  }
  const intDelta = Math.trunc(delta);
  try {
    const updatedUser = await prisma.$transaction(async (db) => {
      const existing = await db.user.findUnique({ where: { id: String(id) } });
      if (!existing) return null;
      const nextBalance = Math.max(0, existing.ossoCoins + intDelta);
      return db.user.update({
        where: { id: existing.id },
        data: { ossoCoins: nextBalance },
      });
    });
    if (!updatedUser) return res.status(404).json({ error: 'Usuário não encontrado.' });
    res.json(sanitizeUserForClient(updatedUser));
  } catch (error) {
    res.status(500).json({ error: 'Erro ao atualizar moedas.' });
  }
});

// Alterar status do usuário (Ativo | Banido | Suspenso)
app.put('/api/admin/users/:id/status', requireAuth, requireAdmin, async (req, res) => {
  const { id } = req.params;
  const status = String(req.body?.status || '').trim();
  if (!['Ativo', 'Banido', 'Suspenso', 'Em Análise'].includes(status)) {
    return res.status(400).json({ error: 'Status inválido.' });
  }
  try {
    const user = await prisma.user.update({
      where: { id: String(id) },
      data: { status },
    });
    res.json(sanitizeUserForClient(user));
  } catch {
    res.status(404).json({ error: 'Usuário não encontrado.' });
  }
});

// Alterar cargo do usuário (player | admin | root)
app.put('/api/admin/users/:id/role', requireAuth, requireAdmin, async (req: AuthenticatedRequest, res) => {
  const { id } = req.params;
  const role = String(req.body?.role || '').trim();
  if (!['player', 'admin', 'root'].includes(role)) {
    return res.status(400).json({ error: 'Cargo inválido.' });
  }
  if (role === 'root' && req.authUser?.role !== 'root') {
    return res.status(403).json({ error: 'Apenas Root Master pode promover para Root.' });
  }
  try {
    const user = await prisma.user.update({
      where: { id: String(id) },
      data: { role },
    });
    res.json(sanitizeUserForClient(user));
  } catch {
    res.status(404).json({ error: 'Usuário não encontrado.' });
  }
});

// Atualizar status de log Anti-Cheat
app.put('/api/admin/anticheat/:id', requireAuth, requireAdmin, async (req, res) => {
  const { id } = req.params;
  const status = String(req.body?.status || '').trim();
  if (!['Suspeito', 'Limpar', 'Banido', 'Falso Positivo'].includes(status)) {
    return res.status(400).json({ error: 'Status de anti-cheat inválido.' });
  }
  try {
    const updated = await prisma.antiCheatLog.update({
      where: { id: String(id) },
      data: { status },
    });
    res.json(updated);
  } catch {
    res.status(404).json({ error: 'Log não encontrado.' });
  }
});

// Alternar moedas infinitas de um usuário no banco
app.put('/api/admin/users/:id/infinite-coins', requireAuth, requireAdmin, async (req, res) => {
  const { id } = req.params;
  const enabled = Boolean(req.body?.enabled);
  try {
    const updated = await prisma.user.update({
      where: { id: String(id) },
      data: { hasInfiniteCoins: enabled },
    });
    res.json(sanitizeUserForClient(updated));
  } catch {
    res.status(404).json({ error: 'Usuário não encontrado.' });
  }
});

// Listar logs Anti-Cheat
app.get('/api/admin/anticheat', requireAuth, requireAdmin, async (req, res) => {
  try {
    const logs = await prisma.antiCheatLog.findMany({ orderBy: { dataRegistro: 'desc' } });
    res.json(logs);
  } catch (error) {
    res.status(500).json({ error: 'Erro ao buscar logs anti-cheat.' });
  }
});

// Listar todas as Skins
app.get('/api/admin/skins', requireAuth, requireAdmin, async (req, res) => {
  try {
    const skins = await prisma.skin.findMany();
    const formattedSkins = skins.map(skin => ({
      ...skin,
      tipo: skin.raridade,
      imagem: skin.imagemUrl
    }));
    res.json(formattedSkins);
  } catch (error) {
    res.status(500).json({ error: 'Erro ao listar skins.' });
  }
});

// Criar Skin (LiveOps)
app.post('/api/admin/skins', requireAuth, requireAdmin, async (req, res) => {
  const data = req.body || {};
  const id = String(data.id || `skin-custom-${Date.now()}`);
  if (!data.nome) return res.status(400).json({ error: 'Nome da skin obrigatório.' });
  try {
    const created = await prisma.skin.create({
      data: {
        id,
        nome: String(data.nome),
        raridade: String(data.tipo || data.raridade || 'Especial'),
        precoMoedas: Number(data.precoMoedas || 0),
        precoReais: Number(data.precoReais || 0),
        isRealMoneyOnly: Boolean(data.isRealMoneyOnly),
        emPromocao: Boolean(data.emPromocao),
        descontoPercentual: data.descontoPercentual != null ? Number(data.descontoPercentual) : null,
        imagemUrl: String(data.imagem || data.imagemUrl || '🐾🐕'),
        ativaLoja: data.ativaLoja !== undefined ? Boolean(data.ativaLoja) : true,
      },
    });
    res.json({ ...created, tipo: created.raridade, imagem: created.imagemUrl });
  } catch (error) {
    res.status(500).json({ error: 'Erro ao criar skin.' });
  }
});

// Atualizar Skin (LiveOps)
app.put('/api/admin/skins/:id', requireAuth, requireAdmin, async (req, res) => {
  const { id } = req.params;
  const data = req.body || {};
  try {
    const skin = await prisma.skin.update({
      where: { id: String(id) },
      data: {
        nome: data.nome,
        raridade: data.tipo ?? data.raridade,
        precoMoedas: data.precoMoedas,
        precoReais: data.precoReais,
        isRealMoneyOnly: data.isRealMoneyOnly,
        emPromocao: data.emPromocao,
        descontoPercentual: data.descontoPercentual,
        ...((data.imagem ?? data.imagemUrl) !== undefined ? { imagemUrl: String(data.imagem ?? data.imagemUrl) } : {}),
        ...(data.ativaLoja !== undefined ? { ativaLoja: Boolean(data.ativaLoja) } : {}),
      }
    });
    res.json({ ...skin, tipo: skin.raridade, imagem: skin.imagemUrl });
  } catch (error) {
    res.status(500).json({ error: 'Erro ao atualizar skin.' });
  }
});

// Atualizar cotação da Compra Avulsa de OssoCoins (Admin/Root)
app.put('/api/admin/economy/config', requireAuth, requireAdmin, async (req, res) => {
  const rate = Number(req.body?.ossoCoinBrlValue);
  const minCustom = Number(req.body?.minCustomCoins ?? DEFAULT_MIN_CUSTOM_COINS);
  if (!Number.isFinite(rate) || rate < 0.001 || rate > 100) {
    return res.status(400).json({ error: 'Cotação inválida (informe valor em R$ entre 0,001 e 100).' });
  }
  const safeMin = Number.isFinite(minCustom) && minCustom >= 1 ? Math.trunc(minCustom) : DEFAULT_MIN_CUSTOM_COINS;
  try {
    const updated = await prisma.economyConfig.upsert({
      where: { id: 'default' },
      update: { ossoCoinBrlValue: Number(rate.toFixed(4)), minCustomCoins: safeMin },
      create: { id: 'default', ossoCoinBrlValue: Number(rate.toFixed(4)), minCustomCoins: safeMin },
    });
    res.json(updated);
  } catch {
    res.status(500).json({ error: 'Erro ao atualizar cotação.' });
  }
});

// Editar Pacote de OssoCoins (Admin/Root)
app.put('/api/admin/economy/packages/:id', requireAuth, requireAdmin, async (req, res) => {
  const id = String(req.params.id);
  const data = req.body || {};
  const coins = Number(data.ossoCoins);
  const price = Number(data.precoReais);
  if (!Number.isFinite(coins) || coins < 1 || !Number.isFinite(price) || price < 0.5) {
    return res.status(400).json({ error: 'Informe quantidade de OssoCoins >= 1 e preço >= R$ 0,50.' });
  }
  try {
    const updated = await prisma.coinPackage.update({
      where: { id },
      data: {
        tag: String(data.tag ?? '').trim() || 'PACOTE',
        titulo: String(data.titulo ?? '').trim() || `Pacote ${Math.trunc(coins)} OssoCoins`,
        descricao: String(data.descricao ?? '').trim(),
        ossoCoins: Math.trunc(coins),
        precoReais: Number(price.toFixed(2)),
        ...(data.tagClass ? { tagClass: String(data.tagClass) } : {}),
        ...(data.imagemUrl ? { imagemUrl: String(data.imagemUrl) } : {}),
        ...(data.ordem !== undefined ? { ordem: Number(data.ordem) } : {}),
        ...(data.ativo !== undefined ? { ativo: Boolean(data.ativo) } : {}),
      },
    });
    res.json(updated);
  } catch {
    res.status(500).json({ error: 'Erro ao atualizar pacote de OssoCoins.' });
  }
});

// Criar Pacote de OssoCoins (Admin/Root)
app.post('/api/admin/economy/packages', requireAuth, requireAdmin, async (req, res) => {
  const data = req.body || {};
  const coins = Number(data.ossoCoins);
  const price = Number(data.precoReais);
  if (!Number.isFinite(coins) || coins < 1 || !Number.isFinite(price) || price < 0.5) {
    return res.status(400).json({ error: 'Informe quantidade de OssoCoins >= 1 e preço >= R$ 0,50.' });
  }
  try {
    const count = await prisma.coinPackage.count();
    const created = await prisma.coinPackage.create({
      data: {
        id: String(data.id || `pkg-custom-${Date.now()}`),
        tag: String(data.tag || 'OFERTA').trim(),
        titulo: String(data.titulo || `Pacote ${Math.trunc(coins)} OssoCoins`).trim(),
        descricao: String(data.descricao || 'Pacote especial de OssoCoins na loja.').trim(),
        ossoCoins: Math.trunc(coins),
        precoReais: Number(price.toFixed(2)),
        imagemUrl: String(data.imagemUrl || '/images/coins/coin_stack_100.png'),
        tagClass: String(data.tagClass || 'bg-amber-400 text-stone-950'),
        ordem: Number(data.ordem ?? count + 1),
        ativo: data.ativo !== undefined ? Boolean(data.ativo) : true,
      },
    });
    res.json(created);
  } catch {
    res.status(500).json({ error: 'Erro ao criar pacote.' });
  }
});

// Listar transações
app.get('/api/admin/transactions', requireAuth, requireAdmin, async (req, res) => {
  try {
    const transactions = await prisma.transaction.findMany({ orderBy: { dataHora: 'desc' } });
    res.json(transactions);
  } catch (error) {
    res.status(500).json({ error: 'Erro ao buscar transações.' });
  }
});

// ==========================================
// GAME OVER IMAGES — API Global
// ==========================================

app.get('/api/gameover-images', async (req, res) => {
  try {
    const images = await prisma.gameOverImage.findMany({ orderBy: { criadoEm: 'desc' } });
    const pinned = images.find(i => i.isPinned);
    res.json({ images, pinnedId: pinned?.id || null });
  } catch (error) {
    res.status(500).json({ error: 'Erro ao buscar imagens de game over.' });
  }
});

app.post('/api/admin/gameover-images', requireAuth, requireAdmin, async (req, res) => {
  const { url, title } = req.body || {};
  if (!url) return res.status(400).json({ error: 'URL obrigatória.' });
  try {
    const img = await prisma.gameOverImage.create({ data: { url, title: title || null } });
    res.json(img);
  } catch (error) {
    res.status(500).json({ error: 'Erro ao adicionar imagem.' });
  }
});

app.delete('/api/admin/gameover-images/:id', requireAuth, requireAdmin, async (req, res) => {
  try {
    await prisma.gameOverImage.delete({ where: { id: String(req.params.id) } });
    res.json({ success: true });
  } catch (error) {
    res.status(404).json({ error: 'Imagem não encontrada.' });
  }
});

app.post('/api/admin/gameover-images/pin', requireAuth, requireAdmin, async (req, res) => {
  const { id } = req.body || {};
  try {
    await prisma.gameOverImage.updateMany({ data: { isPinned: false } });
    if (id) {
      await prisma.gameOverImage.update({ where: { id }, data: { isPinned: true } });
    }
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: 'Erro ao fixar imagem.' });
  }
});

app.post('/api/admin/gameover-images/reset', requireAuth, requireAdmin, async (req, res) => {
  try {
    await prisma.gameOverImage.deleteMany();
    res.json({ success: true });
  } catch (error) {
    res.status(500).json({ error: 'Erro ao resetar imagens.' });
  }
});

// ==========================================
// ATUALIZAR FOTO DE PERFIL
// ==========================================

app.post('/api/user/photo', requireAuth, async (req: AuthenticatedRequest, res) => {
  const { userId, photoUrl } = req.body || {};
  const targetId = String(userId || req.authUser!.sub);
  const cleanPhoto = typeof photoUrl === 'string' ? photoUrl.trim() : '';
  if (!cleanPhoto) return res.status(400).json({ error: 'photoUrl obrigatório.' });
  if (cleanPhoto.length > 500_000) {
    return res.status(400).json({ error: 'Imagem muito grande (máx 500 KB).' });
  }
  if (!/^(https?:\/\/|\/|data:image\/)/i.test(cleanPhoto)) {
    return res.status(400).json({ error: 'Formato de foto inválido.' });
  }
  if (!isSelfOrAdmin(req.authUser, targetId)) {
    return res.status(403).json({ error: 'Acesso negado.' });
  }
  try {
    const active = await loadActiveUserOrReject(targetId, res);
    if (!active) return;
    const user = await prisma.user.update({
      where: { id: targetId },
      data: { profilePhotoUrl: cleanPhoto, ultimoAcesso: new Date() }
    });
    res.json({ success: true, user: sanitizeUserForClient(user) });
  } catch (error) {
    res.status(500).json({ error: 'Erro ao atualizar foto de perfil.' });
  }
});

// ==========================================
// INTEGRAÇÃO BANCO ASAAS (PIX / Webhook)
// ==========================================

// 1. Gerar Cobrança PIX no Asaas
app.post('/api/payments/asaas/pix', requireAuth, async (req: AuthenticatedRequest, res) => {
  const { userId, amount, description, tipoItem, itemId, cpfCnpj } = req.body || {};
  const targetId = String(userId || req.authUser!.sub);

  if (!isSelfOrAdmin(req.authUser, targetId)) {
    return res.status(403).json({ error: 'Acesso negado.' });
  }
  const numAmount = Number(amount);
  if (!description || !tipoItem || !Number.isFinite(numAmount) || numAmount < 0.5) {
    return res.status(400).json({ error: 'Parâmetros inválidos (amount >= 0.50, description, tipoItem).' });
  }
  if (!['SKIN', 'PACOTE_MOEDAS', 'PASSE_TEMPORADA'].includes(tipoItem)) {
    return res.status(400).json({ error: 'tipoItem inválido.' });
  }

  try {
    const pixData = await asaasService.generatePixCharge({
      userId: targetId,
      amount: numAmount,
      description: String(description),
      tipoItem,
      itemId,
      cpfCnpj
    });

    res.json(pixData);
  } catch (error: any) {
    console.error('Erro ao gerar PIX Asaas:', error);
    res.status(500).json({ error: error?.message || 'Erro ao comunicar com a gateway Asaas.' });
  }
});

// 1b. Simular aprovação de pagamento apenas em modo Sandbox (para testes no checkout)
app.post('/api/payments/asaas/simulate-sandbox', requireAuth, async (req: AuthenticatedRequest, res) => {
  if (process.env.ASAAS_ENV === 'production') {
    return res.status(403).json({ error: 'Simulação desabilitada em produção.' });
  }
  const paymentId = String(req.body?.paymentId || '').trim();
  if (!paymentId) return res.status(400).json({ error: 'paymentId obrigatório.' });
  try {
    const tx = await prisma.transaction.findFirst({ where: { asaasPaymentId: paymentId } });
    if (!tx) return res.status(404).json({ error: 'Transação não encontrada.' });
    if (!isSelfOrAdmin(req.authUser, tx.playerId)) {
      return res.status(403).json({ error: 'Acesso negado.' });
    }
    await asaasService.handleWebhookEvent('PAYMENT_RECEIVED', { id: paymentId });
    res.json({ success: true });
  } catch {
    res.status(500).json({ error: 'Erro ao simular confirmação sandbox.' });
  }
});

// 2. Checar Status de Cobrança no Asaas
app.get('/api/payments/asaas/status/:paymentId', requireAuth, async (req: AuthenticatedRequest, res) => {
  const paymentId = String(req.params.paymentId);
  try {
    const tx = await prisma.transaction.findFirst({
      where: { asaasPaymentId: paymentId }
    });

    if (!tx) return res.status(404).json({ error: 'Transação não encontrada.' });
    if (!isSelfOrAdmin(req.authUser, tx.playerId)) {
      return res.status(403).json({ error: 'Acesso negado.' });
    }
    if (tx.status === 'Pendente' && tx.asaasPaymentId) {
      await asaasService.syncPaymentStatusFromAsaas(tx.asaasPaymentId);
      const refreshed = await prisma.transaction.findUnique({ where: { id: tx.id } });
      if (refreshed) return res.json(refreshed);
    }
    res.json(tx);
  } catch (error) {
    res.status(500).json({ error: 'Erro ao consultar status.' });
  }
});

// 3. Webhook de Notificação Automática do Asaas
app.post('/api/payments/asaas/webhook', async (req, res) => {
  const providedToken = req.header('asaas-access-token') || undefined;
  const isAuthorized = verifyAsaasWebhookToken(
    providedToken,
    process.env.ASAAS_WEBHOOK_TOKEN,
    process.env.ASAAS_ENV,
  );
  if (!isAuthorized) {
    return res.status(401).json({ error: 'Webhook não autorizado.' });
  }

  const { event, payment } = req.body || {};
  try {
    await asaasService.handleWebhookEvent(event, payment);
    res.status(200).send('OK');
  } catch (error) {
    console.error('Erro no webhook Asaas:', error);
    res.status(500).send('Webhook error');
  }
});

// 4. Admin - Obter Configurações do Asaas
app.get('/api/admin/asaas/config', requireAuth, requireAdmin, (req, res) => {
  const apiKey = process.env.ASAAS_API_KEY || '';
  const maskedKey = apiKey.length > 10 ? `${apiKey.substring(0, 8)}...${apiKey.substring(apiKey.length - 4)}` : '';
  const isPlaceholder = apiKey.includes('...');

  res.json({
    asaasEnv: process.env.ASAAS_ENV || 'sandbox',
    apiKeyMasked: isPlaceholder ? '' : maskedKey,
    hasApiKey: Boolean(apiKey && apiKey.length > 10 && !isPlaceholder),
    hasWebhookToken: Boolean(process.env.ASAAS_WEBHOOK_TOKEN && process.env.ASAAS_WEBHOOK_TOKEN.length >= 8),
    webhookUrl: `${req.protocol}://${req.get('host')}/api/payments/asaas/webhook`
  });
});

// 5. Admin - Salvar Configurações do Asaas em runtime + aviso sobre .env
app.post('/api/admin/asaas/config', requireAuth, requireAdmin, (req, res) => {
  const { apiKey, asaasEnv } = req.body || {};

  if (typeof apiKey === 'string' && apiKey.trim().length > 10) {
    process.env.ASAAS_API_KEY = apiKey.trim();
  }
  if (asaasEnv === 'sandbox' || asaasEnv === 'production') {
    process.env.ASAAS_ENV = asaasEnv;
  }

  const currentKey = process.env.ASAAS_API_KEY || '';
  res.json({
    success: true,
    message: 'Configurações do Asaas aplicadas nesta sessão. Para persistência definitiva, atualize o .env do servidor.',
    asaasEnv: process.env.ASAAS_ENV || 'sandbox',
    hasApiKey: Boolean(currentKey && currentKey.length > 10 && !currentKey.includes('...'))
  });
});

// ==========================================
// PORTAL DE ANUNCIANTES (Caramelo Ads)
// ==========================================

function sanitizeAdCompany(c: any) {
  const { passwordHash: _omitted, ...safe } = c;
  return safe;
}

app.post('/api/ads/register', async (req, res) => {
  const { cnpj, companyName, contactName, email, phone, password } = req.body || {};
  const cleanCnpj = String(cnpj || '').replace(/\D/g, '');
  const cleanEmail = String(email || '').trim().toLowerCase();
  const cleanCompany = String(companyName || '').trim();
  const plainPassword = String(password || '');

  if (cleanCnpj.length !== 14) {
    return res.status(400).json({ error: 'Informe um CNPJ válido com 14 dígitos.' });
  }
  if (!cleanCompany || !cleanEmail) {
    return res.status(400).json({ error: 'Razão Social e Email são obrigatórios.' });
  }
  if (plainPassword.length < 6) {
    return res.status(400).json({ error: 'A senha deve ter pelo menos 6 caracteres.' });
  }

  try {
    const exists = await prisma.adCompany.findFirst({
      where: { OR: [{ cnpj: cleanCnpj }, { email: cleanEmail }] },
    });
    if (exists) {
      return res.status(400).json({ error: 'CNPJ ou Email já cadastrado.' });
    }
    const created = await prisma.adCompany.create({
      data: {
        cnpj: cleanCnpj,
        companyName: cleanCompany,
        contactName: String(contactName || 'Responsável').trim(),
        email: cleanEmail,
        phone: String(phone || '').trim(),
        passwordHash: hashPassword(plainPassword),
        creditBalance: 0,
      },
    });
    const token = signSessionToken({ sub: created.id, role: 'advertiser' });
    res.json({ company: sanitizeAdCompany(created), token });
  } catch (error) {
    console.error('Erro ao registrar anunciante:', error);
    res.status(500).json({ error: 'Erro ao cadastrar empresa anunciante.' });
  }
});

app.post('/api/ads/login', async (req, res) => {
  const { cnpj, email, password } = req.body || {};
  const cleanCnpj = String(cnpj || '').replace(/\D/g, '');
  const cleanEmail = String(email || '').trim().toLowerCase();
  const plainPassword = String(password || '');

  if (!plainPassword || (!cleanCnpj && !cleanEmail)) {
    return res.status(400).json({ error: 'Informe CNPJ/Email e senha.' });
  }

  try {
    const company = await prisma.adCompany.findFirst({
      where: {
        OR: [
          ...(cleanCnpj ? [{ cnpj: cleanCnpj }] : []),
          ...(cleanEmail ? [{ email: cleanEmail }] : []),
        ],
      },
    });
    if (!company) {
      return res.status(401).json({ error: 'Empresa não encontrada ou senha incorreta.' });
    }
    const { valid } = verifyPassword(plainPassword, company.passwordHash);
    if (!valid) {
      return res.status(401).json({ error: 'Empresa não encontrada ou senha incorreta.' });
    }
    const campaigns = await prisma.adCampaign.findMany({
      where: { companyId: company.id },
      orderBy: { criadoEm: 'desc' },
    });
    const token = signSessionToken({ sub: company.id, role: 'advertiser' });
    res.json({ company: sanitizeAdCompany(company), campaigns, token });
  } catch {
    res.status(500).json({ error: 'Erro ao autenticar anunciante.' });
  }
});

app.get('/api/ads/me', requireAuth, async (req: AuthenticatedRequest, res) => {
  if (req.authUser?.role !== 'advertiser') {
    return res.status(403).json({ error: 'Acesso restrito a anunciantes.' });
  }
  try {
    const company = await prisma.adCompany.findUnique({ where: { id: req.authUser.sub } });
    if (!company) return res.status(404).json({ error: 'Empresa não encontrada.' });
    const campaigns = await prisma.adCampaign.findMany({
      where: { companyId: company.id },
      orderBy: { criadoEm: 'desc' },
    });
    res.json({ company: sanitizeAdCompany(company), campaigns });
  } catch {
    res.status(500).json({ error: 'Erro ao carregar painel do anunciante.' });
  }
});

app.post('/api/ads/campaigns', requireAuth, async (req: AuthenticatedRequest, res) => {
  if (req.authUser?.role !== 'advertiser') {
    return res.status(403).json({ error: 'Acesso restrito a anunciantes.' });
  }
  const { title, slogan, bannerUrl, primaryColor, textColor, dailyBudget, totalBudget, targetMode } = req.body || {};
  const cleanTitle = String(title || '').trim();
  const cleanSlogan = String(slogan || '').trim();
  if (!cleanTitle || !cleanSlogan) {
    return res.status(400).json({ error: 'Título e Slogan da campanha são obrigatórios.' });
  }
  try {
    const company = await prisma.adCompany.findUnique({ where: { id: req.authUser.sub } });
    if (!company) return res.status(404).json({ error: 'Empresa não encontrada.' });

    const created = await prisma.adCampaign.create({
      data: {
        companyId: company.id,
        companyName: company.companyName,
        title: cleanTitle.slice(0, 60),
        slogan: cleanSlogan.slice(0, 120),
        bannerUrl: typeof bannerUrl === 'string' && bannerUrl.length <= 4_500_000 ? bannerUrl : null,
        primaryColor: String(primaryColor || '#f59e0b'),
        textColor: String(textColor || '#1c1917'),
        dailyBudget: Math.max(5, Number(dailyBudget) || 20),
        totalBudget: Math.max(10, Number(totalBudget) || 100),
        status: company.creditBalance > 0 ? 'Ativa' : 'Pendente',
        targetMode: String(targetMode || 'all'),
      },
    });
    res.json(created);
  } catch {
    res.status(500).json({ error: 'Erro ao criar campanha.' });
  }
});

app.put('/api/ads/campaigns/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
  if (req.authUser?.role !== 'advertiser') {
    return res.status(403).json({ error: 'Acesso restrito a anunciantes.' });
  }
  try {
    const campaign = await prisma.adCampaign.findUnique({ where: { id: String(req.params.id) } });
    if (!campaign || campaign.companyId !== req.authUser.sub) {
      return res.status(404).json({ error: 'Campanha não encontrada.' });
    }
    const { title, slogan, bannerUrl } = req.body || {};
    const cleanTitle = typeof title === 'string' && title.trim() ? title.trim().slice(0, 60) : campaign.title;
    const cleanSlogan = typeof slogan === 'string' && slogan.trim() ? slogan.trim().slice(0, 120) : campaign.slogan;
    const nextBanner =
      bannerUrl !== undefined
        ? typeof bannerUrl === 'string' && bannerUrl.length <= 4_500_000
          ? bannerUrl
          : null
        : campaign.bannerUrl;
    const updated = await prisma.adCampaign.update({
      where: { id: campaign.id },
      data: { title: cleanTitle, slogan: cleanSlogan, bannerUrl: nextBanner },
    });
    res.json(updated);
  } catch {
    res.status(500).json({ error: 'Erro ao editar campanha.' });
  }
});

app.delete('/api/ads/campaigns/:id', requireAuth, async (req: AuthenticatedRequest, res) => {
  if (req.authUser?.role !== 'advertiser') {
    return res.status(403).json({ error: 'Acesso restrito a anunciantes.' });
  }
  try {
    const campaign = await prisma.adCampaign.findUnique({ where: { id: String(req.params.id) } });
    if (!campaign || campaign.companyId !== req.authUser.sub) {
      return res.status(404).json({ error: 'Campanha não encontrada.' });
    }
    await prisma.adCampaign.delete({ where: { id: campaign.id } });
    res.json({ success: true });
  } catch {
    res.status(500).json({ error: 'Erro ao excluir campanha.' });
  }
});

app.put('/api/ads/campaigns/:id/status', requireAuth, async (req: AuthenticatedRequest, res) => {
  if (req.authUser?.role !== 'advertiser') {
    return res.status(403).json({ error: 'Acesso restrito a anunciantes.' });
  }
  const nextStatus = String(req.body?.status || '').trim();
  if (!['Ativa', 'Pausada'].includes(nextStatus)) {
    return res.status(400).json({ error: 'Status inválido.' });
  }
  try {
    const campaign = await prisma.adCampaign.findUnique({ where: { id: String(req.params.id) } });
    if (!campaign || campaign.companyId !== req.authUser.sub) {
      return res.status(404).json({ error: 'Campanha não encontrada.' });
    }
    const updated = await prisma.adCampaign.update({
      where: { id: campaign.id },
      data: { status: nextStatus },
    });
    res.json(updated);
  } catch {
    res.status(500).json({ error: 'Erro ao atualizar campanha.' });
  }
});

app.post('/api/ads/pix', requireAuth, async (req: AuthenticatedRequest, res) => {
  if (req.authUser?.role !== 'advertiser') {
    return res.status(403).json({ error: 'Acesso restrito a anunciantes.' });
  }
  const amount = Number(req.body?.amount);
  try {
    const pixData = await asaasService.generateAdCreditPixCharge({
      companyId: req.authUser.sub,
      amount,
      description: `Crédito Caramelo Ads - R$ ${amount.toFixed(2)}`,
    });
    res.json(pixData);
  } catch (error: any) {
    res.status(400).json({ error: error?.message || 'Erro ao gerar PIX para anúncio.' });
  }
});

app.get('/api/ads/active', async (_req, res) => {
  try {
    const companiesWithBalance = await prisma.adCompany.findMany({
      where: { creditBalance: { gte: 0.02 } },
      select: { id: true },
    });
    const ids = companiesWithBalance.map((c) => c.id);
    if (ids.length === 0) return res.json([]);
    const campaigns = await prisma.adCampaign.findMany({
      where: { companyId: { in: ids }, status: 'Ativa' },
      orderBy: { criadoEm: 'desc' },
      take: 20,
    });
    res.json(campaigns);
  } catch {
    res.json([]);
  }
});

app.post('/api/ads/impression', async (req, res) => {
  const campaignId = String(req.body?.campaignId || '').trim();
  if (!campaignId) return res.status(400).json({ error: 'campaignId obrigatório.' });
  try {
    const costPerView = 0.02;
    await prisma.$transaction(async (db) => {
      const camp = await db.adCampaign.findUnique({ where: { id: campaignId } });
      if (!camp || camp.status !== 'Ativa') return;
      const debited = await db.adCompany.updateMany({
        where: { id: camp.companyId, creditBalance: { gte: costPerView } },
        data: { creditBalance: { decrement: costPerView } },
      });
      if (debited.count === 0) {
        await db.adCampaign.update({ where: { id: camp.id }, data: { status: 'Esgotada' } });
        return;
      }
      await db.adCampaign.update({
        where: { id: camp.id },
        data: {
          impressions: { increment: 1 },
          spentAmount: { increment: costPerView },
        },
      });
    });
    res.json({ ok: true });
  } catch {
    res.status(500).json({ ok: false });
  }
});

// Rota Fallback para Single Page Application (SPA React)
// Nunca devolver index.html (200) para assets estáticos ausentes
app.get('*', (req, res, next) => {
  const p = req.path.toLowerCase();
  if (
    p.startsWith('/api') ||
    p.startsWith('/assets/') ||
    p.startsWith('/images/') ||
    p.startsWith('/models/') ||
    p.startsWith('/sounds/') ||
    p.startsWith('/download/') ||
    /\.(js|mjs|css|map|png|jpg|jpeg|webp|gif|svg|ico|woff2?|ttf|glb|fbx|mp3|wav|mp4|webm|json|apk)$/i.test(p)
  ) {
    return res.status(404).end();
  }
  res.sendFile(path.join(distPath, 'index.html'), (err) => {
    if (err) {
      next();
    }
  });
});

app.listen(port, () => {
  console.log(`🚀 Backend Caramelos rodando na porta ${port}`);
});
