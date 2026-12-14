import type { BrasilMapId } from './brasil/maps';

export type TrophyPlayMode = 'moto' | 'caramelo';
export type TrophyDifficulty = 'easy' | 'medium' | 'hard' | 'extreme' | 'infinite';
export type TrophyMapId = 'favela' | 'praia' | 'inferno' | BrasilMapId;

export type TrophyId =
  | 'hardcore_best_player'
  | 'hardcore_immortal'
  | 'moto_easy_winner'
  | 'moto_medium_winner'
  | 'moto_first_delivery'
  | 'moto_combo_master'
  | 'moto_hard_winner'
  | 'moto_beach_flawless'
  | 'moto_no_life_lost'
  | 'moto_hard_flawless'
  | 'caramelo_easy_runner'
  | 'caramelo_first_catch'
  | 'caramelo_beach_sprinter'
  | 'caramelo_bone_collector'
  | 'caramelo_pack_hunter'
  | 'caramelo_precision_bite'
  | 'caramelo_medium_no_hit'
  | 'caramelo_no_life_lost'
  | 'caramelo_marathon_chaser'
  | 'caramelo_hard_inferno';

export type TrophyCategory = 'hardcore' | 'moto' | 'caramelo';
export type TrophyTier = 'champion' | 'gold' | 'silver' | 'bronze';
export type TrophyMaterialTier =
  | 'cardboard'
  | 'wood'
  | 'bronze'
  | 'silver'
  | 'gold'
  | 'emerald'
  | 'ruby'
  | 'diamond';

export interface TrophyMaterialMeta {
  id: TrophyMaterialTier;
  label: string;
  order: number;
  accentColor: string;
  glowColor: string;
  badgeBg: string;
  badgeBorder: string;
  badgeText: string;
}

export const TROPHY_MATERIAL_META: Record<TrophyMaterialTier, TrophyMaterialMeta> = {
  cardboard: {
    id: 'cardboard',
    label: 'Papelão',
    order: 1,
    accentColor: '#c89b6e',
    glowColor: 'rgba(180, 130, 82, 0.36)',
    badgeBg: 'rgba(120, 74, 34, 0.45)',
    badgeBorder: '#c89b6e',
    badgeText: '#fde6c4',
  },
  wood: {
    id: 'wood',
    label: 'Madeira',
    order: 2,
    accentColor: '#b45309',
    glowColor: 'rgba(180, 83, 9, 0.38)',
    badgeBg: 'rgba(110, 48, 12, 0.5)',
    badgeBorder: '#d97706',
    badgeText: '#fef3c7',
  },
  bronze: {
    id: 'bronze',
    label: 'Bronze',
    order: 3,
    accentColor: '#ea8c44',
    glowColor: 'rgba(234, 140, 68, 0.42)',
    badgeBg: 'rgba(124, 45, 18, 0.5)',
    badgeBorder: '#f97316',
    badgeText: '#ffedd5',
  },
  silver: {
    id: 'silver',
    label: 'Prata',
    order: 4,
    accentColor: '#cbd5e1',
    glowColor: 'rgba(148, 163, 184, 0.44)',
    badgeBg: 'rgba(51, 65, 85, 0.58)',
    badgeBorder: '#cbd5e1',
    badgeText: '#f8fafc',
  },
  gold: {
    id: 'gold',
    label: 'Ouro',
    order: 5,
    accentColor: '#facc15',
    glowColor: 'rgba(250, 204, 21, 0.48)',
    badgeBg: 'rgba(133, 77, 14, 0.55)',
    badgeBorder: '#facc15',
    badgeText: '#fef9c3',
  },
  emerald: {
    id: 'emerald',
    label: 'Esmeralda',
    order: 6,
    accentColor: '#34d399',
    glowColor: 'rgba(16, 185, 129, 0.5)',
    badgeBg: 'rgba(6, 78, 59, 0.6)',
    badgeBorder: '#34d399',
    badgeText: '#d1fae5',
  },
  ruby: {
    id: 'ruby',
    label: 'Rubi',
    order: 7,
    accentColor: '#fb7185',
    glowColor: 'rgba(244, 63, 94, 0.54)',
    badgeBg: 'rgba(136, 19, 55, 0.62)',
    badgeBorder: '#fb7185',
    badgeText: '#ffe4e6',
  },
  diamond: {
    id: 'diamond',
    label: 'Diamante',
    order: 8,
    accentColor: '#67e8f9',
    glowColor: 'rgba(34, 211, 238, 0.58)',
    badgeBg: 'rgba(8, 51, 68, 0.68)',
    badgeBorder: '#67e8f9',
    badgeText: '#cffafe',
  },
};

export interface TrophyDefinition {
  id: TrophyId;
  title: string;
  requirement: string;
  category: TrophyCategory;
  tier: TrophyTier;
  material: TrophyMaterialTier;
  difficultyLabel: string;
  detailLevel: 1 | 2 | 3 | 4 | 5;
  accentColor: string;
  glowColor: string;
  isHardcoreChampion?: boolean;
  carameloThemed?: boolean;
}

export interface TrophyMatchSummary {
  playMode: TrophyPlayMode;
  difficulty: TrophyDifficulty;
  mapId: TrophyMapId;
  isVictory: boolean;
  isHardcoreFinaleVictory?: boolean;
  hpLeft: number;
  maxHp: number;
  soulsSaved: number;
  pizzasDelivered: number;
  vehicleHitsTaken?: number;
  dogBitesTaken?: number;
  revivesUsedInRun?: number;
  motoboysDefeated?: number;
  distance?: number;
  bonesCollected?: number;
  maxCombo?: number;
  perfectBitesCount?: number;
}

export interface UnlockedTrophiesStore {
  unlockedIds: TrophyId[];
  unlockedAt: Partial<Record<TrophyId, number>>;
}

export const TROPHIES_STORAGE_KEY = 'caramelo_trophies_unlocked_v1';

export const TROPHIES_CATALOG: TrophyDefinition[] = [
  // === HARDCORE ===
  {
    id: 'hardcore_best_player',
    title: 'Melhor do Hardcore',
    requirement: 'Complete o Modo Hardcore e salve todas as 80 almas.',
    category: 'hardcore',
    tier: 'champion',
    material: 'gold',
    difficultyLabel: 'Hardcore',
    detailLevel: 5,
    accentColor: '#facc15',
    glowColor: 'rgba(250, 204, 21, 0.55)',
    isHardcoreChampion: true,
  },
  {
    id: 'hardcore_immortal',
    title: 'Intocável no Inferno',
    requirement: 'Vença o Modo Hardcore sem perder nenhuma vida.',
    category: 'hardcore',
    tier: 'champion',
    material: 'diamond',
    difficultyLabel: 'Hardcore',
    detailLevel: 5,
    accentColor: '#67e8f9',
    glowColor: 'rgba(34, 211, 238, 0.58)',
  },

  // === MOTOBOY (FÁCIL -> DIFÍCIL / DIAMANTE) ===
  {
    id: 'moto_easy_winner',
    title: 'Piloto Recruta',
    requirement: 'Vença uma entrega de Moto no modo Fácil.',
    category: 'moto',
    tier: 'bronze',
    material: 'cardboard',
    difficultyLabel: 'Fácil',
    detailLevel: 1,
    accentColor: '#c89b6e',
    glowColor: 'rgba(180, 130, 82, 0.42)',
  },
  {
    id: 'moto_medium_winner',
    title: 'Entregador da Vila',
    requirement: 'Vença uma corrida de Moto no modo Médio.',
    category: 'moto',
    tier: 'bronze',
    material: 'wood',
    difficultyLabel: 'Médio',
    detailLevel: 2,
    accentColor: '#d97706',
    glowColor: 'rgba(180, 83, 9, 0.42)',
  },
  {
    id: 'moto_first_delivery',
    title: 'Entrega Relâmpago',
    requirement: 'Entregue todas as pizzas e vença no Modo Moto.',
    category: 'moto',
    tier: 'silver',
    material: 'bronze',
    difficultyLabel: 'Normal',
    detailLevel: 2,
    accentColor: '#ea8c44',
    glowColor: 'rgba(234, 140, 68, 0.45)',
  },
  {
    id: 'moto_combo_master',
    title: 'Frenesi no Guidão',
    requirement: 'Atinja combo x5+ e vença no Modo Moto (Médio ou maior).',
    category: 'moto',
    tier: 'silver',
    material: 'silver',
    difficultyLabel: 'Médio',
    detailLevel: 3,
    accentColor: '#cbd5e1',
    glowColor: 'rgba(148, 163, 184, 0.45)',
  },
  {
    id: 'moto_hard_winner',
    title: 'Mestre do Difícil',
    requirement: 'Complete uma entrega de Moto no modo Difícil.',
    category: 'moto',
    tier: 'gold',
    material: 'gold',
    difficultyLabel: 'Difícil',
    detailLevel: 4,
    accentColor: '#fbbf24',
    glowColor: 'rgba(251, 191, 36, 0.48)',
  },
  {
    id: 'moto_beach_flawless',
    title: 'Rei da Praia',
    requirement: 'Vença na Praia de Moto sem perder nenhuma vida.',
    category: 'moto',
    tier: 'gold',
    material: 'emerald',
    difficultyLabel: 'Praia',
    detailLevel: 4,
    accentColor: '#34d399',
    glowColor: 'rgba(16, 185, 129, 0.48)',
  },
  {
    id: 'moto_no_life_lost',
    title: 'Piloto Perfeito',
    requirement: 'Vença uma corrida de Moto sem perder vida.',
    category: 'moto',
    tier: 'gold',
    material: 'ruby',
    difficultyLabel: 'Normal',
    detailLevel: 4,
    accentColor: '#fb7185',
    glowColor: 'rgba(244, 63, 94, 0.5)',
  },
  {
    id: 'moto_hard_flawless',
    title: 'Lenda do Asfalto',
    requirement: 'Vença de Moto no Difícil ou Extremo sem perder vida.',
    category: 'moto',
    tier: 'champion',
    material: 'diamond',
    difficultyLabel: 'Difícil',
    detailLevel: 5,
    accentColor: '#67e8f9',
    glowColor: 'rgba(34, 211, 238, 0.56)',
  },

  // === CARAMELO (10 TROFÉUS ÚNICOS COM OSSO 3D NO TOPO) ===
  {
    id: 'caramelo_easy_runner',
    title: 'Filhote da Caixa',
    requirement: 'Capture o Motoboy no modo Fácil com o Caramelo.',
    category: 'caramelo',
    tier: 'bronze',
    material: 'cardboard',
    difficultyLabel: 'Fácil',
    detailLevel: 1,
    accentColor: '#c89b6e',
    glowColor: 'rgba(180, 130, 82, 0.4)',
    carameloThemed: true,
  },
  {
    id: 'caramelo_first_catch',
    title: 'Caçador da Vila',
    requirement: 'Capture o Motoboy vencendo no Modo Caramelo.',
    category: 'caramelo',
    tier: 'bronze',
    material: 'wood',
    difficultyLabel: 'Normal',
    detailLevel: 2,
    accentColor: '#d97706',
    glowColor: 'rgba(180, 83, 9, 0.42)',
    carameloThemed: true,
  },
  {
    id: 'caramelo_beach_sprinter',
    title: 'Guardião da Areia',
    requirement: 'Vença uma perseguição com o Caramelo no mapa Praia.',
    category: 'caramelo',
    tier: 'bronze',
    material: 'bronze',
    difficultyLabel: 'Praia',
    detailLevel: 2,
    accentColor: '#ea8c44',
    glowColor: 'rgba(234, 140, 68, 0.45)',
    carameloThemed: true,
  },
  {
    id: 'caramelo_bone_collector',
    title: 'Faro de Osso',
    requirement: 'Colete 15+ ossos em uma partida no Modo Caramelo.',
    category: 'caramelo',
    tier: 'silver',
    material: 'silver',
    difficultyLabel: 'Normal',
    detailLevel: 3,
    accentColor: '#cbd5e1',
    glowColor: 'rgba(148, 163, 184, 0.45)',
    carameloThemed: true,
  },
  {
    id: 'caramelo_pack_hunter',
    title: 'Terror da Entrega',
    requirement: 'Derrube 3 motoboys em uma partida no Modo Caramelo.',
    category: 'caramelo',
    tier: 'gold',
    material: 'gold',
    difficultyLabel: 'Extremo',
    detailLevel: 3,
    accentColor: '#facc15',
    glowColor: 'rgba(250, 204, 21, 0.48)',
    carameloThemed: true,
  },
  {
    id: 'caramelo_precision_bite',
    title: 'Mordida Cirúrgica',
    requirement: 'Acerte 2+ Mordidas Perfeitas e vença com o Caramelo.',
    category: 'caramelo',
    tier: 'gold',
    material: 'gold',
    difficultyLabel: 'Médio',
    detailLevel: 4,
    accentColor: '#f59e0b',
    glowColor: 'rgba(245, 158, 11, 0.5)',
    carameloThemed: true,
  },
  {
    id: 'caramelo_medium_no_hit',
    title: 'Sombra Esmeralda',
    requirement: 'Vença no Médio+ com o Caramelo sem bater em veículos.',
    category: 'caramelo',
    tier: 'gold',
    material: 'emerald',
    difficultyLabel: 'Médio',
    detailLevel: 4,
    accentColor: '#34d399',
    glowColor: 'rgba(16, 185, 129, 0.5)',
    carameloThemed: true,
  },
  {
    id: 'caramelo_no_life_lost',
    title: 'Caramelo Invicto',
    requirement: 'Vença no Modo Caramelo sem perder nenhuma vida.',
    category: 'caramelo',
    tier: 'champion',
    material: 'ruby',
    difficultyLabel: 'Normal',
    detailLevel: 5,
    accentColor: '#fb7185',
    glowColor: 'rgba(244, 63, 94, 0.52)',
    carameloThemed: true,
  },
  {
    id: 'caramelo_marathon_chaser',
    title: 'Fúria Incansável',
    requirement: 'Corra 1.200m+ no Modo Infinito ou Extremo com o Caramelo.',
    category: 'caramelo',
    tier: 'champion',
    material: 'ruby',
    difficultyLabel: 'Extremo',
    detailLevel: 5,
    accentColor: '#f43f5e',
    glowColor: 'rgba(244, 63, 94, 0.54)',
    carameloThemed: true,
  },
  {
    id: 'caramelo_hard_inferno',
    title: 'Alfa do Caramelo',
    requirement: 'Vença no Difícil, Extremo ou Hardcore com o Caramelo.',
    category: 'caramelo',
    tier: 'champion',
    material: 'diamond',
    difficultyLabel: 'Difícil',
    detailLevel: 5,
    accentColor: '#67e8f9',
    glowColor: 'rgba(34, 211, 238, 0.6)',
    carameloThemed: true,
  },
];

const VALID_TROPHY_ID_SET = new Set<TrophyId>(TROPHIES_CATALOG.map((t) => t.id));

export function createEmptyTrophiesStore(): UnlockedTrophiesStore {
  return { unlockedIds: [], unlockedAt: {} };
}

export function loadUnlockedTrophies(): UnlockedTrophiesStore {
  try {
    if (typeof localStorage === 'undefined') return createEmptyTrophiesStore();
    const raw = localStorage.getItem(TROPHIES_STORAGE_KEY);
    if (!raw) return createEmptyTrophiesStore();
    const parsed = JSON.parse(raw) as Partial<UnlockedTrophiesStore>;
    const rawIds = Array.isArray(parsed?.unlockedIds) ? parsed.unlockedIds : [];
    const uniqueIds: TrophyId[] = [];
    for (const id of rawIds) {
      if (typeof id === 'string' && VALID_TROPHY_ID_SET.has(id as TrophyId) && !uniqueIds.includes(id as TrophyId)) {
        uniqueIds.push(id as TrophyId);
      }
    }
    const unlockedAt: Partial<Record<TrophyId, number>> = {};
    if (parsed?.unlockedAt && typeof parsed.unlockedAt === 'object') {
      for (const id of uniqueIds) {
        const ts = (parsed.unlockedAt as Record<string, unknown>)[id];
        if (typeof ts === 'number' && Number.isFinite(ts)) {
          unlockedAt[id] = ts;
        }
      }
    }
    return { unlockedIds: uniqueIds, unlockedAt };
  } catch {
    return createEmptyTrophiesStore();
  }
}

export function saveUnlockedTrophies(store: UnlockedTrophiesStore): void {
  try {
    if (typeof localStorage === 'undefined') return;
    localStorage.setItem(TROPHIES_STORAGE_KEY, JSON.stringify(store));
  } catch {
    // noop
  }
}

export function isPerfectNoLifeLost(match: TrophyMatchSummary): boolean {
  if (!match.isVictory) return false;
  const noHits = (match.vehicleHitsTaken ?? 0) === 0;
  const noBites = (match.dogBitesTaken ?? 0) === 0;
  const noRevives = (match.revivesUsedInRun ?? 0) === 0;
  const fullHp = match.maxHp > 0 && match.hpLeft >= match.maxHp;
  return noHits && noBites && noRevives && fullHp;
}

/**
 * Avalia quais troféus devem ser desbloqueados ao término de uma corrida
 * e devolve a nova coleção persistível + lista de novos troféus ganhos nesta partida.
 */
export function evaluateMatchTrophies(
  current: UnlockedTrophiesStore,
  match: TrophyMatchSummary,
  nowMs: number = Date.now(),
): { nextStore: UnlockedTrophiesStore; newlyUnlocked: TrophyDefinition[] } {
  const already = new Set<TrophyId>(current.unlockedIds);
  const candidateIds: TrophyId[] = [];

  const noLifeLost = isPerfectNoLifeLost(match);
  const isHardOrAbove = match.difficulty === 'hard' || match.difficulty === 'extreme';
  const isMediumOrAbove = match.difficulty === 'medium' || isHardOrAbove;

  if (match.isHardcoreFinaleVictory && match.soulsSaved >= 80) {
    candidateIds.push('hardcore_best_player');
  }
  if (match.isHardcoreFinaleVictory && noLifeLost) {
    candidateIds.push('hardcore_immortal');
  }

  if (match.playMode === 'moto') {
    if (match.isVictory && match.difficulty === 'easy') {
      candidateIds.push('moto_easy_winner');
    }
    if (match.isVictory && match.difficulty === 'medium') {
      candidateIds.push('moto_medium_winner');
    }
    if (match.isVictory && (match.pizzasDelivered >= 1 || match.soulsSaved >= 80)) {
      candidateIds.push('moto_first_delivery');
    }
    if (match.isVictory && isMediumOrAbove && (match.maxCombo ?? 0) >= 5) {
      candidateIds.push('moto_combo_master');
    }
    if (match.isVictory && isHardOrAbove) {
      candidateIds.push('moto_hard_winner');
    }
    if (noLifeLost && match.mapId === 'praia') {
      candidateIds.push('moto_beach_flawless');
    }
    if (noLifeLost) {
      candidateIds.push('moto_no_life_lost');
    }
    if (noLifeLost && isHardOrAbove) {
      candidateIds.push('moto_hard_flawless');
    }
  }

  if (match.playMode === 'caramelo') {
    if (match.isVictory && match.difficulty === 'easy') {
      candidateIds.push('caramelo_easy_runner');
    }
    if (match.isVictory) {
      candidateIds.push('caramelo_first_catch');
    }
    if (match.isVictory && match.mapId === 'praia') {
      candidateIds.push('caramelo_beach_sprinter');
    }
    if ((match.bonesCollected ?? 0) >= 15) {
      candidateIds.push('caramelo_bone_collector');
    }
    if ((match.motoboysDefeated ?? 0) >= 3) {
      candidateIds.push('caramelo_pack_hunter');
    }
    if (match.isVictory && (match.perfectBitesCount ?? 0) >= 2) {
      candidateIds.push('caramelo_precision_bite');
    }
    if (match.isVictory && isMediumOrAbove && (match.vehicleHitsTaken ?? 0) === 0) {
      candidateIds.push('caramelo_medium_no_hit');
    }
    if (noLifeLost) {
      candidateIds.push('caramelo_no_life_lost');
    }
    if ((match.difficulty === 'infinite' || match.difficulty === 'extreme') && (match.distance ?? 0) >= 1200) {
      candidateIds.push('caramelo_marathon_chaser');
    }
    if (match.isVictory && (isHardOrAbove || match.mapId === 'inferno')) {
      candidateIds.push('caramelo_hard_inferno');
    }
  }

  const newlyUnlocked: TrophyDefinition[] = [];
  const nextIds = [...current.unlockedIds];
  const nextAt: Partial<Record<TrophyId, number>> = { ...current.unlockedAt };

  for (const id of candidateIds) {
    if (already.has(id)) continue;
    const def = TROPHIES_CATALOG.find((t) => t.id === id);
    if (!def) continue;
    already.add(id);
    nextIds.push(id);
    nextAt[id] = nowMs;
    newlyUnlocked.push(def);
  }

  return {
    nextStore: {
      unlockedIds: nextIds,
      unlockedAt: nextAt,
    },
    newlyUnlocked,
  };
}

export function getTrophyById(id: TrophyId): TrophyDefinition | undefined {
  return TROPHIES_CATALOG.find((t) => t.id === id);
}

export function hasHardcoreChampionTrophy(store: UnlockedTrophiesStore): boolean {
  return store.unlockedIds.includes('hardcore_best_player');
}
