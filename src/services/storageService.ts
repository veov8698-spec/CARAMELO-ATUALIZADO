/**
 * ============================================================================
 * SERVIÇO CENTRAL DE PERSISTÊNCIA E BANCO DE DADOS LOCAL (storageService.ts)
 * ============================================================================
 * Gerencia de forma unificada e sincronizada:
 * - Carteira de OssoCoins (moedas 3D da pista, loja e garagem)
 * - Catálogo sincronizado de 10 Caramelos 3D, 20 Motos 3D e Motoboys
 * - Progresso de Dificuldades (Fácil inicial, Hardcore e Modo Infinito)
 * - Ranking Competitivo (8 Patentes, Troféus e Missões)
 * ============================================================================
 */
import { User, Skin, Achievement, AntiCheatLog, Transaction, DailyMetrics, UserRole, GameOverImage } from '../types';
import {
  DEFAULT_COIN_PACKAGES,
  DEFAULT_CUSTOM_COIN_BRL_VALUE,
  DEFAULT_MIN_CUSTOM_COINS,
  type CoinPackageSpec,
  type EconomySettings,
} from '../data/currencyConfig';
import {
  INITIAL_USERS,
  INITIAL_SKINS,
  INITIAL_ACHIEVEMENTS,
  INITIAL_ANTI_CHEAT_LOGS,
  INITIAL_TRANSACTIONS,
  INITIAL_DAILY_METRICS,
  generateRandomNickname,
  sanitizeProfilePhotoUrl
} from '../data/initialData';
import { apiService } from './apiService';

const USERS_KEY = 'viralata_users_v1';
const SKINS_KEY = 'viralata_skins_v1';
const ACHIEVEMENTS_KEY = 'viralata_achievements_v1';
const ANTICHEAT_KEY = 'viralata_anticheat_v1';
const TRANSACTIONS_KEY = 'viralata_transactions_v1';
const METRICS_KEY = 'viralata_metrics_v1';
const CURRENT_USER_KEY = 'viralata_current_user_v1';
const ACCOUNT_PHOTOS_KEY = 'caramelo_account_photos_v1';
const GAMEOVER_IMAGES_KEY = 'viralata_gameover_images_v1';
const PINNED_GAMEOVER_IMAGE_KEY = 'viralata_pinned_gameover_image_v1';
const PINNED_GAMEOVER_IMAGE_URL_KEY = 'viralata_pinned_gameover_image_url_v1';
const CURRENCY_RATE_050_KEY = 'caramelo_currency_rate_002_v1';
const ECONOMY_SETTINGS_KEY = 'caramelo_economy_settings_v1';

function readAccountPhotoVault(): Record<string, string> {
  try {
    const raw = localStorage.getItem(ACCOUNT_PHOTOS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeAccountPhotoToVault(user: Pick<User, 'id' | 'email' | 'nickname'>, photoUrl: string) {
  try {
    const vault = readAccountPhotoVault();
    if (user.id) vault[`id:${user.id}`] = photoUrl;
    if (user.email) vault[`email:${user.email.trim().toLowerCase()}`] = photoUrl;
    if (user.nickname) vault[`nick:${user.nickname.trim().toLowerCase()}`] = photoUrl;
    localStorage.setItem(ACCOUNT_PHOTOS_KEY, JSON.stringify(vault));
  } catch {}
}

function getAccountSavedPhoto(
  user: Partial<Pick<User, 'id' | 'email' | 'nickname' | 'profilePhotoUrl' | 'avatarUrl'>>,
  usersList?: User[],
): string | null {
  const vault = readAccountPhotoVault();
  const byId = user.id ? vault[`id:${user.id}`] : undefined;
  const byEmail = user.email ? vault[`email:${user.email.trim().toLowerCase()}`] : undefined;
  const byNick = user.nickname ? vault[`nick:${user.nickname.trim().toLowerCase()}`] : undefined;
  const fromList = usersList?.find(
    (u) =>
      (user.id && u.id === user.id) ||
      (user.nickname && u.nickname.toLowerCase() === user.nickname.toLowerCase()) ||
      (user.email && u.email.toLowerCase() === user.email.toLowerCase()),
  );
  const candidate =
    byId ||
    byEmail ||
    byNick ||
    fromList?.profilePhotoUrl ||
    fromList?.avatarUrl ||
    user.profilePhotoUrl ||
    user.avatarUrl ||
    null;
  if (!candidate) return null;
  return sanitizeProfilePhotoUrl(candidate, user.id || user.nickname);
}

export function getSkinPurchaseCost(skin: Skin): {
  denom: 'n10' | 'n50' | 'n100' | 'ossoCoins';
  count: number;
  originalCount: number;
  displayTotalOssoCoins: number;
  originalTotalOssoCoins: number;
} {
  const discountMult =
    skin.emPromocao && skin.descontoPercentual
      ? Math.max(0.05, 1 - skin.descontoPercentual / 100)
      : 1;

  const baseN100 = skin.precoNotas100 && skin.precoNotas100 > 0 ? skin.precoNotas100 : 0;
  if (baseN100 > 0) {
    const count = Math.max(1, Math.round(baseN100 * discountMult));
    return {
      denom: 'n100',
      count,
      originalCount: baseN100,
      displayTotalOssoCoins: count * 100,
      originalTotalOssoCoins: baseN100 * 100,
    };
  }

  const baseN50 = skin.precoNotas50 && skin.precoNotas50 > 0 ? skin.precoNotas50 : 0;
  if (baseN50 > 0) {
    const count = Math.max(1, Math.round(baseN50 * discountMult));
    return {
      denom: 'n50',
      count,
      originalCount: baseN50,
      displayTotalOssoCoins: count * 50,
      originalTotalOssoCoins: baseN50 * 50,
    };
  }

  const baseN10 = skin.precoNotas10 && skin.precoNotas10 > 0 ? skin.precoNotas10 : 0;
  if (baseN10 > 0) {
    const count = Math.max(1, Math.round(baseN10 * discountMult));
    return {
      denom: 'n10',
      count,
      originalCount: baseN10,
      displayTotalOssoCoins: count * 10,
      originalTotalOssoCoins: baseN10 * 10,
    };
  }

  const count = Math.max(0, Math.round(skin.precoMoedas * discountMult));
  return {
    denom: 'ossoCoins',
    count,
    originalCount: skin.precoMoedas,
    displayTotalOssoCoins: count,
    originalTotalOssoCoins: skin.precoMoedas,
  };
}

export function isInfiniteMoneyUser(user?: User | null): boolean {
  if (!user) return false;
  if (user.hasInfiniteCoins || user.role === 'admin' || user.role === 'root') return true;
  const id = (user.id || '').toLowerCase();
  return (
    id === 'usr-valdir-01' ||
    id === 'usr-kelvin-01' ||
    id === 'usr-guilherme-01' ||
    id === 'usr-root-01'
  );
}

/**
 * Verifica se o usuário atual possui privilégios de ADM para recursos exclusivos (como Modo Deus e Entregar +40 Pizzas).
 * Estritamente restrito a contas autenticadas com role admin/root ou IDs oficiais ADM — nunca para visitantes ou jogadores comuns.
 */
export function isAdmModeUser(user?: User | null): boolean {
  if (!user) return false;
  if (user.role === 'admin' || user.role === 'root') return true;
  const id = (user.id || '').toLowerCase();
  return (
    id === 'usr-valdir-01' ||
    id === 'usr-kelvin-01' ||
    id === 'usr-guilherme-01' ||
    id === 'usr-root-01'
  );
}

export const INITIAL_GAMEOVER_IMAGES: GameOverImage[] = [
  { id: 'go-1', url: '/images/gameover/dog_selfie_gas_station.jpg', title: 'Posto de Gasolina', createdAt: '2026-10-01T12:00:00Z' },
  { id: 'go-2', url: '/images/gameover/favela_selfie_scene.jpg', title: 'Selfie na Favela', createdAt: '2026-10-01T12:00:00Z' },
  { id: 'go-3', url: '/images/gameover/low_poly_dog_selfie.jpg', title: 'Caramelo Clássico', createdAt: '2026-10-01T12:00:00Z' },
  { id: 'go-4', url: '/images/gameover/low_poly_dog_selfie_1.jpg', title: 'Caramelo Estiloso', createdAt: '2026-10-01T12:00:00Z' },
  { id: 'go-5', url: '/images/gameover/low_poly_selfie_scene.jpg', title: 'Cena da Quebrada', createdAt: '2026-10-01T12:00:00Z' },
  { id: 'go-6', url: '/images/gameover/sunset_park_selfie.jpg', title: 'Pôr do Sol no Parque', createdAt: '2026-10-01T12:00:00Z' },
];

class StorageService {
  private users: User[] = [];
  private skins: Skin[] = [];
  private achievements: Achievement[] = [];
  private anticheatLogs: AntiCheatLog[] = [];
  private transactions: Transaction[] = [];
  private metrics: DailyMetrics = INITIAL_DAILY_METRICS;
  private gameOverImages: GameOverImage[] = [];
  private pinnedGameOverImageId: string | null = null;
  private economySettings: EconomySettings = {
    ossoCoinBrlValue: DEFAULT_CUSTOM_COIN_BRL_VALUE,
    minCustomCoins: DEFAULT_MIN_CUSTOM_COINS,
    packages: [...DEFAULT_COIN_PACKAGES],
  };
  private currentUser: User | null = null;
  private authEpoch = 0;
  private equipSkinSeq = 0;
  private listeners: Set<() => void> = new Set();

  constructor() {
    this.loadState();
    this.initDbSync();
    if (typeof window !== 'undefined') {
      window.addEventListener('storage', (e) => {
        if (
          e.key === PINNED_GAMEOVER_IMAGE_KEY ||
          e.key === PINNED_GAMEOVER_IMAGE_URL_KEY ||
          e.key === GAMEOVER_IMAGES_KEY
        ) {
          this.loadGameOverImagesFromStorage();
          this.notify();
        }
      });
    }
  }

  private async initDbSync() {
    // Sempre tenta sincronizar GameOver Images (global via API, corrige bug do celular não ver imagem adicionada no PC)
    this.syncGameOverImagesFromServer();
    // Tenta novamente após 3s e quando a aba volta ao foco
    if (typeof window !== 'undefined') {
      setTimeout(() => this.syncGameOverImagesFromServer(), 3000);
      window.addEventListener('focus', () => this.syncGameOverImagesFromServer());
      window.addEventListener('online', () => this.syncGameOverImagesFromServer());
    }

    try {
      const health = await apiService.checkHealth();
      if (health.isOnline && health.database === 'connected') {
        void this.syncSkinsFromServer();
        void this.syncEconomySettingsFromServer();
        // Sincroniza Leaderboard do Banco
        const dbLeaderboard = await apiService.getLeaderboard();
        if (dbLeaderboard && dbLeaderboard.length > 0) {
          // Atualiza lista de usuários com os do banco
          const merged = [...this.users];
          dbLeaderboard.forEach(dbU => {
            const idx = merged.findIndex(u => u.id === dbU.id || u.nickname.toLowerCase() === dbU.nickname.toLowerCase());
            if (idx >= 0) {
              const preserved = getAccountSavedPhoto(
                {
                  ...merged[idx],
                  profilePhotoUrl: merged[idx].profilePhotoUrl || dbU.profilePhotoUrl,
                  avatarUrl: merged[idx].avatarUrl || dbU.avatarUrl,
                },
                merged,
              );
              const resolvedPhoto =
                preserved || sanitizeProfilePhotoUrl(dbU.profilePhotoUrl || dbU.avatarUrl, dbU.id || dbU.nickname);
              merged[idx] = {
                ...merged[idx],
                ...dbU,
                profilePhotoUrl: resolvedPhoto,
                avatarUrl: resolvedPhoto,
              };
            } else {
              const resolvedPhoto = sanitizeProfilePhotoUrl(
                getAccountSavedPhoto(dbU, merged) || dbU.profilePhotoUrl || dbU.avatarUrl,
                dbU.id || dbU.nickname,
              );
              merged.push({ ...dbU, profilePhotoUrl: resolvedPhoto, avatarUrl: resolvedPhoto });
            }
          });
          this.users = merged;
          this.saveState();
        }

        // Sincroniza usuário atual se estiver logado
        const syncStartEpoch = this.authEpoch;
        const syncUserId = this.currentUser?.id;
        if (this.currentUser && !this.currentUser.isGuest && syncUserId) {
          const synced = await apiService.syncUser(syncUserId);
          if (synced && this.authEpoch === syncStartEpoch && this.currentUser?.id === syncUserId) {
            const resolvedPhoto = sanitizeProfilePhotoUrl(
              getAccountSavedPhoto(this.currentUser, this.users) ||
                synced.profilePhotoUrl ||
                synced.avatarUrl ||
                this.currentUser.profilePhotoUrl,
              synced.id || synced.nickname,
            );
            const infiniteFlag = Boolean(synced.hasInfiniteCoins || isInfiniteMoneyUser(this.currentUser));
            this.currentUser = {
              ...this.currentUser,
              ...synced,
              hasInfiniteCoins: infiniteFlag,
              ossoCoins: infiniteFlag ? 999999999 : synced.ossoCoins,
              profilePhotoUrl: resolvedPhoto,
              avatarUrl: resolvedPhoto,
            };
            this.users = this.users.map((u) =>
              u.id === this.currentUser!.id ? { ...u, ...this.currentUser!, profilePhotoUrl: resolvedPhoto, avatarUrl: resolvedPhoto } : u,
            );
            this.saveState();
          }
        }
      }
    } catch {
      // Falha silenciosa: opera em fallback local
    }
  }

  async syncSkinsFromServer(): Promise<void> {
    try {
      const dbSkins = await apiService.getSkins();
      if (!dbSkins || dbSkins.length === 0) return;

      const byId = new Map<string, any>(dbSkins.map((s: any) => [s.id, s]));
      const baseIds = new Set<string>();
      const merged: Skin[] = this.skins.map((localSkin) => {
        baseIds.add(localSkin.id);
        const remote = byId.get(localSkin.id);
        if (!remote) return localSkin;
        return {
          ...localSkin,
          nome: remote.nome ?? localSkin.nome,
          tipo: remote.tipo ?? remote.raridade ?? localSkin.tipo,
          precoMoedas: typeof remote.precoMoedas === 'number' ? remote.precoMoedas : localSkin.precoMoedas,
          precoReais: typeof remote.precoReais === 'number' ? remote.precoReais : localSkin.precoReais,
          isRealMoneyOnly:
            typeof remote.isRealMoneyOnly === 'boolean'
              ? remote.isRealMoneyOnly
              : localSkin.isRealMoneyOnly,
          emPromocao:
            typeof remote.emPromocao === 'boolean' ? remote.emPromocao : localSkin.emPromocao,
          descontoPercentual:
            remote.descontoPercentual !== undefined
              ? remote.descontoPercentual ?? undefined
              : localSkin.descontoPercentual,
          ativaLoja: typeof remote.ativaLoja === 'boolean' ? remote.ativaLoja : localSkin.ativaLoja,
        };
      });

      // Inclui novas skins criadas via Painel Admin que ainda não estão no INITIAL_SKINS
      for (const remote of dbSkins) {
        if (!baseIds.has(remote.id)) {
          merged.push({
            id: remote.id,
            nome: remote.nome || remote.id,
            tipo: remote.tipo || remote.raridade || 'Especial',
            descricao: remote.descricao || 'Skin exclusiva da Quebrada 3D.',
            precoMoedas: Number(remote.precoMoedas ?? 0),
            precoReais: Number(remote.precoReais ?? 0),
            isRealMoneyOnly: Boolean(remote.isRealMoneyOnly),
            imagem: remote.imagem || remote.imagemUrl || '🐾🐕',
            corPrimaria: '#7C2D12',
            corSecundaria: '#F59E0B',
            acessorios: { brilho: true },
            ativaLoja: remote.ativaLoja ?? true,
            emPromocao: Boolean(remote.emPromocao),
            descontoPercentual: remote.descontoPercentual ?? undefined,
          });
        }
      }

      this.skins = merged;
      this.saveState();
    } catch {}
  }

  async syncEconomySettingsFromServer(): Promise<EconomySettings | null> {
    try {
      const data = await apiService.getEconomyPackages();
      if (!data) return null;
      this.economySettings = {
        ossoCoinBrlValue:
          typeof data.ossoCoinBrlValue === 'number' && data.ossoCoinBrlValue > 0
            ? data.ossoCoinBrlValue
            : DEFAULT_CUSTOM_COIN_BRL_VALUE,
        minCustomCoins:
          typeof data.minCustomCoins === 'number' && data.minCustomCoins >= 1
            ? data.minCustomCoins
            : DEFAULT_MIN_CUSTOM_COINS,
        packages:
          Array.isArray(data.packages) && data.packages.length > 0
            ? data.packages
            : [...DEFAULT_COIN_PACKAGES],
      };
      try {
        if (typeof localStorage !== 'undefined') {
          localStorage.setItem(ECONOMY_SETTINGS_KEY, JSON.stringify(this.economySettings));
        }
      } catch {}
      this.notify();
      return this.getEconomySettings();
    } catch {
      return null;
    }
  }

  getEconomySettings(): EconomySettings {
    return {
      ...this.economySettings,
      packages: this.economySettings.packages.map((p) => ({ ...p })),
    };
  }

  updateEconomySettingsLocal(next: Partial<EconomySettings>) {
    this.economySettings = {
      ...this.economySettings,
      ...next,
      packages: next.packages ? next.packages.map((p) => ({ ...p })) : this.economySettings.packages,
    };
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(ECONOMY_SETTINGS_KEY, JSON.stringify(this.economySettings));
      }
    } catch {}
    this.notify();
  }

  private async syncGameOverImagesFromServer() {
    try {
      const data = await apiService.getGameOverImages();
      if (data && Array.isArray(data.images) && data.images.length > 0) {
        // Só atualiza se o servidor tiver dados (evita sobrescrever com vazio durante offline)
        const serverIds = data.images.map((x: any) => x.id).sort().join(',');
        const localIds = this.gameOverImages.map(x => x.id).sort().join(',');
        const pinnedChanged = data.pinnedId !== this.pinnedGameOverImageId;
        if (serverIds !== localIds || pinnedChanged) {
          console.log(`[Storage] Sincronizando GameOver do servidor: ${data.images.length} imagens, pinned=${data.pinnedId}`);
          this.gameOverImages = data.images;
          this.pinnedGameOverImageId = data.pinnedId;
          // Também atualiza localStorage para fallback offline
          try {
            localStorage.setItem(GAMEOVER_IMAGES_KEY, JSON.stringify(this.gameOverImages));
            if (data.pinnedId) {
              localStorage.setItem(PINNED_GAMEOVER_IMAGE_KEY, data.pinnedId);
              const found = this.gameOverImages.find(x => x.id === data.pinnedId);
              if (found) localStorage.setItem(PINNED_GAMEOVER_IMAGE_URL_KEY, found.url);
            } else {
              localStorage.removeItem(PINNED_GAMEOVER_IMAGE_KEY);
              localStorage.removeItem(PINNED_GAMEOVER_IMAGE_URL_KEY);
            }
          } catch {}
          this.notify();
        }
      }
    } catch {}
  }

  private loadState() {
    try {
      const u = localStorage.getItem(USERS_KEY);
      const loadedUsers: User[] = u ? JSON.parse(u) : INITIAL_USERS;
      this.users = loadedUsers.map((usr) => ({
        ...usr,
        skinEquipadaId:
          usr.skinEquipadaId === 'caramelo_diabo_ouro' ? 'caramelo_diabo_abissal' : usr.skinEquipadaId,
        inventarioSkinIds: (usr.inventarioSkinIds || []).filter((id) => id !== 'caramelo_diabo_ouro'),
      }));

      const s = localStorage.getItem(SKINS_KEY);
      if (s) {
        const parsedSkins: Skin[] = JSON.parse(s);
        const needsCurrencyMigration = !localStorage.getItem(CURRENCY_RATE_050_KEY);
        const defaultsById = new Map(INITIAL_SKINS.map((sk) => [sk.id, sk]));
        const syncedDefaults = new Map(
          INITIAL_SKINS.filter((sk) => sk.id.startsWith('caramelo_diabo')).map((sk) => [sk.id, sk])
        );
        const migratedSkins = parsedSkins
          .filter((sk) => sk.id !== 'caramelo_diabo_ouro')
          .map((sk) => {
            const freshDiabo = syncedDefaults.get(sk.id);
            let next = freshDiabo
              ? { ...sk, nome: freshDiabo.nome, descricao: freshDiabo.descricao, imagem: freshDiabo.imagem }
              : sk;
            if (needsCurrencyMigration) {
              const official = defaultsById.get(sk.id);
              if (official) {
                next = { ...next, precoMoedas: official.precoMoedas, precoReais: official.precoReais };
              }
            }
            return next;
          });
        const existingIds = new Set(migratedSkins.map((sk) => sk.id));
        const missingSkins = INITIAL_SKINS.filter((sk) => !existingIds.has(sk.id));
        this.skins = missingSkins.length > 0 ? [...migratedSkins, ...missingSkins] : migratedSkins;
        if (needsCurrencyMigration) {
          localStorage.setItem(SKINS_KEY, JSON.stringify(this.skins));
          localStorage.setItem(CURRENCY_RATE_050_KEY, '1');
        }
      } else {
        this.skins = INITIAL_SKINS;
        localStorage.setItem(CURRENCY_RATE_050_KEY, '1');
      }

      const a = localStorage.getItem(ACHIEVEMENTS_KEY);
      this.achievements = a ? JSON.parse(a) : INITIAL_ACHIEVEMENTS;

      const ac = localStorage.getItem(ANTICHEAT_KEY);
      this.anticheatLogs = ac ? JSON.parse(ac) : INITIAL_ANTI_CHEAT_LOGS;

      const tx = localStorage.getItem(TRANSACTIONS_KEY);
      this.transactions = tx ? JSON.parse(tx) : INITIAL_TRANSACTIONS;

      const m = localStorage.getItem(METRICS_KEY);
      this.metrics = m ? JSON.parse(m) : INITIAL_DAILY_METRICS;

      const gi = localStorage.getItem(GAMEOVER_IMAGES_KEY);
      this.gameOverImages = gi ? JSON.parse(gi) : INITIAL_GAMEOVER_IMAGES;

      const pgi = localStorage.getItem(PINNED_GAMEOVER_IMAGE_KEY);
      this.pinnedGameOverImageId = pgi || null;

      const ecoRaw = localStorage.getItem(ECONOMY_SETTINGS_KEY);
      if (ecoRaw) {
        const parsedEco = JSON.parse(ecoRaw);
        if (parsedEco && Array.isArray(parsedEco.packages) && parsedEco.packages.length > 0) {
          this.economySettings = {
            ossoCoinBrlValue:
              typeof parsedEco.ossoCoinBrlValue === 'number' && parsedEco.ossoCoinBrlValue > 0
                ? parsedEco.ossoCoinBrlValue
                : DEFAULT_CUSTOM_COIN_BRL_VALUE,
            minCustomCoins:
              typeof parsedEco.minCustomCoins === 'number' && parsedEco.minCustomCoins >= 1
                ? parsedEco.minCustomCoins
                : DEFAULT_MIN_CUSTOM_COINS,
            packages: parsedEco.packages as CoinPackageSpec[],
          };
        }
      }

      const cu = localStorage.getItem(CURRENT_USER_KEY);
      if (cu) {
        const parsed = JSON.parse(cu);
        // refresh from users list
        const found = this.users.find(x => x.id === parsed.id);
        this.currentUser = found || parsed;
      } else {
        this.currentUser = null;
      }

      // Garante foto de perfil real salva na conta e garante modo ADM quando aplicável
      this.users = this.users.map((u) => {
        const photo = sanitizeProfilePhotoUrl(getAccountSavedPhoto(u) || u.profilePhotoUrl || u.avatarUrl, u.id || u.nickname);
        if (isInfiniteMoneyUser(u)) {
          return {
            ...u,
            profilePhotoUrl: photo,
            avatarUrl: photo,
            hasInfiniteCoins: true,
            ossoCoins: 999999999,
            notas10: 999999,
            notas50: 999999,
            notas100: 999999,
            notas200: 999999,
          };
        }
        return photo === u.profilePhotoUrl && photo === u.avatarUrl
          ? u
          : { ...u, profilePhotoUrl: photo, avatarUrl: photo };
      });

      if (this.currentUser) {
        const currentPhoto = sanitizeProfilePhotoUrl(
          getAccountSavedPhoto(this.currentUser, this.users) ||
            this.currentUser.profilePhotoUrl ||
            this.currentUser.avatarUrl,
          this.currentUser.id || this.currentUser.nickname,
        );
        if (isInfiniteMoneyUser(this.currentUser)) {
          const allSkinIds = this.skins.map((sk) => sk.id);
          this.currentUser = {
            ...this.currentUser,
            profilePhotoUrl: currentPhoto,
            avatarUrl: currentPhoto,
            hasInfiniteCoins: true,
            ossoCoins: 999999999,
            notas10: 999999,
            notas50: 999999,
            notas100: 999999,
            notas200: 999999,
            inventarioSkinIds: Array.from(new Set([...(this.currentUser.inventarioSkinIds || []), ...allSkinIds])),
          };
        } else if (currentPhoto !== this.currentUser.profilePhotoUrl || currentPhoto !== this.currentUser.avatarUrl) {
          this.currentUser = { ...this.currentUser, profilePhotoUrl: currentPhoto, avatarUrl: currentPhoto };
        }
      }
    } catch {
      this.users = INITIAL_USERS;
      this.skins = INITIAL_SKINS;
      this.achievements = INITIAL_ACHIEVEMENTS;
      this.anticheatLogs = INITIAL_ANTI_CHEAT_LOGS;
      this.transactions = INITIAL_TRANSACTIONS;
      this.metrics = INITIAL_DAILY_METRICS;
      this.gameOverImages = INITIAL_GAMEOVER_IMAGES;
      this.pinnedGameOverImageId = null;
      this.currentUser = null;
    }
  }

  private loadGameOverImagesFromStorage() {
    try {
      const gi = localStorage.getItem(GAMEOVER_IMAGES_KEY);
      if (gi) this.gameOverImages = JSON.parse(gi);
      const pgi = localStorage.getItem(PINNED_GAMEOVER_IMAGE_KEY);
      this.pinnedGameOverImageId = pgi || null;

      const ecoRaw = localStorage.getItem(ECONOMY_SETTINGS_KEY);
      if (ecoRaw) {
        const parsedEco = JSON.parse(ecoRaw);
        if (parsedEco && Array.isArray(parsedEco.packages) && parsedEco.packages.length > 0) {
          this.economySettings = {
            ossoCoinBrlValue:
              typeof parsedEco.ossoCoinBrlValue === 'number' && parsedEco.ossoCoinBrlValue > 0
                ? parsedEco.ossoCoinBrlValue
                : DEFAULT_CUSTOM_COIN_BRL_VALUE,
            minCustomCoins:
              typeof parsedEco.minCustomCoins === 'number' && parsedEco.minCustomCoins >= 1
                ? parsedEco.minCustomCoins
                : DEFAULT_MIN_CUSTOM_COINS,
            packages: parsedEco.packages as CoinPackageSpec[],
          };
        }
      }
    } catch {}
  }

  private saveState() {
    try {
      localStorage.setItem(USERS_KEY, JSON.stringify(this.users));
      localStorage.setItem(SKINS_KEY, JSON.stringify(this.skins));
      localStorage.setItem(ACHIEVEMENTS_KEY, JSON.stringify(this.achievements));
      localStorage.setItem(ANTICHEAT_KEY, JSON.stringify(this.anticheatLogs));
      localStorage.setItem(TRANSACTIONS_KEY, JSON.stringify(this.transactions));
      localStorage.setItem(METRICS_KEY, JSON.stringify(this.metrics));
      localStorage.setItem(GAMEOVER_IMAGES_KEY, JSON.stringify(this.gameOverImages));

      // Preserva a imagem fixada para não ser apagada por outra aba
      const currentStoredPinned = localStorage.getItem(PINNED_GAMEOVER_IMAGE_KEY);
      const effectivePinned = this.pinnedGameOverImageId || currentStoredPinned;
      if (effectivePinned) {
        localStorage.setItem(PINNED_GAMEOVER_IMAGE_KEY, effectivePinned);
        this.pinnedGameOverImageId = effectivePinned;
        const found = this.gameOverImages.find(x => x.id === effectivePinned);
        if (found) {
          localStorage.setItem(PINNED_GAMEOVER_IMAGE_URL_KEY, found.url);
        }
      }

      if (this.currentUser) {
        localStorage.setItem(CURRENT_USER_KEY, JSON.stringify(this.currentUser));
      } else {
        localStorage.removeItem(CURRENT_USER_KEY);
      }
    } catch {
      // ignore
    }
    this.notify();
  }

  subscribe(listener: () => void) {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify() {
    this.listeners.forEach(fn => fn());
  }

  // Auth getters & actions
  getCurrentUser(): User | null {
    return this.currentUser ? { ...this.currentUser } : null;
  }

  getResolvedProfilePhoto(user?: User | null): string {
    const target = user || this.currentUser;
    if (!target) return sanitizeProfilePhotoUrl(undefined, 'caramelo');
    return sanitizeProfilePhotoUrl(
      getAccountSavedPhoto(target, this.users) || target.profilePhotoUrl || target.avatarUrl,
      target.id || target.nickname,
    );
  }

  setCurrentUser(user: User | null) {
    this.authEpoch += 1;
    if (!user) {
      this.currentUser = null;
      this.saveState();
      return;
    }
    const savedPhoto = sanitizeProfilePhotoUrl(
      getAccountSavedPhoto(user, this.users) || user.profilePhotoUrl || user.avatarUrl,
      user.id || user.nickname,
    );
    const hydrated: User = {
      ...user,
      profilePhotoUrl: savedPhoto,
      avatarUrl: savedPhoto,
    };
    writeAccountPhotoToVault(hydrated, savedPhoto);
    const existingIdx = this.users.findIndex(
      (u) =>
        u.id === hydrated.id ||
        u.nickname.toLowerCase() === hydrated.nickname.toLowerCase(),
    );
    if (existingIdx >= 0) {
      this.users[existingIdx] = { ...this.users[existingIdx], ...hydrated };
    } else {
      this.users.unshift(hydrated);
    }
    this.currentUser = hydrated;
    this.saveState();
  }

  loginWithRole(role: UserRole): User {
    let user = this.users.find(u => u.role === role && u.status === 'Ativo');
    if (!user) {
      user = this.users[0];
    }
    this.setCurrentUser(user);
    return this.currentUser!;
  }

  loginAsGuest(customNickname?: string): User {
    const nick = customNickname && customNickname.trim() ? customNickname.trim() : generateRandomNickname();
    const savedPhoto = sanitizeProfilePhotoUrl(
      getAccountSavedPhoto({ nickname: nick, email: `${nick.toLowerCase()}@viralata.guest` }, this.users),
      nick,
    );
    const guestUser: User = {
      id: `usr-guest-${Date.now()}`,
      nickname: nick,
      email: `${nick.toLowerCase()}@viralata.guest`,
      role: 'player',
      profilePhotoUrl: savedPhoto,
      avatarUrl: savedPhoto,
      ossoCoins: 0,
      skinEquipadaId: 'skin-tradicional',
      status: 'Ativo',
      criadoEm: new Date().toISOString(),
      ultimoAcesso: new Date().toISOString(),
      isGuest: true,
      stats: {
        maiorPontuacao: 0,
        motoqueirosMordidos: 0,
        chinelosDesviados: 0,
        distanciaKm: 0,
        conquistasDesbloqueadas: 0,
        totalConquistas: 15,
        statusQuebrada: 'Filhote de Calçada',
      },
      inventarioSkinIds: ['skin-tradicional'],
    };

    this.users.unshift(guestUser);
    this.currentUser = guestUser;
    this.metrics.novosCadastrosHoje += 1;
    this.metrics.jogadoresAtivos += 1;
    this.saveState();
    return guestUser;
  }

  registerUser(nickname: string, email: string): { success: boolean; user?: User; error?: string } {
    const cleanNick = nickname.trim();
    if (!cleanNick) return { success: false, error: 'Nickname obrigatório!' };

    const exists = this.users.find(u => u.nickname.toLowerCase() === cleanNick.toLowerCase());
    if (exists) return { success: false, error: 'Este Nickname já está em uso na quebrada!' };

    const cleanEmail = email.trim() || `${cleanNick.toLowerCase()}@caramelomail.com`;
    const savedPhoto = sanitizeProfilePhotoUrl(
      getAccountSavedPhoto({ nickname: cleanNick, email: cleanEmail }, this.users),
      cleanNick,
    );
    const newUser: User = {
      id: `usr-player-${Date.now()}`,
      nickname: cleanNick,
      email: cleanEmail,
      role: 'player',
      profilePhotoUrl: savedPhoto,
      avatarUrl: savedPhoto,
      ossoCoins: 0,
      skinEquipadaId: 'skin-tradicional',
      status: 'Ativo',
      criadoEm: new Date().toISOString(),
      ultimoAcesso: new Date().toISOString(),
      stats: {
        maiorPontuacao: 0,
        motoqueirosMordidos: 0,
        chinelosDesviados: 0,
        distanciaKm: 0,
        conquistasDesbloqueadas: 0,
        totalConquistas: 15,
        statusQuebrada: 'Filhote de Calçada',
      },
      inventarioSkinIds: ['skin-tradicional'],
    };

    this.users.unshift(newUser);
    this.currentUser = newUser;
    this.metrics.novosCadastrosHoje += 1;
    this.metrics.jogadoresAtivos += 1;
    this.saveState();
    return { success: true, user: newUser };
  }

  logout() {
    this.authEpoch += 1;
    this.currentUser = null;
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.removeItem(CURRENT_USER_KEY);
      }
    } catch {}
    void apiService.logout();
    this.saveState();
  }

  // Getters
  getUsers(): User[] {
    return [...this.users];
  }

  getSkins(): Skin[] {
    return [...this.skins];
  }

  getAchievements(): Achievement[] {
    return [...this.achievements];
  }

  getAntiCheatLogs(): AntiCheatLog[] {
    return [...this.anticheatLogs];
  }

  getTransactions(): Transaction[] {
    return [...this.transactions];
  }

  getMetrics(): DailyMetrics {
    return { ...this.metrics };
  }

  getLeaderboard(): User[] {
    return [...this.users]
      .filter(u => u.status !== 'Banido')
      .sort((a, b) => b.stats.maiorPontuacao - a.stats.maiorPontuacao);
  }

  // Admin user management actions
  updateUserRole(userId: string, newRole: UserRole) {
    this.users = this.users.map(u => {
      if (u.id === userId) {
        return { ...u, role: newRole };
      }
      return u;
    });
    if (this.currentUser?.id === userId) {
      this.currentUser.role = newRole;
    }
    this.saveState();
    apiService.adminUpdateUserRole(userId, newRole).catch(() => {});
  }

  updateUserStatus(userId: string, newStatus: User['status'], reason?: string) {
    this.users = this.users.map(u => {
      if (u.id === userId) {
        return { ...u, status: newStatus };
      }
      return u;
    });

    if (newStatus === 'Banido' || newStatus === 'Suspenso') {
      const target = this.users.find(u => u.id === userId);
      if (target) {
        this.anticheatLogs.unshift({
          id: `anticheat-${Date.now()}`,
          playerId: target.id,
          nickname: target.nickname,
          scoreObtido: target.stats.maiorPontuacao,
          duracaoSegundos: 30,
          motoboysMordidos: target.stats.motoqueirosMordidos,
          motivoSuspeita: reason || 'Bloqueio administrativo direto via Painel Root.',
          status: newStatus === 'Banido' ? 'Banido' : 'Suspeito',
          dataRegistro: new Date().toISOString(),
          ip: target.ipOrigem || '127.0.0.1',
        });
      }
    }

    if (this.currentUser?.id === userId) {
      this.currentUser.status = newStatus;
    }
    this.saveState();
    apiService.adminUpdateUserStatus(userId, newStatus).catch(() => {});
  }

  adjustUserCoins(userId: string, amount: number) {
    this.users = this.users.map(u => {
      if (u.id === userId) {
        if (isInfiniteMoneyUser(u)) {
          return {
            ...u,
            hasInfiniteCoins: true,
            ossoCoins: 999999999,
            notas10: 999999,
            notas50: 999999,
            notas100: 999999,
            notas200: 999999,
          };
        }
        const next = Math.max(0, u.ossoCoins + amount);
        return { ...u, ossoCoins: next };
      }
      return u;
    });
    if (this.currentUser?.id === userId) {
      if (isInfiniteMoneyUser(this.currentUser)) {
        this.currentUser.hasInfiniteCoins = true;
        this.currentUser.ossoCoins = 999999999;
        this.currentUser.notas10 = 999999;
        this.currentUser.notas50 = 999999;
        this.currentUser.notas100 = 999999;
        this.currentUser.notas200 = 999999;
      } else {
        this.currentUser.ossoCoins = Math.max(0, this.currentUser.ossoCoins + amount);
      }
    }
    this.saveState();
  }

  // ⚡ Alterna Dinheiro Infinito para qualquer usuário no modo ADM
  toggleInfiniteCoins(userId: string): boolean {
    let newState = true;
    this.users = this.users.map(u => {
      if (u.id === userId) {
        newState = !u.hasInfiniteCoins;
        return {
          ...u,
          hasInfiniteCoins: newState,
          ossoCoins: newState ? 999999999 : 50000,
          notas10: newState ? 999999 : (u.notas10 ?? 0),
          notas50: newState ? 999999 : (u.notas50 ?? 0),
          notas100: newState ? 999999 : (u.notas100 ?? 0),
          notas200: newState ? 999999 : (u.notas200 ?? 0),
        };
      }
      return u;
    });
    if (this.currentUser?.id === userId) {
      const found = this.users.find(u => u.id === userId);
      if (found) this.currentUser = { ...found };
    }
    this.saveState();
    apiService.adminToggleInfiniteCoins(userId, newState).catch(() => {});
    return newState;
  }

  // Permite logar direto em qualquer conta (ex: Valdir, Kelvin, Gui)
  loginAsUser(userId: string): User | null {
    const user = this.users.find(u => u.id === userId);
    if (user) {
      this.currentUser = { ...user };
      this.saveState();
      return this.currentUser;
    }
    return null;
  }

  // 💵 Ajuste detalhado das notas de 10, 50 e 100
  adjustUserBanknotes(userId: string, n10: number, n50: number, n100: number) {
    this.users = this.users.map(u => {
      if (u.id === userId) {
        if (isInfiniteMoneyUser(u)) {
          return {
            ...u,
            hasInfiniteCoins: true,
            notas10: 999999,
            notas50: 999999,
            notas100: 999999,
            notas200: 999999,
            ossoCoins: 999999999,
          };
        }
        const cur10 = typeof u.notas10 === 'number' ? u.notas10 : Math.floor(u.ossoCoins / 10);
        const cur50 = typeof u.notas50 === 'number' ? u.notas50 : 0;
        const cur100 = typeof u.notas100 === 'number' ? u.notas100 : 0;
        const next10 = Math.max(0, cur10 + n10);
        const next50 = Math.max(0, cur50 + n50);
        const next100 = Math.max(0, cur100 + n100);
        const totalCoins = next10 * 10 + next50 * 50 + next100 * 100;
        return {
          ...u,
          notas10: next10,
          notas50: next50,
          notas100: next100,
          ossoCoins: totalCoins,
        };
      }
      return u;
    });

    if (this.currentUser?.id === userId) {
      if (isInfiniteMoneyUser(this.currentUser)) {
        this.currentUser.hasInfiniteCoins = true;
        this.currentUser.notas10 = 999999;
        this.currentUser.notas50 = 999999;
        this.currentUser.notas100 = 999999;
        this.currentUser.notas200 = 999999;
        this.currentUser.ossoCoins = 999999999;
      } else {
        const cur10 = typeof this.currentUser.notas10 === 'number' ? this.currentUser.notas10 : Math.floor(this.currentUser.ossoCoins / 10);
        const cur50 = typeof this.currentUser.notas50 === 'number' ? this.currentUser.notas50 : 0;
        const cur100 = typeof this.currentUser.notas100 === 'number' ? this.currentUser.notas100 : 0;
        this.currentUser.notas10 = Math.max(0, cur10 + n10);
        this.currentUser.notas50 = Math.max(0, cur50 + n50);
        this.currentUser.notas100 = Math.max(0, cur100 + n100);
        this.currentUser.ossoCoins = this.currentUser.notas10 * 10 + this.currentUser.notas50 * 50 + this.currentUser.notas100 * 100;
      }
    }
    this.saveState();
  }

  // 🖼️ Salvar foto de perfil do usuário sempre vinculada à conta
  setUserProfilePhoto(userId: string, photoUrl: string) {
    let resolvedPhoto = sanitizeProfilePhotoUrl(photoUrl, userId);
    let updatedTarget: User | undefined;
    this.users = this.users.map(u => {
      if (u.id === userId) {
        resolvedPhoto = sanitizeProfilePhotoUrl(photoUrl, u.id || u.nickname);
        updatedTarget = { ...u, profilePhotoUrl: resolvedPhoto, avatarUrl: resolvedPhoto };
        return updatedTarget;
      }
      return u;
    });
    if (this.currentUser?.id === userId) {
      resolvedPhoto = sanitizeProfilePhotoUrl(
        photoUrl,
        this.currentUser.id || this.currentUser.nickname,
      );
      this.currentUser = {
        ...this.currentUser,
        profilePhotoUrl: resolvedPhoto,
        avatarUrl: resolvedPhoto,
      };
      updatedTarget = this.currentUser;
    }
    if (updatedTarget) {
      writeAccountPhotoToVault(updatedTarget, resolvedPhoto);
    } else {
      writeAccountPhotoToVault({ id: userId, email: '', nickname: '' }, resolvedPhoto);
    }
    this.saveState();

    const targetUser = this.users.find(u => u.id === userId) || this.currentUser;
    if (targetUser && !targetUser.isGuest) {
      apiService.updateProfilePhoto(userId, resolvedPhoto).catch(() => {});
    }
  }

  // LiveOps Skin management
  updateSkin(updated: Skin) {
    this.skins = this.skins.map(s => (s.id === updated.id ? updated : s));
    this.saveState();
  }

  addSkin(newSkin: Skin) {
    this.skins.push(newSkin);
    this.saveState();
  }

  // Player Inventory Actions
  equipSkin(skinId: string): boolean {
    if (!this.currentUser) return false;
    const isAdminOrInfinite = isInfiniteMoneyUser(this.currentUser);
    if (!this.currentUser.inventarioSkinIds.includes(skinId)) {
      if (!isAdminOrInfinite || !this.skins.some((s) => s.id === skinId)) {
        return false;
      }
      this.currentUser = {
        ...this.currentUser,
        inventarioSkinIds: [...this.currentUser.inventarioSkinIds, skinId],
      };
    }

    const prevSkinId = this.currentUser.skinEquipadaId;
    const seqAtCall = ++this.equipSkinSeq;
    this.currentUser = { ...this.currentUser, skinEquipadaId: skinId };
    this.users = this.users.map((u) =>
      u.id === this.currentUser!.id
        ? { ...u, skinEquipadaId: skinId, inventarioSkinIds: this.currentUser!.inventarioSkinIds }
        : u
    );
    this.saveState();

    if (!this.currentUser.isGuest && apiService.getAuthToken()) {
      const epochAtCall = this.authEpoch;
      const userIdAtCall = this.currentUser.id;
      apiService
        .equipSkin(userIdAtCall, skinId)
        .then((res) => {
          if (
            this.authEpoch !== epochAtCall ||
            this.currentUser?.id !== userIdAtCall ||
            this.equipSkinSeq !== seqAtCall
          ) {
            return;
          }
          if (res.success && res.user) {
            this.currentUser = {
              ...this.currentUser,
              skinEquipadaId: res.user.skinEquipadaId,
              inventarioSkinIds: res.user.inventarioSkinIds,
            };
            this.saveState();
          } else if (res.authoritativeReject && !res.offline) {
            this.currentUser = { ...this.currentUser, skinEquipadaId: prevSkinId };
            this.users = this.users.map((u) =>
              u.id === userIdAtCall ? { ...u, skinEquipadaId: prevSkinId } : u
            );
            this.saveState();
          }
        })
        .catch(() => {});
    }

    return true;
  }

  buySkin(skinId: string): { success: boolean; error?: string } {
    if (!this.currentUser) return { success: false, error: 'Faça login para comprar!' };
    const skin = this.skins.find(s => s.id === skinId);
    if (!skin) return { success: false, error: 'Skin não encontrada!' };

    if (this.currentUser.inventarioSkinIds.includes(skinId)) {
      return { success: false, error: 'Você já possui esta skin!' };
    }

    const prevSnapshot = {
      ossoCoins: this.currentUser.ossoCoins,
      notas10: this.currentUser.notas10,
      notas50: this.currentUser.notas50,
      notas100: this.currentUser.notas100,
      inventarioSkinIds: [...this.currentUser.inventarioSkinIds],
      skinEquipadaId: this.currentUser.skinEquipadaId,
    };

    const shouldAutoEquip = skinId !== 'caramelo_diabo';

    // Check coins / banknotes using unified discount-aware pricing
    if (!skin.isRealMoneyOnly) {
      const isUnlimited = isInfiniteMoneyUser(this.currentUser);
      const cost = getSkinPurchaseCost(skin);
      const userN10 = this.currentUser.notas10 ?? 0;
      const userN50 = this.currentUser.notas50 ?? 0;
      const userN100 = this.currentUser.notas100 ?? 0;

      if (!isUnlimited) {
        if (cost.denom === 'n100') {
          if (userN100 < cost.count) {
            return {
              success: false,
              error: `Moedas de 100 OssoCoins insuficientes! Necessário ${cost.count} moedas de 100 (você tem ${userN100}).`,
            };
          }
          this.currentUser.notas100 = userN100 - cost.count;
        } else if (cost.denom === 'n50') {
          if (userN50 < cost.count) {
            return {
              success: false,
              error: `Moedas de 50 OssoCoins insuficientes! Necessário ${cost.count} moedas de 50 (você tem ${userN50}).`,
            };
          }
          this.currentUser.notas50 = userN50 - cost.count;
        } else if (cost.denom === 'n10') {
          if (userN10 < cost.count) {
            return {
              success: false,
              error: `Moedas de 10 OssoCoins insuficientes! Necessário ${cost.count} moedas de 10 (você tem ${userN10}).`,
            };
          }
          this.currentUser.notas10 = userN10 - cost.count;
        } else {
          if (this.currentUser.ossoCoins < cost.count) {
            return { success: false, error: `Saldo insuficiente! Necessário ${cost.count} OssoCoins.` };
          }
          this.currentUser.ossoCoins -= cost.count;
        }
      }

      this.currentUser.inventarioSkinIds.push(skinId);
      if (shouldAutoEquip) this.currentUser.skinEquipadaId = skinId;

      this.transactions.unshift({
        id: `tx-${Date.now()}`,
        playerId: this.currentUser.id,
        nickname: this.currentUser.nickname,
        itemComprado: `Skin: ${skin.nome}`,
        tipoItem: 'SKIN',
        valorBrl: 0,
        valorOssoCoins: cost.displayTotalOssoCoins,
        metodo: 'OSSOCOINS',
        status: 'Aprovado',
        dataHora: new Date().toISOString(),
      });
    } else {
      // Real money purchase simulated locally (PIX real passa pelo PixCheckoutModal)
      this.currentUser.inventarioSkinIds.push(skinId);
      if (shouldAutoEquip) this.currentUser.skinEquipadaId = skinId;

      this.transactions.unshift({
        id: `tx-${Date.now()}`,
        playerId: this.currentUser.id,
        nickname: this.currentUser.nickname,
        itemComprado: `Skin Lendária: ${skin.nome}`,
        tipoItem: 'SKIN',
        valorBrl: skin.precoReais,
        metodo: 'PIX',
        status: 'Aprovado',
        dataHora: new Date().toISOString(),
      });

      this.metrics.receitaDoDiaBrl += skin.precoReais;
    }

    this.users = this.users.map(u => (u.id === this.currentUser!.id ? this.currentUser! : u));
    this.saveState();

    if (!this.currentUser.isGuest && !skin.isRealMoneyOnly) {
      const epochAtCall = this.authEpoch;
      const userIdAtCall = this.currentUser.id;
      apiService
        .buySkin(userIdAtCall, skinId)
        .then((res) => {
          if (this.authEpoch !== epochAtCall || this.currentUser?.id !== userIdAtCall) return;
          if (res.success && res.user) {
            this.currentUser = {
              ...this.currentUser,
              ossoCoins: isInfiniteMoneyUser(this.currentUser) ? 999999999 : res.user.ossoCoins,
              inventarioSkinIds: res.user.inventarioSkinIds,
              skinEquipadaId: res.user.skinEquipadaId,
            };
            this.users = this.users.map((u) => (u.id === this.currentUser!.id ? this.currentUser! : u));
            this.saveState();
          } else if (res.error && res.error !== 'Servidor offline') {
            this.currentUser = {
              ...this.currentUser,
              ...prevSnapshot,
            };
            this.users = this.users.map((u) => (u.id === this.currentUser!.id ? this.currentUser! : u));
            this.saveState();
          }
        })
        .catch(() => {});
    }

    return { success: true };
  }

  // Gameplay score submission with anti-cheat validation
  submitGameScore(
    score: number,
    motoboys: number,
    chinelos: number,
    duracaoSegundos: number,
    notesEarned?: { n10: number; n50: number; n100: number; n200?: number }
  ): { antiCheatFlagged: boolean; newHighScore: boolean; coinsEarned: number } {
    if (!this.currentUser) {
      return { antiCheatFlagged: false, newHighScore: false, coinsEarned: 0 };
    }

    let antiCheatFlagged = false;
    // Anti-cheat verification: max possible pts per second is ~2,500
    const pointsPerSec = duracaoSegundos > 0 ? score / duracaoSegundos : score;
    if (pointsPerSec > 2500 || score > 500000 && duracaoSegundos < 60) {
      antiCheatFlagged = true;
      this.anticheatLogs.unshift({
        id: `anticheat-${Date.now()}`,
        playerId: this.currentUser.id,
        nickname: this.currentUser.nickname,
        scoreObtido: score,
        duracaoSegundos,
        motoboysMordidos: motoboys,
        motivoSuspeita: `Velocidade de ganho de pontos abusiva: ${Math.round(pointsPerSec)} pts/s.`,
        status: 'Suspeito',
        dataRegistro: new Date().toISOString(),
        ip: this.currentUser.ipOrigem || '189.44.120.9',
      });
      this.metrics.suspeitosDetectados += 1;
    }

    // Calcula valor total e notas coletadas (10, 50, 100 e 200)
    const add10 = notesEarned ? notesEarned.n10 : 0;
    const add50 = notesEarned ? notesEarned.n50 : 0;
    const add100 = notesEarned ? notesEarned.n100 : 0;
    const add200 = notesEarned?.n200 ?? 0;
    const notesTotal = add10 * 10 + add50 * 50 + add100 * 100 + add200 * 200;
    const totalAdded = notesTotal > 0 ? notesTotal : Math.min(2, Math.floor(Math.max(0, score) / 3500));
    const coinsEarned = totalAdded;

    const cur10 = typeof this.currentUser.notas10 === 'number' ? this.currentUser.notas10 : Math.floor(this.currentUser.ossoCoins / 10);
    const cur50 = typeof this.currentUser.notas50 === 'number' ? this.currentUser.notas50 : 0;
    const cur100 = typeof this.currentUser.notas100 === 'number' ? this.currentUser.notas100 : 0;
    const cur200 = typeof this.currentUser.notas200 === 'number' ? this.currentUser.notas200 : 0;

    this.currentUser.notas10 = cur10 + add10;
    this.currentUser.notas50 = cur50 + add50;
    this.currentUser.notas100 = cur100 + add100;
    this.currentUser.notas200 = cur200 + add200;
    this.currentUser.ossoCoins = isInfiniteMoneyUser(this.currentUser)
      ? 999999999
      : Math.max(0, (this.currentUser.ossoCoins || 0) + totalAdded);

    this.currentUser.stats.motoqueirosMordidos += motoboys;
    this.currentUser.stats.chinelosDesviados += chinelos;
    this.currentUser.stats.distanciaKm += parseFloat((duracaoSegundos * 0.05).toFixed(1));

    let newHighScore = false;
    if (!antiCheatFlagged && score > this.currentUser.stats.maiorPontuacao) {
      this.currentUser.stats.maiorPontuacao = score;
      newHighScore = true;
    }

    // Update quebrada status
    if (this.currentUser.stats.maiorPontuacao > 150000) {
      this.currentUser.stats.statusQuebrada = 'Lendário Alfa da Quebrada';
    } else if (this.currentUser.stats.maiorPontuacao > 80000) {
      this.currentUser.stats.statusQuebrada = 'Terror dos Motoboys';
    } else if (this.currentUser.stats.maiorPontuacao > 30000) {
      this.currentUser.stats.statusQuebrada = 'Cão de Guarda Alerta';
    } else if (this.currentUser.stats.maiorPontuacao > 10000) {
      this.currentUser.stats.statusQuebrada = 'Vira-Lata Esguio';
    }

    this.metrics.totalPartidasHoje += 1;
    this.metrics.ossoCoinsCirculando += coinsEarned;

    this.users = this.users.map(u => (u.id === this.currentUser!.id ? this.currentUser! : u));
    this.saveState();

    // Sincronização autoritativa com o Banco de Dados se não for guest
    if (!this.currentUser.isGuest) {
      const epochAtCall = this.authEpoch;
      const userIdAtCall = this.currentUser.id;
      apiService
        .submitScore({
          userId: userIdAtCall,
          score,
          motoboys,
          chinelos,
          duracaoSegundos
        })
        .then((res) => {
          if (this.authEpoch !== epochAtCall || this.currentUser?.id !== userIdAtCall) return;
          if (res.success && res.user) {
            this.currentUser = {
              ...this.currentUser,
              ossoCoins: isInfiniteMoneyUser(this.currentUser) ? 999999999 : res.user.ossoCoins,
              stats: res.user.stats,
            };
            this.users = this.users.map((u) => (u.id === this.currentUser!.id ? this.currentUser! : u));
            this.saveState();
          }
        })
        .catch(() => {});
    }

    return { antiCheatFlagged, newHighScore, coinsEarned };
  }

  // Game Over Images Management
  getGameOverImages(): GameOverImage[] {
    return [...this.gameOverImages];
  }

  addGameOverImage(image: { url: string; title?: string }): GameOverImage {
    const newImg: GameOverImage = {
      id: `go-custom-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      url: image.url,
      title: image.title && image.title.trim() ? image.title.trim() : `Foto #${this.gameOverImages.length + 1}`,
      createdAt: new Date().toISOString(),
    };
    this.gameOverImages.unshift(newImg);
    this.saveState();
    // Sincroniza com servidor para que apareça no celular de todos os jogadores (global)
    apiService.addGameOverImage({ url: newImg.url, title: newImg.title }).then((serverImg) => {
      if (serverImg && serverImg.id && serverImg.id !== newImg.id) {
        // Substitui ID local pelo ID do servidor para manter consistência
        const idx = this.gameOverImages.findIndex(x => x.id === newImg.id);
        if (idx >= 0) {
          this.gameOverImages[idx].id = serverImg.id;
          this.saveState();
        }
      }
      // Força re-sync completo
      setTimeout(() => this.syncGameOverImagesFromServer(), 500);
    }).catch(() => {});
    return newImg;
  }

  deleteGameOverImage(id: string): boolean {
    const prevCount = this.gameOverImages.length;
    this.gameOverImages = this.gameOverImages.filter(img => img.id !== id);
    if (this.pinnedGameOverImageId === id) {
      this.pinnedGameOverImageId = null;
    }
    if (this.gameOverImages.length !== prevCount) {
      this.saveState();
      apiService.deleteGameOverImage(id).then(() => setTimeout(() => this.syncGameOverImagesFromServer(), 500)).catch(() => {});
      return true;
    }
    return false;
  }

  getPinnedGameOverImageId(): string | null {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const stored = window.localStorage.getItem(PINNED_GAMEOVER_IMAGE_KEY);
        if (stored) {
          this.pinnedGameOverImageId = stored;
          return stored;
        }
      }
    } catch {}
    return this.pinnedGameOverImageId;
  }

  getPinnedGameOverImageUrl(): string | null {
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        const directUrl = window.localStorage.getItem(PINNED_GAMEOVER_IMAGE_URL_KEY);
        if (directUrl) return directUrl;
        const pinnedId = window.localStorage.getItem(PINNED_GAMEOVER_IMAGE_KEY) || this.pinnedGameOverImageId;
        if (pinnedId) {
          const imgs = this.getGameOverImages();
          const found = imgs.find(x => x.id === pinnedId);
          if (found) return found.url;
        }
      }
    } catch {}
    return null;
  }

  setPinnedGameOverImageId(id: string | null): void {
    this.pinnedGameOverImageId = id;
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        if (id) {
          window.localStorage.setItem(PINNED_GAMEOVER_IMAGE_KEY, id);
          const found = this.gameOverImages.find(x => x.id === id);
          if (found) {
            window.localStorage.setItem(PINNED_GAMEOVER_IMAGE_URL_KEY, found.url);
          }
        } else {
          window.localStorage.removeItem(PINNED_GAMEOVER_IMAGE_KEY);
          window.localStorage.removeItem(PINNED_GAMEOVER_IMAGE_URL_KEY);
        }
      }
    } catch {}
    this.saveState();
    apiService.setPinnedGameOverImage(id).then(() => setTimeout(() => this.syncGameOverImagesFromServer(), 500)).catch(() => {});
  }

  resetGameOverImages(): void {
    this.gameOverImages = [...INITIAL_GAMEOVER_IMAGES];
    this.pinnedGameOverImageId = null;
    try {
      if (typeof window !== 'undefined' && window.localStorage) {
        window.localStorage.removeItem(PINNED_GAMEOVER_IMAGE_KEY);
        window.localStorage.removeItem(PINNED_GAMEOVER_IMAGE_URL_KEY);
      }
    } catch {}
    this.saveState();
    apiService.resetGameOverImages().then(() => setTimeout(() => this.syncGameOverImagesFromServer(), 500)).catch(() => {});
  }

  // Reset to initial seed
  resetAllData() {
    this.users = INITIAL_USERS;
    this.skins = INITIAL_SKINS;
    this.achievements = INITIAL_ACHIEVEMENTS;
    this.anticheatLogs = INITIAL_ANTI_CHEAT_LOGS;
    this.transactions = INITIAL_TRANSACTIONS;
    this.metrics = INITIAL_DAILY_METRICS;
    this.gameOverImages = [...INITIAL_GAMEOVER_IMAGES];
    this.pinnedGameOverImageId = null;
    this.currentUser = null;
    this.saveState();
  }
}

export const storage = new StorageService();
