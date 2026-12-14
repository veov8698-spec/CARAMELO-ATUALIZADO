import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { INITIAL_USERS } from '../src/data/initialData';
import { syncInitialSkins } from './syncSkins';
import { ensureEconomyDefaults } from './syncEconomy';
import { hashPassword } from './auth';

const prisma = new PrismaClient();

async function main() {
  console.log('🌱 Iniciando Seed do Banco de Dados Caramelo Run...');

  // 1. Inserir ou Atualizar Skins e garantir pacotes/cotação inicial
  const syncedCount = await syncInitialSkins(prisma);
  await ensureEconomyDefaults(prisma);
  console.log(`✅ ${syncedCount} skins e pacotes econômicos sincronizados com sucesso no banco!`);

  // 2. Inserir ou Atualizar Usuários Iniciais (com senha protegida via scrypt)
  const fallbackSeedPassword = process.env.SEED_DEFAULT_PASSWORD?.trim() || 'caramelo123';
  console.log(`👤 Cadastrando/Atualizando ${INITIAL_USERS.length} usuários no banco de dados...`);
  for (const user of INITIAL_USERS) {
    const hashedPassword = hashPassword(user.senha || fallbackSeedPassword);
    await prisma.user.upsert({
      where: { nickname: user.nickname },
      update: {
        email: user.email,
        senha: hashedPassword,
        role: user.role,
        ossoCoins: user.ossoCoins,
        skinEquipadaId: user.skinEquipadaId,
        status: user.status,
        maiorPontuacao: user.stats.maiorPontuacao,
        motoqueirosMordidos: user.stats.motoqueirosMordidos,
        chinelosDesviados: user.stats.chinelosDesviados,
        distanciaKm: user.stats.distanciaKm,
        conquistasDesbloqueadas: user.stats.conquistasDesbloqueadas,
        totalConquistas: user.stats.totalConquistas,
        statusQuebrada: user.stats.statusQuebrada,
        inventarioSkins: JSON.stringify(user.inventarioSkinIds)
      },
      create: {
        id: user.id,
        nickname: user.nickname,
        email: user.email,
        senha: hashedPassword,
        role: user.role,
        ossoCoins: user.ossoCoins,
        skinEquipadaId: user.skinEquipadaId,
        status: user.status,
        isGuest: user.isGuest,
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
  console.log('✅ Usuários e senhas cadastrados com sucesso no banco!');

  console.log('🎉 Seed do Banco de Dados concluído com sucesso total!');
}

main()
  .catch((e) => {
    console.error('❌ Erro no seed:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
