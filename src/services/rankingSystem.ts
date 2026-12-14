import { getDefaultProfilePhotoForSeed } from '../data/initialData';

export type RankTierId =
  | 'iniciante'
  | 'ferro'
  | 'bronze_1'
  | 'bronze_2'
  | 'prata_1'
  | 'prata_2'
  | 'ouro_1'
  | 'ouro_2'
  | 'esmeralda_1'
  | 'esmeralda_2'
  | 'platina_1'
  | 'platina_2'
  | 'rubi_1'
  | 'rubi_2'
  | 'diamante_1'
  | 'diamante_2'
  | 'mestre'
  | 'grao_mestre'
  | 'desafiante'
  | 'lendario';

export type CompetitiveMissionFrequency = 'daily' | 'weekly' | 'season';
export type CompetitiveMissionMode = 'moto' | 'caramelo';
export type ChallengeStageId = 'intro' | 'intermediate' | 'advanced' | 'extreme';

export interface ChallengeStageInfo {
  id: ChallengeStageId;
  label: 'Inicial' | 'Intermediário' | 'Avançado' | 'Extremo';
  order: 1 | 2 | 3 | 4;
}

export function getChallengeStageForRank(rankIndex: number): ChallengeStageInfo {
  const safe = Math.max(0, rankIndex);
  if (safe <= 3) return { id: 'intro', label: 'Inicial', order: 1 };
  if (safe <= 9) return { id: 'intermediate', label: 'Intermediário', order: 2 };
  if (safe <= 14) return { id: 'advanced', label: 'Avançado', order: 3 };
  return { id: 'extreme', label: 'Extremo', order: 4 };
}

export type CompetitiveMissionMetric =
  | 'pizza_deliveries'
  | 'pizza_streak'
  | 'fast_delivery'
  | 'dog_dodges'
  | 'moto_distance'
  | 'moto_clean_run'
  | 'cash_collected'
  | 'cash_combo'
  | 'bones_collected'
  | 'bone_combo'
  | 'pursuit_distance'
  | 'successful_bites'
  | 'caramelo_clean_chase'
  | 'motoboys_captured';

export interface RankTierDefinition {
  id: RankTierId;
  index: number;
  name: string;
  subtitle: string;
  minTrophies: number;
  maxTrophies: number | null;
  primaryColor: string;
  secondaryColor: string;
  borderColor: string;
  glowColor: string;
  rewardCashOnPromotion: number;
  spriteCol: number;
  spriteRow: number;
}

export const RANK_TIERS: RankTierDefinition[] = [
  {
    id: 'iniciante',
    index: 0,
    name: 'Recruta da Vila',
    subtitle: 'Aço Azulado • Sentinela Inicial',
    minTrophies: 0,
    maxTrophies: 99,
    primaryColor: '#60A5FA',
    secondaryColor: '#334155',
    borderColor: '#93C5FD',
    glowColor: 'rgba(96, 165, 250, 0.45)',
    rewardCashOnPromotion: 0,
    spriteCol: 0,
    spriteRow: 0,
  },
  {
    id: 'ferro',
    index: 1,
    name: 'Patrulheiro Ferro',
    subtitle: 'Ferro Escovado • Pata Blindada',
    minTrophies: 100,
    maxTrophies: 219,
    primaryColor: '#94A3B8',
    secondaryColor: '#475569',
    borderColor: '#CBD5E1',
    glowColor: 'rgba(148, 163, 184, 0.50)',
    rewardCashOnPromotion: 300,
    spriteCol: 1,
    spriteRow: 0,
  },
  {
    id: 'bronze_1',
    index: 2,
    name: 'Bronze I',
    subtitle: 'Bronze Forjado • Guardião da Rua',
    minTrophies: 220,
    maxTrophies: 359,
    primaryColor: '#D97706',
    secondaryColor: '#78350F',
    borderColor: '#F59E0B',
    glowColor: 'rgba(217, 119, 6, 0.52)',
    rewardCashOnPromotion: 500,
    spriteCol: 2,
    spriteRow: 0,
  },
  {
    id: 'bronze_2',
    index: 3,
    name: 'Bronze II',
    subtitle: 'Bronze Imperial • Asas Duplas',
    minTrophies: 360,
    maxTrophies: 519,
    primaryColor: '#EA580C',
    secondaryColor: '#9A3412',
    borderColor: '#FDBA74',
    glowColor: 'rgba(234, 88, 12, 0.56)',
    rewardCashOnPromotion: 800,
    spriteCol: 3,
    spriteRow: 0,
  },
  {
    id: 'prata_1',
    index: 4,
    name: 'Prata I',
    subtitle: 'Prata Refinada • Lâmina Ágil',
    minTrophies: 520,
    maxTrophies: 719,
    primaryColor: '#E2E8F0',
    secondaryColor: '#64748B',
    borderColor: '#F8FAFC',
    glowColor: 'rgba(226, 232, 240, 0.58)',
    rewardCashOnPromotion: 1100,
    spriteCol: 0,
    spriteRow: 1,
  },
  {
    id: 'prata_2',
    index: 5,
    name: 'Prata II',
    subtitle: 'Prata Cristalina • Safira Azul',
    minTrophies: 720,
    maxTrophies: 949,
    primaryColor: '#38BDF8',
    secondaryColor: '#0369A1',
    borderColor: '#BAE6FD',
    glowColor: 'rgba(56, 189, 248, 0.62)',
    rewardCashOnPromotion: 1500,
    spriteCol: 1,
    spriteRow: 1,
  },
  {
    id: 'ouro_1',
    index: 6,
    name: 'Ouro I',
    subtitle: 'Ouro Imperial • Coroa Clássica',
    minTrophies: 950,
    maxTrophies: 1219,
    primaryColor: '#FACC15',
    secondaryColor: '#B45309',
    borderColor: '#FEF08A',
    glowColor: 'rgba(250, 204, 21, 0.64)',
    rewardCashOnPromotion: 2000,
    spriteCol: 2,
    spriteRow: 1,
  },
  {
    id: 'ouro_2',
    index: 7,
    name: 'Ouro II',
    subtitle: 'Ouro Real • Gemas Esmeralda',
    minTrophies: 1220,
    maxTrophies: 1519,
    primaryColor: '#FDE047',
    secondaryColor: '#15803D',
    borderColor: '#86EFAC',
    glowColor: 'rgba(253, 224, 71, 0.68)',
    rewardCashOnPromotion: 2600,
    spriteCol: 3,
    spriteRow: 1,
  },
  {
    id: 'esmeralda_1',
    index: 8,
    name: 'Esmeralda I',
    subtitle: 'Jade Cortante • Louros Dourados',
    minTrophies: 1520,
    maxTrophies: 1879,
    primaryColor: '#10B981',
    secondaryColor: '#065F46',
    borderColor: '#6EE7B7',
    glowColor: 'rgba(16, 185, 129, 0.68)',
    rewardCashOnPromotion: 3300,
    spriteCol: 0,
    spriteRow: 2,
  },
  {
    id: 'esmeralda_2',
    index: 9,
    name: 'Esmeralda II',
    subtitle: 'Esmeralda Pura • Guardião Solar',
    minTrophies: 1880,
    maxTrophies: 2299,
    primaryColor: '#34D399',
    secondaryColor: '#047857',
    borderColor: '#A7F3D0',
    glowColor: 'rgba(52, 211, 153, 0.72)',
    rewardCashOnPromotion: 4100,
    spriteCol: 1,
    spriteRow: 2,
  },
  {
    id: 'platina_1',
    index: 10,
    name: 'Platina I',
    subtitle: 'Ametista Real • Cristal Roxo',
    minTrophies: 2300,
    maxTrophies: 2779,
    primaryColor: '#A855F7',
    secondaryColor: '#581C87',
    borderColor: '#E9D5FF',
    glowColor: 'rgba(168, 85, 247, 0.74)',
    rewardCashOnPromotion: 5000,
    spriteCol: 2,
    spriteRow: 2,
  },
  {
    id: 'platina_2',
    index: 11,
    name: 'Platina II',
    subtitle: 'Platina Cósmica • Safira Estelar',
    minTrophies: 2780,
    maxTrophies: 3319,
    primaryColor: '#C084FC',
    secondaryColor: '#4C1D95',
    borderColor: '#F3E8FF',
    glowColor: 'rgba(192, 132, 252, 0.76)',
    rewardCashOnPromotion: 6200,
    spriteCol: 3,
    spriteRow: 2,
  },
  {
    id: 'rubi_1',
    index: 12,
    name: 'Rubi I',
    subtitle: 'Carmesim da Viela • Chamas Rubi',
    minTrophies: 3320,
    maxTrophies: 3939,
    primaryColor: '#EF4444',
    secondaryColor: '#7F1D1D',
    borderColor: '#FCA5A5',
    glowColor: 'rgba(239, 68, 68, 0.78)',
    rewardCashOnPromotion: 7500,
    spriteCol: 0,
    spriteRow: 3,
  },
  {
    id: 'rubi_2',
    index: 13,
    name: 'Rubi II',
    subtitle: 'Rubi Obsidiana • Fúria Infernal',
    minTrophies: 3940,
    maxTrophies: 4639,
    primaryColor: '#F43F5E',
    secondaryColor: '#450A0A',
    borderColor: '#FDA4AF',
    glowColor: 'rgba(244, 63, 94, 0.80)',
    rewardCashOnPromotion: 9000,
    spriteCol: 1,
    spriteRow: 3,
  },
  {
    id: 'diamante_1',
    index: 14,
    name: 'Diamante I',
    subtitle: 'Diamante Gelo • Prisma Polar',
    minTrophies: 4640,
    maxTrophies: 5419,
    primaryColor: '#22D3EE',
    secondaryColor: '#0E7490',
    borderColor: '#A5F3FC',
    glowColor: 'rgba(34, 211, 238, 0.82)',
    rewardCashOnPromotion: 11000,
    spriteCol: 2,
    spriteRow: 3,
  },
  {
    id: 'diamante_2',
    index: 15,
    name: 'Diamante II',
    subtitle: 'Diamante Celeste • Halo Glacial',
    minTrophies: 5420,
    maxTrophies: 6299,
    primaryColor: '#67E8F9',
    secondaryColor: '#155E75',
    borderColor: '#ECFEFF',
    glowColor: 'rgba(103, 232, 249, 0.84)',
    rewardCashOnPromotion: 13500,
    spriteCol: 3,
    spriteRow: 3,
  },
  {
    id: 'mestre',
    index: 16,
    name: 'Mestre Celestial',
    subtitle: 'Ouro Branco • Auréola Dourada',
    minTrophies: 6300,
    maxTrophies: 7299,
    primaryColor: '#FEF08A',
    secondaryColor: '#0284C7',
    borderColor: '#FFFBEB',
    glowColor: 'rgba(254, 240, 138, 0.86)',
    rewardCashOnPromotion: 16500,
    spriteCol: 0,
    spriteRow: 4,
  },
  {
    id: 'grao_mestre',
    index: 17,
    name: 'Grão-Mestre Solar',
    subtitle: 'Fênix Imperial • Chamas Solares',
    minTrophies: 7300,
    maxTrophies: 8499,
    primaryColor: '#FB923C',
    secondaryColor: '#9A3412',
    borderColor: '#FDE047',
    glowColor: 'rgba(251, 146, 60, 0.88)',
    rewardCashOnPromotion: 20000,
    spriteCol: 1,
    spriteRow: 4,
  },
  {
    id: 'desafiante',
    index: 18,
    name: 'Desafiante Supremo',
    subtitle: 'Titã Neon • Espadas Relâmpago',
    minTrophies: 8500,
    maxTrophies: 9999,
    primaryColor: '#E879F9',
    secondaryColor: '#4338CA',
    borderColor: '#38BDF8',
    glowColor: 'rgba(232, 121, 249, 0.90)',
    rewardCashOnPromotion: 25000,
    spriteCol: 2,
    spriteRow: 4,
  },
  {
    id: 'lendario',
    index: 19,
    name: 'Lendário Eterno',
    subtitle: 'Prisma Supremo • Deus Caramelo',
    minTrophies: 10000,
    maxTrophies: null,
    primaryColor: '#F472B6',
    secondaryColor: '#0284C7',
    borderColor: '#38BDF8',
    glowColor: 'rgba(244, 114, 182, 0.95)',
    rewardCashOnPromotion: 35000,
    spriteCol: 3,
    spriteRow: 4,
  },
];

export interface CompetitiveMission {
  id: string;
  title: string;
  description: string;
  mode: CompetitiveMissionMode;
  frequency: CompetitiveMissionFrequency;
  metric: CompetitiveMissionMetric;
  progress: number;
  target: number;
  trophiesReward: number;
  cashReward: number;
  claimed: boolean;
  challengeStage?: ChallengeStageId;
  requiredMinHp?: number;
}

export interface LeaderboardCompetitor {
  id: string;
  name: string;
  avatarMotoboyId: string;
  profilePhotoUrl?: string;
  trophies: number;
  competitivePoints: number;
  wins: number;
  rankTier: RankTierDefinition;
  isCurrentPlayer?: boolean;
}

export interface PlayerRankingState {
  trophies: number;
  highestTrophies: number;
  competitivePoints: number;
  totalMatches: number;
  motoWins: number;
  carameloWins: number;
  bestMotoCombo: number;
  bestCarameloCombo: number;
  totalPizzasDelivered: number;
  totalBonesCollected: number;
  missions: CompetitiveMission[];
  lastDailyResetDay: string;
}

export interface MatchCompetitiveReport {
  trophiesDelta: number;
  pointsDelta: number;
  completedMissionIds: string[];
  promotedFrom: RankTierDefinition | null;
  promotedTo: RankTierDefinition | null;
  promotionCashBonus: number;
}

const RANKING_STORAGE_KEY = 'caramelo_ranking_state_v1';

export function getRankTierByTrophies(trophies: number): RankTierDefinition {
  const safe = Math.max(0, Math.floor(trophies));
  for (let i = RANK_TIERS.length - 1; i >= 0; i--) {
    if (safe >= RANK_TIERS[i].minTrophies) {
      return RANK_TIERS[i];
    }
  }
  return RANK_TIERS[0];
}

export function getNextRankTier(currentTier: RankTierDefinition): RankTierDefinition | null {
  const nextIdx = currentTier.index + 1;
  return nextIdx < RANK_TIERS.length ? RANK_TIERS[nextIdx] : null;
}

export function getRankProgressInfo(trophies: number): {
  currentTier: RankTierDefinition;
  nextTier: RankTierDefinition | null;
  progressPercent: number;
  trophiesIntoTier: number;
  trophiesNeededForNext: number;
} {
  const currentTier = getRankTierByTrophies(trophies);
  const nextTier = getNextRankTier(currentTier);
  if (!nextTier) {
    return {
      currentTier,
      nextTier: null,
      progressPercent: 100,
      trophiesIntoTier: trophies - currentTier.minTrophies,
      trophiesNeededForNext: 0,
    };
  }
  const span = Math.max(1, nextTier.minTrophies - currentTier.minTrophies);
  const into = Math.max(0, trophies - currentTier.minTrophies);
  const pct = Math.min(100, Math.max(0, Math.round((into / span) * 100)));
  return {
    currentTier,
    nextTier,
    progressPercent: pct,
    trophiesIntoTier: into,
    trophiesNeededForNext: Math.max(0, nextTier.minTrophies - trophies),
  };
}

function getTodayIsoKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/**
 * Gera missões competitivas com curva inteligente de 4 etapas
 * (Inicial -> Intermediário -> Avançado -> Extremo), objetivos variados,
 * metas justas em qualquer dificuldade e recompensas proporcionais (30 a 100 OssoCoins).
 */
export function buildProgressiveMissionsForRank(rankIndex: number): CompetitiveMission[] {
  const safeIdx = Math.max(0, Math.min(RANK_TIERS.length - 1, rankIndex));
  const stage = getChallengeStageForRank(safeIdx);
  const progressRatio = safeIdx / Math.max(1, RANK_TIERS.length - 1);
  // Curva suave (não linear) para intro acessível e topo desafiador sem exageros aleatórios
  const mult = 0.72 + progressRatio * 1.45 + Math.pow(progressRatio, 1.45) * 1.35;

  const minHpSurvive = stage.id === 'extreme' ? 4 : 3;
  const pizzaTarget = Math.max(3, Math.round(5 * mult));
  const pizzaStreakTarget = Math.max(2, Math.min(16, Math.round(3.4 * mult)));
  const dogDodgeTarget = Math.max(2, Math.round(2.8 * mult));
  const cashComboTarget = Math.min(16, 3 + Math.floor(safeIdx * 0.68));
  const cashCollectTarget = Math.max(400, Math.round((500 * mult) / 50) * 50);
  const motoDistTarget = Math.max(500, Math.round((650 * mult) / 50) * 50);
  const fastDeliveryTarget = Math.max(6, Math.round(10 * mult));

  const bonesTarget = Math.max(8, Math.round(12 * mult));
  const boneComboTarget = Math.min(16, 3 + Math.floor(safeIdx * 0.68));
  const bitesTarget = Math.max(2, Math.round(3.2 * mult));
  const pursuitDistTarget = Math.max(350, Math.round((480 * mult) / 50) * 50);
  const capturesTarget = stage.id === 'intro' ? 1 : stage.id === 'intermediate' ? 2 : stage.id === 'advanced' ? 3 : 4;

  const weeklyComboReward = stage.id === 'intro' ? 50 : stage.id === 'intermediate' ? 60 : stage.id === 'advanced' ? 75 : 85;
  const weeklyEnduranceReward = stage.id === 'intro' ? 60 : stage.id === 'intermediate' ? 75 : stage.id === 'advanced' ? 85 : 95;
  const dailyBasicReward = stage.id === 'advanced' || stage.id === 'extreme' ? 40 : 30;

  return [
    // MODO MOTOBOY — CURVA DE DIFICULDADE EM 4 ETAPAS (Recompensas exclusivamente em OssoCoins!)
    {
      id: `moto_daily_pizzas_${rankIndex}`,
      title: stage.id === 'intro' ? 'Primeiras Entregas' : stage.id === 'extreme' ? 'Rota Turbo Sem Atraso' : 'Expresso da Quebrada',
      description: `Entregue ${pizzaTarget} pizzas quentinhas para os clientes na calçada.`,
      mode: 'moto',
      frequency: 'daily',
      metric: 'pizza_deliveries',
      progress: 0,
      target: pizzaTarget,
      trophiesReward: 0,
      cashReward: dailyBasicReward,
      claimed: false,
      challengeStage: stage.id,
    },
    {
      id: `moto_daily_streak_${rankIndex}`,
      title: stage.id === 'extreme' ? 'Piloto Cirúrgico' : 'Entrega Impecável',
      description:
        stage.id === 'extreme'
          ? `Entregue ${pizzaStreakTarget} pizzas em uma corrida mantendo pelo menos ${minHpSurvive} corações e sem perder o ritmo.`
          : `Realize ${pizzaStreakTarget} entregas de pizza na mesma corrida com pelo menos ${minHpSurvive} corações.`,
      mode: 'moto',
      frequency: 'daily',
      metric: stage.id === 'extreme' ? 'moto_clean_run' : 'pizza_streak',
      progress: 0,
      target: pizzaStreakTarget,
      trophiesReward: 0,
      cashReward: 40,
      claimed: false,
      challengeStage: stage.id,
      requiredMinHp: minHpSurvive,
    },
    {
      id: `moto_daily_dodge_${rankIndex}`,
      title: stage.id === 'advanced' || stage.id === 'extreme' ? 'Reflexo na Contramão' : 'Olé no Caramelo',
      description: `Desvie de ${dogDodgeTarget} botes da faixa vermelha do Caramelo sem sofrer mordida.`,
      mode: 'moto',
      frequency: 'daily',
      metric: 'dog_dodges',
      progress: 0,
      target: dogDodgeTarget,
      trophiesReward: 0,
      cashReward: 40,
      claimed: false,
      challengeStage: stage.id,
    },
    {
      id: `moto_weekly_combo_${rankIndex}`,
      title: 'Combo Magnético de Notas',
      description: `Alcance um multiplicador de combo de dinheiro de ${cashComboTarget}x coletando notas em sequência.`,
      mode: 'moto',
      frequency: 'weekly',
      metric: 'cash_combo',
      progress: 0,
      target: cashComboTarget,
      trophiesReward: 0,
      cashReward: weeklyComboReward,
      claimed: false,
      challengeStage: stage.id,
    },
    {
      id: `moto_weekly_cash_${rankIndex}`,
      title: stage.id === 'intermediate' || stage.id === 'advanced' ? 'Maratona da Rua' : 'Caixa Forte do Grau',
      description:
        stage.id === 'intermediate' || stage.id === 'advanced'
          ? `Percorra ${motoDistTarget.toLocaleString('pt-BR')}m de Moto desviando do trânsito sem perder o controle.`
          : `Acumule R$ ${cashCollectTarget.toLocaleString('pt-BR')} em notas coletadas nas ruas.`,
      mode: 'moto',
      frequency: 'weekly',
      metric: stage.id === 'intermediate' || stage.id === 'advanced' ? 'moto_distance' : 'cash_collected',
      progress: 0,
      target: stage.id === 'intermediate' || stage.id === 'advanced' ? motoDistTarget : cashCollectTarget,
      trophiesReward: 0,
      cashReward: weeklyEnduranceReward,
      claimed: false,
      challengeStage: stage.id,
    },
    {
      id: `moto_season_fast_${rankIndex}`,
      title: stage.id === 'extreme' ? 'Mestre Supremo do Grau' : 'Lenda das Entregas no Prazo',
      description: `Conclua ${fastDeliveryTarget} entregas de pizza com domínio total da pilotagem.`,
      mode: 'moto',
      frequency: 'season',
      metric: 'fast_delivery',
      progress: 0,
      target: fastDeliveryTarget,
      trophiesReward: 0,
      cashReward: 100,
      claimed: false,
      challengeStage: stage.id,
    },

    // MODO CARAMELO — CURVA DE DIFICULDADE EM 4 ETAPAS (Recompensas exclusivamente em OssoCoins!)
    {
      id: `dog_daily_bones_${rankIndex}`,
      title: stage.id === 'intro' ? 'Faro de Filhote' : 'Banquete de Ossos',
      description: `Colete ${bonesTarget} ossos brancos durante a perseguição ao motoboy.`,
      mode: 'caramelo',
      frequency: 'daily',
      metric: 'bones_collected',
      progress: 0,
      target: bonesTarget,
      trophiesReward: 0,
      cashReward: dailyBasicReward,
      claimed: false,
      challengeStage: stage.id,
    },
    {
      id: `dog_daily_bites_${rankIndex}`,
      title: stage.id === 'extreme' ? 'Ataque Perfeito em Série' : 'Mordida Certeira',
      description:
        stage.id === 'extreme'
          ? `Acerte ${bitesTarget} mordidas precisas mantendo alta velocidade e precisão.`
          : `Acerte ${bitesTarget} ataques bem-sucedidos no motoboy na barra de precisão.`,
      mode: 'caramelo',
      frequency: 'daily',
      metric: stage.id === 'extreme' ? 'caramelo_clean_chase' : 'successful_bites',
      progress: 0,
      target: bitesTarget,
      trophiesReward: 0,
      cashReward: 40,
      claimed: false,
      challengeStage: stage.id,
    },
    {
      id: `dog_weekly_combo_${rankIndex}`,
      title: 'Faro Implacável (Combo)',
      description: `Alcance um combo sequencial de ossos de ${boneComboTarget}x sem deixar o combo quebrar.`,
      mode: 'caramelo',
      frequency: 'weekly',
      metric: 'bone_combo',
      progress: 0,
      target: boneComboTarget,
      trophiesReward: 0,
      cashReward: weeklyComboReward,
      claimed: false,
      challengeStage: stage.id,
    },
    {
      id: `dog_weekly_pursuit_${rankIndex}`,
      title: 'Perseguição Incansável',
      description: `Percorra ${pursuitDistTarget.toLocaleString('pt-BR')}m caçando o motoboy em alta velocidade no Modo Caramelo.`,
      mode: 'caramelo',
      frequency: 'weekly',
      metric: 'pursuit_distance',
      progress: 0,
      target: pursuitDistTarget,
      trophiesReward: 0,
      cashReward: weeklyEnduranceReward,
      claimed: false,
      challengeStage: stage.id,
    },
    {
      id: `dog_season_capture_${rankIndex}`,
      title: stage.id === 'extreme' ? 'Caçador Lendário da Vila' : 'Terror dos Motoboys',
      description: `Capture e derrote ${capturesTarget} motoboy(s) zerando todas as vidas dele na perseguição.`,
      mode: 'caramelo',
      frequency: 'season',
      metric: 'motoboys_captured',
      progress: 0,
      target: capturesTarget,
      trophiesReward: 0,
      cashReward: 100,
      claimed: false,
      challengeStage: stage.id,
    },
  ];
}

export function loadPlayerRankingState(): PlayerRankingState {
  const today = getTodayIsoKey();
  try {
    const raw = localStorage.getItem(RANKING_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<PlayerRankingState>;
      const trophies = Math.max(0, Number(parsed.trophies) || 0);
      const tier = getRankTierByTrophies(trophies);
      let missions = Array.isArray(parsed.missions) ? parsed.missions : [];
      if (missions.length === 0) {
        missions = buildProgressiveMissionsForRank(tier.index);
      } else if (parsed.lastDailyResetDay !== today) {
        // Renova missões diárias já resgatadas na virada do dia
        const freshDaily = buildProgressiveMissionsForRank(tier.index).filter(
          (m) => m.frequency === 'daily',
        );
        missions = [
          ...freshDaily,
          ...missions.filter((m) => m.frequency !== 'daily'),
        ];
      }
      // Garante que todas as missões deem exclusivamente DINHEIRO (zero troféus) e corrige metas antigas inatingíveis sem perder progresso salvo
      missions = missions.map((m) => ({
        ...m,
        trophiesReward: 0,
        challengeStage: m.challengeStage ?? getChallengeStageForRank(tier.index).id,
        requiredMinHp:
          m.metric === 'pizza_streak' && (m.requiredMinHp === undefined || m.requiredMinHp > 4)
            ? 3
            : m.requiredMinHp,
      }));
      return {
        trophies,
        highestTrophies: Math.max(trophies, Number(parsed.highestTrophies) || trophies),
        competitivePoints: Math.max(0, Number(parsed.competitivePoints) || trophies * 12),
        totalMatches: Math.max(0, Number(parsed.totalMatches) || 0),
        motoWins: Math.max(0, Number(parsed.motoWins) || 0),
        carameloWins: Math.max(0, Number(parsed.carameloWins) || 0),
        bestMotoCombo: Math.max(1, Number(parsed.bestMotoCombo) || 1),
        bestCarameloCombo: Math.max(1, Number(parsed.bestCarameloCombo) || 1),
        totalPizzasDelivered: Math.max(0, Number(parsed.totalPizzasDelivered) || 0),
        totalBonesCollected: Math.max(0, Number(parsed.totalBonesCollected) || 0),
        missions: normalizeMissionCashRewards(missions, tier.index),
        lastDailyResetDay: today,
      };
    }
  } catch {
    // Ignore storage read errors
  }

  return {
    trophies: 165, // Começa próximo ao Bronze para o jogador já sentir a progressão competitiva viva!
    highestTrophies: 165,
    competitivePoints: 2150,
    totalMatches: 0,
    motoWins: 0,
    carameloWins: 0,
    bestMotoCombo: 1,
    bestCarameloCombo: 1,
    totalPizzasDelivered: 0,
    totalBonesCollected: 0,
    missions: buildProgressiveMissionsForRank(1),
    lastDailyResetDay: today,
  };
}

export function savePlayerRankingState(state: PlayerRankingState): void {
  try {
    localStorage.setItem(RANKING_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage write errors
  }
}

export function evaluateMatchCompetitiveProgress(
  prevState: PlayerRankingState,
  params: {
    mode: 'moto' | 'caramelo';
    isVictory: boolean;
    score: number;
    distance: number;
    hpLeft: number;
    pizzasDelivered: number;
    dodgeCount: number;
    cashEarnedInRun: number;
    maxPickupCombo: number;
    bonesCollected: number;
    bitesLanded: number;
    motoboysDefeated: number;
    perfectBitesCount?: number;
    vehicleHitsTaken?: number;
  },
): { nextState: PlayerRankingState; report: MatchCompetitiveReport } {
  const prevTier = getRankTierByTrophies(prevState.trophies);

  // Calcula troféus e pontos competitivos ganhos na partida
  let trophiesDelta = 0;
  if (params.mode === 'moto') {
    trophiesDelta =
      (params.isVictory ? 38 : 8) +
      params.pizzasDelivered * 4 +
      params.dodgeCount * 3 +
      Math.floor(params.distance / 180);
  } else {
    trophiesDelta =
      (params.isVictory ? 42 : 9) +
      params.bitesLanded * 5 +
      Math.floor(params.bonesCollected * 1.5) +
      Math.floor(params.distance / 180);
  }
  trophiesDelta = Math.max(4, Math.min(95, trophiesDelta));

  const pointsDelta =
    Math.round(params.score * 0.25) +
    trophiesDelta * 15 +
    (params.isVictory ? 450 : 90);

  const completedMissionIds: string[] = [];
  const updatedMissions = prevState.missions.map((m) => {
    if (m.claimed || m.mode !== params.mode) return m;
    const wasComplete = m.progress >= m.target;
    let nextProg = m.progress;

    switch (m.metric) {
      case 'pizza_deliveries':
        nextProg += params.pizzasDelivered;
        break;
      case 'pizza_streak':
        if (params.hpLeft >= (m.requiredMinHp ?? 3)) {
          nextProg = Math.max(nextProg, params.pizzasDelivered);
        }
        break;
      case 'moto_clean_run':
        // Desafio extremo combinado: exige entregas + preservação de saúde + distância/desvios
        if (
          params.hpLeft >= (m.requiredMinHp ?? 4) &&
          params.distance >= 450
        ) {
          nextProg = Math.max(nextProg, params.pizzasDelivered);
        }
        break;
      case 'moto_distance':
        nextProg += Math.round(params.distance);
        break;
      case 'fast_delivery':
        nextProg += params.pizzasDelivered + (params.isVictory ? 2 : 0);
        break;
      case 'dog_dodges':
        nextProg += params.dodgeCount;
        break;
      case 'cash_collected':
        nextProg += params.cashEarnedInRun;
        break;
      case 'cash_combo':
        nextProg = Math.max(nextProg, params.maxPickupCombo);
        break;
      case 'bones_collected':
        nextProg += params.bonesCollected;
        break;
      case 'bone_combo':
        nextProg = Math.max(nextProg, params.maxPickupCombo);
        break;
      case 'pursuit_distance':
        nextProg += Math.round(params.distance);
        break;
      case 'successful_bites':
        nextProg += params.bitesLanded;
        break;
      case 'caramelo_clean_chase':
        // Desafio extremo combinado: mordidas certeiras aliadas a distância/combo alto
        if (params.distance >= 350 && (params.maxPickupCombo >= 3 || (params.perfectBitesCount ?? 0) >= 1)) {
          nextProg += Math.max(params.bitesLanded, params.perfectBitesCount ?? 0);
        }
        break;
      case 'motoboys_captured':
        nextProg += params.motoboysDefeated + (params.isVictory ? 1 : 0);
        break;
    }

    const clampedProg = Math.min(m.target, nextProg);
    if (!wasComplete && clampedProg >= m.target) {
      completedMissionIds.push(m.id);
    }
    return {
      ...m,
      progress: clampedProg,
    };
  });

  const nextTrophies = prevState.trophies + trophiesDelta;
  const nextTier = getRankTierByTrophies(nextTrophies);
  const promoted = nextTier.index > prevTier.index;
  const promotionCashBonus = promoted ? nextTier.rewardCashOnPromotion : 0;

  // Se subiu de patente e já resgatou várias missões, adiciona missões da nova patente!
  let finalMissions = updatedMissions;
  if (promoted) {
    const newRankMissions = buildProgressiveMissionsForRank(nextTier.index);
    const existingUnclaimed = updatedMissions.filter((m) => !m.claimed);
    const mergedIds = new Set(existingUnclaimed.map((m) => m.id));
    for (const nm of newRankMissions) {
      if (!mergedIds.has(nm.id) && existingUnclaimed.length < 12) {
        existingUnclaimed.push(nm);
      }
    }
    finalMissions = existingUnclaimed;
  }

  const nextState: PlayerRankingState = {
    ...prevState,
    trophies: nextTrophies,
    highestTrophies: Math.max(prevState.highestTrophies, nextTrophies),
    competitivePoints: prevState.competitivePoints + pointsDelta,
    totalMatches: prevState.totalMatches + 1,
    motoWins: prevState.motoWins + (params.mode === 'moto' && params.isVictory ? 1 : 0),
    carameloWins: prevState.carameloWins + (params.mode === 'caramelo' && params.isVictory ? 1 : 0),
    bestMotoCombo:
      params.mode === 'moto'
        ? Math.max(prevState.bestMotoCombo, params.maxPickupCombo)
        : prevState.bestMotoCombo,
    bestCarameloCombo:
      params.mode === 'caramelo'
        ? Math.max(prevState.bestCarameloCombo, params.maxPickupCombo)
        : prevState.bestCarameloCombo,
    totalPizzasDelivered: prevState.totalPizzasDelivered + params.pizzasDelivered,
    totalBonesCollected: prevState.totalBonesCollected + params.bonesCollected,
    missions: finalMissions,
  };

  savePlayerRankingState(nextState);

  return {
    nextState,
    report: {
      trophiesDelta,
      pointsDelta,
      completedMissionIds,
      promotedFrom: promoted ? prevTier : null,
      promotedTo: promoted ? nextTier : null,
      promotionCashBonus,
    },
  };
}

export function claimCompetitiveMission(
  prevState: PlayerRankingState,
  missionId: string,
): {
  nextState: PlayerRankingState;
  trophiesEarned: number;
  cashEarned: number;
  promotedFrom: RankTierDefinition | null;
  promotedTo: RankTierDefinition | null;
} {
  const targetMission = prevState.missions.find((m) => m.id === missionId);
  if (!targetMission || targetMission.claimed || targetMission.progress < targetMission.target) {
    return {
      nextState: prevState,
      trophiesEarned: 0,
      cashEarned: 0,
      promotedFrom: null,
      promotedTo: null,
    };
  }

  // Missões concedem exclusivamente dinheiro, sem troféus para manter troféus apenas em vitórias competitivas!
  const nextTrophies = prevState.trophies;

  let nextMissions = prevState.missions.map((m) =>
    m.id === missionId ? { ...m, claimed: true, trophiesReward: 0 } : m,
  );

  const currentTier = getRankTierByTrophies(nextTrophies);
  // Se todas as missões de um modo foram resgatadas, gera um novo ciclo mais difícil da patente atual!
  const remainingActive = nextMissions.filter((m) => !m.claimed);
  if (remainingActive.length <= 2) {
    nextMissions = buildProgressiveMissionsForRank(currentTier.index);
  }

  const nextState: PlayerRankingState = {
    ...prevState,
    missions: nextMissions,
  };

  savePlayerRankingState(nextState);

  return {
    nextState,
    trophiesEarned: 0,
    cashEarned: targetMission.cashReward,
    promotedFrom: null,
    promotedTo: null,
  };
}

const ELITE_RIVALS_SEED: Array<{
  id: string;
  name: string;
  avatarMotoboyId: string;
  profilePhotoUrl: string;
  trophies: number;
  competitivePoints: number;
  wins: number;
}> = [
  {
    id: 'rival_1',
    name: 'KelvinGrauRJ',
    avatarMotoboyId: 'motoboy_5',
    profilePhotoUrl: '/profile_photos/caricatura_br_cabeludo.jpg',
    trophies: 10850,
    competitivePoints: 148200,
    wins: 312,
  },
  {
    id: 'rival_2',
    name: 'GuilhermeTurbo',
    avatarMotoboyId: 'motoboy_2',
    profilePhotoUrl: '/profile_photos/caricatura_br_gamer.jpg',
    trophies: 8920,
    competitivePoints: 118900,
    wins: 248,
  },
  {
    id: 'rival_3',
    name: 'ValdirDoCorte',
    avatarMotoboyId: 'motoboy_4',
    profilePhotoUrl: '/profile_photos/caricatura_br_barba.jpg',
    trophies: 6850,
    competitivePoints: 89500,
    wins: 184,
  },
  {
    id: 'rival_4',
    name: 'CarameloSupremo',
    avatarMotoboyId: 'motoboy_3',
    profilePhotoUrl: '/profile_photos/avatar_3d_caramelo_super.jpg',
    trophies: 4950,
    competitivePoints: 62800,
    wins: 136,
  },
  {
    id: 'rival_5',
    name: 'BielDaEntrega',
    avatarMotoboyId: 'motoboy_1',
    profilePhotoUrl: '/profile_photos/avatar_3d_motoboy_lenda.jpg',
    trophies: 3480,
    competitivePoints: 43400,
    wins: 91,
  },
  {
    id: 'rival_6',
    name: 'RaioDeCopacabana',
    avatarMotoboyId: 'motoboy_2',
    profilePhotoUrl: '/profile_photos/caricatura_caramelo_rei_br.jpg',
    trophies: 1920,
    competitivePoints: 24900,
    wins: 54,
  },
  {
    id: 'rival_7',
    name: 'TropaDaVila3D',
    avatarMotoboyId: 'motoboy_1',
    profilePhotoUrl: '/profile_photos/bandeira_brasil.jpg',
    trophies: 980,
    competitivePoints: 12200,
    wins: 28,
  },
  {
    id: 'rival_8',
    name: 'FaiscaDoMorro',
    avatarMotoboyId: 'motoboy_3',
    profilePhotoUrl: '/profile_photos/caricatura_caramelo_zoeiro.jpg',
    trophies: 310,
    competitivePoints: 4400,
    wins: 13,
  },
];

export function buildCompetitiveLeaderboard(
  playerState: PlayerRankingState,
  playerName: string,
  playerAvatarId: string,
  playerProfilePhoto?: string,
): LeaderboardCompetitor[] {
  const entries: LeaderboardCompetitor[] = ELITE_RIVALS_SEED.map((r) => ({
    ...r,
    rankTier: getRankTierByTrophies(r.trophies),
    isCurrentPlayer: false,
  }));

  const resolvedPlayerName = playerName || 'Piloto da Quebrada';
  entries.push({
    id: 'current_player',
    name: resolvedPlayerName,
    avatarMotoboyId: playerAvatarId,
    profilePhotoUrl: playerProfilePhoto || getDefaultProfilePhotoForSeed(resolvedPlayerName),
    trophies: playerState.trophies,
    competitivePoints: playerState.competitivePoints,
    wins: playerState.motoWins + playerState.carameloWins,
    rankTier: getRankTierByTrophies(playerState.trophies),
    isCurrentPlayer: true,
  });

  entries.sort((a, b) => {
    if (b.trophies !== a.trophies) return b.trophies - a.trophies;
    return b.competitivePoints - a.competitivePoints;
  });

  return entries;
}

// ============================================================================
// GERADOR PROCEDURAL EM CANVAS 2D HD DOS 20 EMBLEMAS 3D DE PATENTE
// (Escudo Metálico Facetado + Asas Progressivas + Coroa Dupla + Pergaminho + Patinha Caramelo 3D)
// ============================================================================
const cachedRankEmblemUrls: Record<number, string> = {};
let rankEmblemsLoadPromise: Promise<Record<number, string>> | null = null;

interface EmblemPalette {
  metalLight: string;
  metalMid: string;
  metalDark: string;
  metalDeep: string;
  coreTop: string;
  coreBottom: string;
  gemLight: string;
  gemDark: string;
  glowRgba: string;
  pawLight: string;
  pawMid: string;
  pawDark: string;
  wingCount: number;
  crownPoints: number;
  hasRays: boolean;
  divisionStars: number;
  haloRings: number;
  crystalCount: number;
  doubleCrown?: boolean;
  hasScroll?: boolean;
  accentPlumage?: string;
}

const EMBLEM_PALETTES: EmblemPalette[] = [
  // 0: Recruta da Vila — Aço Azulado
  {
    metalLight: '#dbeafe',
    metalMid: '#60a5fa',
    metalDark: '#1e40af',
    metalDeep: '#0f172a',
    coreTop: '#1e3a8a',
    coreBottom: '#091128',
    gemLight: '#93c5fd',
    gemDark: '#1d4ed8',
    glowRgba: 'rgba(96, 165, 250, 0.35)',
    pawLight: '#eff6ff',
    pawMid: '#60a5fa',
    pawDark: '#1e3a8a',
    wingCount: 1,
    crownPoints: 1,
    hasRays: false,
    divisionStars: 0,
    haloRings: 0,
    crystalCount: 0,
  },
  // 1: Patrulheiro Ferro — Ferro Escovado
  {
    metalLight: '#f1f5f9',
    metalMid: '#94a3b8',
    metalDark: '#334155',
    metalDeep: '#0f172a',
    coreTop: '#475569',
    coreBottom: '#0f172a',
    gemLight: '#bae6fd',
    gemDark: '#0284c7',
    glowRgba: 'rgba(148, 163, 184, 0.40)',
    pawLight: '#f8fafc',
    pawMid: '#94a3b8',
    pawDark: '#334155',
    wingCount: 2,
    crownPoints: 1,
    hasRays: false,
    divisionStars: 1,
    haloRings: 0,
    crystalCount: 0,
  },
  // 2: Bronze I — Guardião da Rua
  {
    metalLight: '#fed7aa',
    metalMid: '#d97706',
    metalDark: '#7c2d12',
    metalDeep: '#431407',
    coreTop: '#5c2009',
    coreBottom: '#1c0702',
    gemLight: '#fb923c',
    gemDark: '#9a3412',
    glowRgba: 'rgba(217, 119, 6, 0.44)',
    pawLight: '#ffedd5',
    pawMid: '#ea580c',
    pawDark: '#7c2d12',
    wingCount: 2,
    crownPoints: 1,
    hasRays: false,
    divisionStars: 1,
    haloRings: 0,
    crystalCount: 0,
    hasScroll: true,
  },
  // 3: Bronze II — Bronze Imperial
  {
    metalLight: '#ffedd5',
    metalMid: '#ea580c',
    metalDark: '#9a3412',
    metalDeep: '#431407',
    coreTop: '#7c2d12',
    coreBottom: '#260a03',
    gemLight: '#fde047',
    gemDark: '#c2410c',
    glowRgba: 'rgba(234, 88, 12, 0.50)',
    pawLight: '#fff7ed',
    pawMid: '#f97316',
    pawDark: '#9a3412',
    wingCount: 3,
    crownPoints: 3,
    hasRays: false,
    divisionStars: 2,
    haloRings: 0,
    crystalCount: 0,
    hasScroll: true,
  },
  // 4: Prata I — Lâmina Ágil
  {
    metalLight: '#ffffff',
    metalMid: '#cbd5e1',
    metalDark: '#475569',
    metalDeep: '#1e293b',
    coreTop: '#334155',
    coreBottom: '#0f172a',
    gemLight: '#e0f2fe',
    gemDark: '#0284c7',
    glowRgba: 'rgba(226, 232, 240, 0.52)',
    pawLight: '#ffffff',
    pawMid: '#cbd5e1',
    pawDark: '#475569',
    wingCount: 3,
    crownPoints: 3,
    hasRays: false,
    divisionStars: 1,
    haloRings: 0,
    crystalCount: 0,
    hasScroll: true,
  },
  // 5: Prata II — Prata Cristalina & Safira Azul
  {
    metalLight: '#ffffff',
    metalMid: '#93c5fd',
    metalDark: '#1d4ed8',
    metalDeep: '#0c1c3d',
    coreTop: '#1e3a8a',
    coreBottom: '#07122b',
    gemLight: '#7dd3fc',
    gemDark: '#0369a1',
    glowRgba: 'rgba(56, 189, 248, 0.56)',
    pawLight: '#ffffff',
    pawMid: '#e0f2fe',
    pawDark: '#0369a1',
    wingCount: 4,
    crownPoints: 3,
    hasRays: true,
    divisionStars: 2,
    haloRings: 0,
    crystalCount: 2,
    hasScroll: true,
    accentPlumage: '#38bdf8',
  },
  // 6: Ouro I — Ouro Imperial
  {
    metalLight: '#fef08a',
    metalMid: '#eab308',
    metalDark: '#a16207',
    metalDeep: '#422006',
    coreTop: '#78350f',
    coreBottom: '#2b1203',
    gemLight: '#fef9c3',
    gemDark: '#ca8a04',
    glowRgba: 'rgba(250, 204, 21, 0.60)',
    pawLight: '#fef9c3',
    pawMid: '#facc15',
    pawDark: '#854d0e',
    wingCount: 4,
    crownPoints: 3,
    hasRays: true,
    divisionStars: 1,
    haloRings: 0,
    crystalCount: 2,
    hasScroll: true,
  },
  // 7: Ouro II — Ouro Real & Detalhes Esmeralda
  {
    metalLight: '#fef08a',
    metalMid: '#facc15',
    metalDark: '#854d0e',
    metalDeep: '#1a2e05',
    coreTop: '#065f46',
    coreBottom: '#022c22',
    gemLight: '#6ee7b7',
    gemDark: '#059669',
    glowRgba: 'rgba(250, 204, 21, 0.65)',
    pawLight: '#fef9c3',
    pawMid: '#fde047',
    pawDark: '#a16207',
    wingCount: 4,
    crownPoints: 5,
    hasRays: true,
    divisionStars: 2,
    haloRings: 1,
    crystalCount: 2,
    hasScroll: true,
    accentPlumage: '#34d399',
  },
  // 8: Esmeralda I — Jade Cortante
  {
    metalLight: '#a7f3d0',
    metalMid: '#10b981',
    metalDark: '#065f46',
    metalDeep: '#022c22',
    coreTop: '#047857',
    coreBottom: '#022018',
    gemLight: '#6ee7b7',
    gemDark: '#059669',
    glowRgba: 'rgba(16, 185, 129, 0.68)',
    pawLight: '#ecfdf5',
    pawMid: '#34d399',
    pawDark: '#065f46',
    wingCount: 4,
    crownPoints: 5,
    hasRays: true,
    divisionStars: 1,
    haloRings: 1,
    crystalCount: 4,
    hasScroll: true,
    accentPlumage: '#fde047',
  },
  // 9: Esmeralda II — Guardião Solar Esmeralda
  {
    metalLight: '#d1fae5',
    metalMid: '#34d399',
    metalDark: '#047857',
    metalDeep: '#064e3b',
    coreTop: '#065f46',
    coreBottom: '#021f17',
    gemLight: '#fde047',
    gemDark: '#10b981',
    glowRgba: 'rgba(52, 211, 153, 0.72)',
    pawLight: '#fef08a',
    pawMid: '#6ee7b7',
    pawDark: '#047857',
    wingCount: 5,
    crownPoints: 5,
    hasRays: true,
    divisionStars: 2,
    haloRings: 1,
    crystalCount: 4,
    hasScroll: true,
    accentPlumage: '#facc15',
  },
  // 10: Platina I — Roxo Real & Cristal Ametista
  {
    metalLight: '#f3e8ff',
    metalMid: '#c084fc',
    metalDark: '#6b21a8',
    metalDeep: '#2e1065',
    coreTop: '#581c87',
    coreBottom: '#1e0538',
    gemLight: '#e879f9',
    gemDark: '#9333ea',
    glowRgba: 'rgba(168, 85, 247, 0.74)',
    pawLight: '#faf5ff',
    pawMid: '#d8b4fe',
    pawDark: '#6b21a8',
    wingCount: 5,
    crownPoints: 5,
    hasRays: true,
    divisionStars: 1,
    haloRings: 1,
    crystalCount: 4,
    hasScroll: true,
    accentPlumage: '#e879f9',
  },
  // 11: Platina II — Platina Cósmica & Safira Estelar
  {
    metalLight: '#fae8ff',
    metalMid: '#d946ef',
    metalDark: '#701a75',
    metalDeep: '#1e1b4b',
    coreTop: '#312e81',
    coreBottom: '#0f0c29',
    gemLight: '#7dd3fc',
    gemDark: '#a855f7',
    glowRgba: 'rgba(192, 132, 252, 0.78)',
    pawLight: '#ffffff',
    pawMid: '#e9d5ff',
    pawDark: '#7e22ce',
    wingCount: 5,
    crownPoints: 5,
    hasRays: true,
    divisionStars: 2,
    haloRings: 2,
    crystalCount: 4,
    hasScroll: true,
    accentPlumage: '#38bdf8',
  },
  // 12: Rubi I — Carmesim da Viela
  {
    metalLight: '#fecdd3',
    metalMid: '#ef4444',
    metalDark: '#991b1b',
    metalDeep: '#2b0505',
    coreTop: '#7f1d1d',
    coreBottom: '#1a0202',
    gemLight: '#fda4af',
    gemDark: '#dc2626',
    glowRgba: 'rgba(239, 68, 68, 0.80)',
    pawLight: '#ffe4e6',
    pawMid: '#f87171',
    pawDark: '#7f1d1d',
    wingCount: 5,
    crownPoints: 5,
    hasRays: true,
    divisionStars: 2,
    haloRings: 1,
    crystalCount: 6,
    hasScroll: true,
    accentPlumage: '#fb923c',
  },
  // 13: Rubi II — Rubi Obsidiana Infernal
  {
    metalLight: '#ffe4e6',
    metalMid: '#f43f5e',
    metalDark: '#7f1d1d',
    metalDeep: '#09090b',
    coreTop: '#27272a',
    coreBottom: '#050507',
    gemLight: '#fb7185',
    gemDark: '#b91c1c',
    glowRgba: 'rgba(244, 63, 94, 0.84)',
    pawLight: '#fff1f2',
    pawMid: '#fb7185',
    pawDark: '#881337',
    wingCount: 6,
    crownPoints: 5,
    hasRays: true,
    divisionStars: 3,
    haloRings: 2,
    crystalCount: 6,
    hasScroll: true,
    accentPlumage: '#facc15',
  },
  // 14: Diamante I — Prisma Polar
  {
    metalLight: '#ecfeff',
    metalMid: '#22d3ee',
    metalDark: '#0e7490',
    metalDeep: '#082f49',
    coreTop: '#0369a1',
    coreBottom: '#061a2e',
    gemLight: '#a5f3fc',
    gemDark: '#06b6d4',
    glowRgba: 'rgba(34, 211, 238, 0.84)',
    pawLight: '#ffffff',
    pawMid: '#67e8f9',
    pawDark: '#0e7490',
    wingCount: 6,
    crownPoints: 5,
    hasRays: true,
    divisionStars: 2,
    haloRings: 2,
    crystalCount: 6,
    hasScroll: true,
    accentPlumage: '#bae6fd',
  },
  // 15: Diamante II — Diamante Celeste
  {
    metalLight: '#ffffff',
    metalMid: '#67e8f9',
    metalDark: '#1d4ed8',
    metalDeep: '#091128',
    coreTop: '#1e40af',
    coreBottom: '#040a1a',
    gemLight: '#f0f9ff',
    gemDark: '#2563eb',
    glowRgba: 'rgba(103, 232, 249, 0.88)',
    pawLight: '#ffffff',
    pawMid: '#a5f3fc',
    pawDark: '#1d4ed8',
    wingCount: 6,
    crownPoints: 5,
    hasRays: true,
    divisionStars: 3,
    haloRings: 2,
    crystalCount: 6,
    doubleCrown: true,
    hasScroll: true,
    accentPlumage: '#e879f9',
  },
  // 16: Mestre Celestial — Ouro Branco & Detalhes Celestiais
  {
    metalLight: '#ffffff',
    metalMid: '#fde68a',
    metalDark: '#b45309',
    metalDeep: '#0c4a6e',
    coreTop: '#0284c7',
    coreBottom: '#082f49',
    gemLight: '#7dd3fc',
    gemDark: '#0369a1',
    glowRgba: 'rgba(254, 240, 138, 0.90)',
    pawLight: '#ffffff',
    pawMid: '#fef08a',
    pawDark: '#ca8a04',
    wingCount: 6,
    crownPoints: 5,
    hasRays: true,
    divisionStars: 3,
    haloRings: 2,
    crystalCount: 6,
    doubleCrown: true,
    hasScroll: true,
    accentPlumage: '#7dd3fc',
  },
  // 17: Grão-Mestre Solar — Fênix Imperial
  {
    metalLight: '#fffbeb',
    metalMid: '#fb923c',
    metalDark: '#9a3412',
    metalDeep: '#2e0803',
    coreTop: '#9a3412',
    coreBottom: '#1c0502',
    gemLight: '#fde047',
    gemDark: '#ea580c',
    glowRgba: 'rgba(251, 146, 60, 0.92)',
    pawLight: '#ffffff',
    pawMid: '#fdba74',
    pawDark: '#9a3412',
    wingCount: 7,
    crownPoints: 5,
    hasRays: true,
    divisionStars: 3,
    haloRings: 2,
    crystalCount: 8,
    doubleCrown: true,
    hasScroll: true,
    accentPlumage: '#fde047',
  },
  // 18: Desafiante Supremo — Titã Neon Relâmpago
  {
    metalLight: '#fae8ff',
    metalMid: '#e879f9',
    metalDark: '#6d28d9',
    metalDeep: '#1e1b4b',
    coreTop: '#4c1d95',
    coreBottom: '#09041e',
    gemLight: '#38bdf8',
    gemDark: '#d946ef',
    glowRgba: 'rgba(232, 121, 249, 0.94)',
    pawLight: '#ffffff',
    pawMid: '#f0abfc',
    pawDark: '#5b21b6',
    wingCount: 7,
    crownPoints: 5,
    hasRays: true,
    divisionStars: 4,
    haloRings: 2,
    crystalCount: 8,
    doubleCrown: true,
    hasScroll: true,
    accentPlumage: '#22d3ee',
  },
  // 19: Lendário Eterno — Deus Caramelo Prisma Supremo
  {
    metalLight: '#ffffff',
    metalMid: '#facc15',
    metalDark: '#b45309',
    metalDeep: '#3b0764',
    coreTop: '#701a75',
    coreBottom: '#19032e',
    gemLight: '#67e8f9',
    gemDark: '#ec4899',
    glowRgba: 'rgba(250, 204, 21, 0.96)',
    pawLight: '#ffffff',
    pawMid: '#fde047',
    pawDark: '#ca8a04',
    wingCount: 8,
    crownPoints: 5,
    hasRays: true,
    divisionStars: 4,
    haloRings: 2,
    crystalCount: 8,
    doubleCrown: true,
    hasScroll: true,
    accentPlumage: '#22d3ee',
  },
];

export function renderProceduralRankEmblem(tierIndex: number): string {
  if (typeof document === 'undefined') return '';
  const clampedIdx = Math.max(0, Math.min(EMBLEM_PALETTES.length - 1, tierIndex));
  if (cachedRankEmblemUrls[clampedIdx]) {
    return cachedRankEmblemUrls[clampedIdx];
  }

  const size = 360;
  const cx = size / 2;
  const cy = size / 2 + 8;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d', { willReadFrequently: true }) ?? canvas.getContext('2d');
  if (!ctx) return '';

  // Escala segura para garantir 100% de enquadramento das asas duplas, espadas e coroa dupla
  const scaleFactor = clampedIdx >= 16 ? 0.78 : clampedIdx >= 10 ? 0.82 : 0.86;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(scaleFactor, scaleFactor);
  ctx.translate(-cx, -cy);

  const pal = EMBLEM_PALETTES[clampedIdx];

  // 1. Aura Radiante de Fundo + Raios Dinâmicos Progressivos
  const auraRadius = 136 + Math.min(28, clampedIdx * 1.4);
  const auraGrad = ctx.createRadialGradient(cx, cy - 4, 14, cx, cy - 4, auraRadius);
  auraGrad.addColorStop(0, pal.glowRgba);
  auraGrad.addColorStop(0.62, pal.glowRgba.replace(/[\d.]+\)$/, '0.20)'));
  auraGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = auraGrad;
  ctx.beginPath();
  ctx.arc(cx, cy - 4, auraRadius, 0, Math.PI * 2);
  ctx.fill();

  if (pal.hasRays) {
    ctx.save();
    ctx.translate(cx, cy - 4);
    const rayCount = clampedIdx >= 16 ? 24 : clampedIdx >= 10 ? 16 : 12;
    for (let i = 0; i < rayCount; i++) {
      const ang = (i / rayCount) * Math.PI * 2;
      ctx.save();
      ctx.rotate(ang);
      const rLen = 122 + (i % 2) * (clampedIdx >= 16 ? 26 : 12);
      const rGrad = ctx.createLinearGradient(0, -18, 0, -rLen);
      rGrad.addColorStop(0, clampedIdx === 19 && i % 2 === 1 ? '#22d3ee' : pal.metalLight);
      rGrad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = rGrad;
      ctx.globalAlpha = clampedIdx >= 14 ? 0.36 : 0.22;
      ctx.beginPath();
      ctx.moveTo(-6, -24);
      ctx.lineTo(0, -rLen);
      ctx.lineTo(6, -24);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  // 1B. Cristais Orbitais Facetados nas Patentes Prata II+ (escala com crystalCount 0..8)
  if (pal.crystalCount > 0) {
    const rainbowPalette = ['#22d3ee', '#f472b6', '#4ade80', '#facc15', '#c084fc', '#38bdf8', '#fb7185', '#fde047'];
    const baseColors =
      clampedIdx === 19
        ? rainbowPalette
        : [pal.gemLight, pal.gemDark, pal.accentPlumage || pal.gemLight, pal.gemDark];
    const span = clampedIdx >= 16 ? 1.32 : 1.05;
    for (let c = 0; c < pal.crystalCount; c++) {
      const t = pal.crystalCount === 1 ? 0 : (c / (pal.crystalCount - 1)) * 2 - 1;
      const ang = t * span;
      const cCol = baseColors[c % baseColors.length];
      ctx.save();
      ctx.translate(cx, cy - 6);
      ctx.rotate(ang);
      const tipR = -118 - (c % 2) * 14 - (clampedIdx >= 16 ? 8 : 0);
      ctx.beginPath();
      ctx.moveTo(0, tipR);
      ctx.lineTo(13, tipR + 34);
      ctx.lineTo(0, tipR + 62);
      ctx.lineTo(-13, tipR + 34);
      ctx.closePath();
      ctx.lineWidth = 5.5;
      ctx.strokeStyle = '#090401';
      ctx.stroke();
      ctx.fillStyle = cCol;
      ctx.fill();

      // Faceta cristalina interna
      ctx.beginPath();
      ctx.moveTo(0, tipR + 3);
      ctx.lineTo(10, tipR + 34);
      ctx.lineTo(0, tipR + 34);
      ctx.closePath();
      ctx.fillStyle = 'rgba(255,255,255,0.58)';
      ctx.fill();
      ctx.restore();
    }
  }

  // 1C. Halos Orbitais Elípticos (Ouro II até Lendário Eterno)
  if (pal.haloRings > 0) {
    ctx.save();
    ctx.translate(cx, cy - 6);
    for (let r = 0; r < pal.haloRings; r++) {
      ctx.save();
      ctx.rotate(r === 0 ? -0.34 : 0.34);
      ctx.scale(1, 0.36);
      ctx.beginPath();
      const rad = 128 + r * 14;
      ctx.arc(0, 0, rad, 0, Math.PI * 2);
      ctx.lineWidth = clampedIdx >= 16 ? 7.5 : 5;
      ctx.strokeStyle = clampedIdx >= 18 && r === 1 ? '#38bdf8' : pal.metalLight;
      ctx.globalAlpha = 0.76;
      ctx.stroke();

      ctx.lineWidth = 2.6;
      ctx.strokeStyle = pal.gemLight;
      ctx.globalAlpha = 0.94;
      ctx.stroke();

      // Nós / Runas brilhantes ao longo dos halos nos tiers altos (>=14)
      if (clampedIdx >= 14) {
        for (let k = 0; k < 6; k++) {
          const ka = (k / 6) * Math.PI * 2 + r * 0.4;
          ctx.beginPath();
          ctx.arc(Math.cos(ka) * rad, Math.sin(ka) * rad, 5.2, 0, Math.PI * 2);
          ctx.fillStyle = clampedIdx === 19 && k % 2 === 0 ? '#f472b6' : '#ffffff';
          ctx.fill();
        }
      }
      ctx.restore();
    }
    ctx.restore();
  }

  // 1D. Espadas / Alabardas / Tridente Real (Ouro I até Lendário Eterno)
  if (clampedIdx >= 6) {
    const bladeLen = 114 + clampedIdx * 2.6;
    const angles = clampedIdx >= 16 ? [-0.68, 0.68, 0] : [-0.66, 0.66];
    for (const ang of angles) {
      ctx.save();
      ctx.translate(cx, cy + 4);
      ctx.rotate(ang);
      const isCenterSpire = ang === 0;
      const topTip = isCenterSpire ? -bladeLen - 30 : -bladeLen;
      const hiltBot = isCenterSpire ? 104 : bladeLen * 0.78;

      const bladeGrad = ctx.createLinearGradient(-10, topTip, 10, 0);
      bladeGrad.addColorStop(0, '#ffffff');
      bladeGrad.addColorStop(0.35, pal.metalLight);
      bladeGrad.addColorStop(0.75, pal.metalMid);
      bladeGrad.addColorStop(1, pal.metalDark);

      ctx.beginPath();
      ctx.moveTo(0, topTip);
      ctx.lineTo(11, topTip + 24);
      ctx.lineTo(7, hiltBot);
      ctx.lineTo(-7, hiltBot);
      ctx.lineTo(-11, topTip + 24);
      ctx.closePath();
      ctx.lineWidth = 5.5;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#090401';
      ctx.stroke();
      ctx.fillStyle = bladeGrad;
      ctx.fill();

      // Filo luminoso central
      ctx.beginPath();
      ctx.moveTo(0, topTip + 6);
      ctx.lineTo(0, hiltBot - 8);
      ctx.lineWidth = clampedIdx >= 12 ? 3.2 : 2;
      ctx.strokeStyle = clampedIdx >= 12 ? pal.gemLight : '#ffffff';
      ctx.globalAlpha = 0.9;
      ctx.stroke();
      ctx.globalAlpha = 1;

      // Pomo inferior com gema
      ctx.beginPath();
      ctx.arc(0, hiltBot + 4, 8, 0, Math.PI * 2);
      ctx.fillStyle = pal.gemLight;
      ctx.fill();
      ctx.lineWidth = 3.5;
      ctx.strokeStyle = '#090401';
      ctx.stroke();
      ctx.restore();
    }
  }

  // 1E. Coroa de Louros Simétrica em torno da Base (Patrulheiro Ferro+)
  if (clampedIdx >= 1) {
    const leafPairs = Math.min(9, 3 + Math.floor(clampedIdx / 3));
    const leafGradLight = clampedIdx >= 15 ? pal.gemLight : pal.metalLight;
    const leafGradDark = clampedIdx >= 15 ? pal.metalMid : pal.metalDark;
    for (const side of [-1, 1] as const) {
      ctx.save();
      ctx.translate(cx, cy + 8);
      ctx.scale(side, 1);

      ctx.beginPath();
      ctx.moveTo(14, 96);
      ctx.quadraticCurveTo(96, 86, 114, -22);
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#090401';
      ctx.stroke();
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = pal.metalMid;
      ctx.stroke();

      for (let i = 0; i < leafPairs; i++) {
        const u = i / Math.max(1, leafPairs - 1);
        const angleOnArc = 1.28 - u * 1.48;
        const rx = 86 + Math.sin(u * Math.PI) * 26;
        const lx = Math.cos(angleOnArc) * rx;
        const ly = Math.sin(angleOnArc) * 88 + 10;
        const rot = angleOnArc - 0.68;

        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(rot);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.quadraticCurveTo(10, -14, 24, -18);
        ctx.quadraticCurveTo(15, 2, 0, 0);
        ctx.closePath();

        ctx.lineWidth = 4.2;
        ctx.lineJoin = 'round';
        ctx.strokeStyle = '#090401';
        ctx.stroke();

        const lGrad = ctx.createLinearGradient(0, 0, 24, -18);
        lGrad.addColorStop(0, leafGradDark);
        lGrad.addColorStop(0.55, leafGradLight);
        lGrad.addColorStop(1, '#ffffff');
        ctx.fillStyle = lGrad;
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
    }
  }

  // 2. Asas Metálicas Simétricas Bi-camada (1 aba até 8 penas reais com plumagem de cor extra)
  for (const side of [-1, 1] as const) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(side, 1);

    for (let w = pal.wingCount - 1; w >= 0; w--) {
      const t = w / Math.max(1, pal.wingCount - 1);
      const spreadX = 62 + w * 11.5 + Math.min(24, clampedIdx * 1.15);
      const topY = -50 + w * 14.5;
      const tipY = -68 + w * 17.5 - Math.min(18, clampedIdx * 0.85);
      const botY = -18 + w * 15.5;

      const wingGrad = ctx.createLinearGradient(34, tipY, spreadX, botY);
      wingGrad.addColorStop(0, pal.metalLight);
      wingGrad.addColorStop(0.48, w % 2 === 1 && pal.accentPlumage ? pal.accentPlumage : pal.metalMid);
      wingGrad.addColorStop(1, pal.metalDark);

      ctx.beginPath();
      ctx.moveTo(32, topY);
      ctx.quadraticCurveTo(56 + w * 4.8, tipY - 8, spreadX, tipY);
      ctx.quadraticCurveTo(spreadX - 8, (tipY + botY) * 0.5 + 4, 38, botY);
      ctx.closePath();

      ctx.lineWidth = 7.2;
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#090401';
      ctx.stroke();

      ctx.fillStyle = wingGrad;
      ctx.fill();

      // Friso luminoso superior de cada pena da asa
      ctx.beginPath();
      ctx.moveTo(36, topY + 2);
      ctx.quadraticCurveTo(54 + w * 4.5, tipY - 3, spreadX - 5, tipY + 3);
      ctx.lineWidth = Math.max(1.5, 2.5 - t * 0.7);
      ctx.strokeStyle = pal.metalLight;
      ctx.stroke();
    }
    ctx.restore();
  }

  // 3. Escudo Heráldico Facetado Central (evolui silhueta conforme o tier 0..19)
  const drawShieldPath = (scale = 1.0, offsetY = 0) => {
    const sw = (68 + clampedIdx * 0.65) * scale;
    const topY = cy - 66 * scale + offsetY;
    const shoulderY = cy - 40 * scale + offsetY;
    const midY = cy + 16 * scale + offsetY;
    const botY = cy + (84 + clampedIdx * 0.7) * scale + offsetY;

    ctx.beginPath();
    if (clampedIdx <= 1) {
      // Octogonal Tático
      ctx.moveTo(cx - sw * 0.45, topY);
      ctx.lineTo(cx + sw * 0.45, topY);
      ctx.lineTo(cx + sw * 0.92, shoulderY);
      ctx.lineTo(cx + sw * 0.82, midY + 12 * scale);
      ctx.lineTo(cx, botY);
      ctx.lineTo(cx - sw * 0.82, midY + 12 * scale);
      ctx.lineTo(cx - sw * 0.92, shoulderY);
      ctx.closePath();
    } else if (clampedIdx >= 12) {
      // Escudo Imperial Pontiagudo com Ombreiras Chanfradas (Rubi -> Lendário)
      ctx.moveTo(cx, topY - 14 * scale);
      ctx.lineTo(cx + sw * 0.78, topY + 2 * scale);
      ctx.lineTo(cx + sw * 1.04, shoulderY - 8 * scale);
      ctx.lineTo(cx + sw * 0.94, shoulderY + 16 * scale);
      ctx.quadraticCurveTo(cx + sw * 0.86, midY + 10 * scale, cx, botY);
      ctx.quadraticCurveTo(cx - sw * 0.86, midY + 10 * scale, cx - sw * 0.94, shoulderY + 16 * scale);
      ctx.lineTo(cx - sw * 1.04, shoulderY - 8 * scale);
      ctx.lineTo(cx - sw * 0.78, topY + 2 * scale);
      ctx.closePath();
    } else {
      ctx.moveTo(cx, topY - 10 * scale);
      ctx.lineTo(cx + sw * 0.72, topY + 4 * scale);
      ctx.lineTo(cx + sw, shoulderY);
      ctx.quadraticCurveTo(cx + sw * 0.94, midY, cx, botY);
      ctx.quadraticCurveTo(cx - sw * 0.94, midY, cx - sw, shoulderY);
      ctx.lineTo(cx - sw * 0.72, topY + 4 * scale);
      ctx.closePath();
    }
  };

  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.80)';
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 7;
  drawShieldPath(1.03, 0);
  ctx.fillStyle = '#090401';
  ctx.fill();
  ctx.restore();

  drawShieldPath(1.03, 0);
  ctx.lineWidth = 9.5;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#090401';
  ctx.stroke();

  const rimGrad = ctx.createLinearGradient(cx - 70, cy - 75, cx + 70, cy + 85);
  rimGrad.addColorStop(0, pal.metalLight);
  rimGrad.addColorStop(0.32, pal.metalMid);
  rimGrad.addColorStop(0.68, pal.metalDark);
  rimGrad.addColorStop(1, pal.metalMid);
  drawShieldPath(1.0, 0);
  ctx.fillStyle = rimGrad;
  ctx.fill();

  // Faceta especular esquerda 3D
  ctx.save();
  drawShieldPath(1.0, 0);
  ctx.clip();
  const leftFacetGrad = ctx.createLinearGradient(cx - 75, cy - 75, cx, cy + 80);
  leftFacetGrad.addColorStop(0, 'rgba(255,255,255,0.44)');
  leftFacetGrad.addColorStop(0.6, 'rgba(255,255,255,0.08)');
  leftFacetGrad.addColorStop(1, 'rgba(0,0,0,0.30)');
  ctx.fillStyle = leftFacetGrad;
  ctx.fillRect(cx - 105, cy - 105, 105, 215);
  ctx.restore();

  // Núcleo profundo com textura geométrica lapidada para tiers medianos/altos
  drawShieldPath(0.8, 2);
  ctx.lineWidth = 5.5;
  ctx.strokeStyle = '#090401';
  ctx.stroke();

  const coreGrad = ctx.createRadialGradient(cx, cy - 10, 6, cx, cy + 6, 74);
  coreGrad.addColorStop(0, pal.coreTop);
  coreGrad.addColorStop(0.7, pal.coreBottom);
  coreGrad.addColorStop(1, '#040201');
  ctx.fillStyle = coreGrad;
  ctx.fill();

  // Textura interna em losangos facetados para tiers >= 8 (Esmeralda+)
  if (clampedIdx >= 8) {
    ctx.save();
    drawShieldPath(0.79, 2);
    ctx.clip();
    ctx.strokeStyle = pal.gemLight;
    ctx.lineWidth = 1.2;
    ctx.globalAlpha = clampedIdx >= 14 ? 0.24 : 0.14;
    for (let gx = -90; gx <= 90; gx += 18) {
      ctx.beginPath();
      ctx.moveTo(cx + gx - 70, cy - 90);
      ctx.lineTo(cx + gx + 70, cy + 90);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx + gx + 70, cy - 90);
      ctx.lineTo(cx + gx - 70, cy + 90);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Filete luminoso interno
  drawShieldPath(0.77, 2);
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = pal.metalLight;
  ctx.globalAlpha = 0.68;
  ctx.stroke();
  ctx.globalAlpha = 1;

  // Rosácea + Medalhão Octogonal Central
  if (clampedIdx >= 3) {
    ctx.save();
    ctx.translate(cx, cy + 2);
    const spokes = clampedIdx >= 15 ? 16 : clampedIdx >= 9 ? 12 : clampedIdx >= 6 ? 8 : 4;
    ctx.globalAlpha = Math.min(0.55, 0.22 + clampedIdx * 0.018);
    for (let s = 0; s < spokes; s++) {
      ctx.save();
      ctx.rotate((s * Math.PI * 2) / spokes);
      ctx.beginPath();
      ctx.moveTo(0, -10);
      ctx.lineTo(5, -48 - clampedIdx * 0.7);
      ctx.lineTo(0, -58 - clampedIdx * 0.9);
      ctx.lineTo(-5, -48 - clampedIdx * 0.7);
      ctx.closePath();
      ctx.fillStyle = s % 2 === 0 ? pal.metalLight : pal.gemLight;
      ctx.fill();
      ctx.restore();
    }

    if (clampedIdx >= 6) {
      const facetR = 45 + Math.min(12, (clampedIdx - 6) * 0.85);
      ctx.beginPath();
      for (let v = 0; v < 8; v++) {
        const a = (v * Math.PI) / 4 + Math.PI / 8;
        const px = Math.cos(a) * facetR;
        const py = Math.sin(a) * facetR;
        if (v === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.lineWidth = 2.6;
      ctx.strokeStyle = pal.gemLight;
      ctx.globalAlpha = 0.65;
      ctx.stroke();
    }
    ctx.restore();
  }

  // Rebites / Joias lapidadas nos cantos do escudo
  const rivetPoints = [
    [cx - 54, cy - 34],
    [cx + 54, cy - 34],
    [cx - 45, cy + 16],
    [cx + 45, cy + 16],
    [cx, cy + 68],
  ];
  const rainbowGems = ['#22d3ee', '#f472b6', '#4ade80', '#c084fc', '#fde047'];
  for (let rIdx = 0; rIdx < rivetPoints.length; rIdx++) {
    const [rx, ry] = rivetPoints[rIdx];
    ctx.beginPath();
    ctx.arc(rx, ry, clampedIdx >= 6 ? 5.8 : 4.4, 0, Math.PI * 2);
    ctx.fillStyle =
      clampedIdx === 19
        ? rainbowGems[rIdx % rainbowGems.length]
        : clampedIdx >= 6
          ? pal.gemLight
          : pal.metalLight;
    ctx.strokeStyle = '#090401';
    ctx.lineWidth = 2.4;
    ctx.fill();
    ctx.stroke();
  }

  // 4. Coroa / Crista Superior Progressiva (Simples -> 3 Pontas -> 5 Pontas -> Coroa Dupla Imperial)
  const crownBaseY = cy - 62;
  ctx.save();
  if (pal.crownPoints === 1) {
    const crestH = clampedIdx === 0 ? 24 : 32;
    const crestW = clampedIdx === 0 ? 16 : 22;
    ctx.beginPath();
    ctx.moveTo(cx, crownBaseY - crestH);
    ctx.lineTo(cx + crestW, crownBaseY - crestH * 0.35);
    ctx.lineTo(cx, crownBaseY + 10);
    ctx.lineTo(cx - crestW, crownBaseY - crestH * 0.35);
    ctx.closePath();
    ctx.lineWidth = 6.5;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#090401';
    ctx.stroke();
    const cGrad = ctx.createLinearGradient(cx - crestW, crownBaseY - crestH, cx + crestW, crownBaseY + 10);
    cGrad.addColorStop(0, pal.metalLight);
    cGrad.addColorStop(0.5, pal.metalMid);
    cGrad.addColorStop(1, pal.metalDark);
    ctx.fillStyle = cGrad;
    ctx.fill();
  } else {
    const drawCrownPoly = (cw: number, ch: number, yBase: number, isFive: boolean) => {
      ctx.beginPath();
      ctx.moveTo(cx - cw * 0.78, yBase + 4);
      ctx.lineTo(cx - cw, yBase - ch * 0.62);
      ctx.lineTo(cx - cw * 0.48, yBase - ch * 0.25);
      if (isFive) {
        ctx.lineTo(cx - cw * 0.42, yBase - ch * 0.85);
        ctx.lineTo(cx - cw * 0.16, yBase - ch * 0.34);
      }
      ctx.lineTo(cx, yBase - ch);
      if (isFive) {
        ctx.lineTo(cx + cw * 0.16, yBase - ch * 0.34);
        ctx.lineTo(cx + cw * 0.42, yBase - ch * 0.85);
      }
      ctx.lineTo(cx + cw * 0.48, yBase - ch * 0.25);
      ctx.lineTo(cx + cw, yBase - ch * 0.62);
      ctx.lineTo(cx + cw * 0.78, yBase + 4);
      ctx.closePath();
    };

    const isFive = pal.crownPoints >= 5;
    const cw = isFive ? 44 : 34;
    const ch = isFive ? 38 : 30;
    drawCrownPoly(cw, ch, crownBaseY, isFive);

    ctx.lineWidth = 7;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#090401';
    ctx.stroke();

    const crownGrad = ctx.createLinearGradient(cx, crownBaseY - ch, cx, crownBaseY + 6);
    crownGrad.addColorStop(0, '#ffffff');
    crownGrad.addColorStop(0.35, pal.metalLight);
    crownGrad.addColorStop(0.8, pal.metalMid);
    crownGrad.addColorStop(1, pal.metalDark);
    ctx.fillStyle = crownGrad;
    ctx.fill();

    // Segunda Coroa / Diadema Real atrás para Diamante II até Lendário Eterno
    if (pal.doubleCrown) {
      drawCrownPoly(cw * 0.64, ch * 0.72, crownBaseY - ch * 0.65, true);
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#090401';
      ctx.stroke();
      ctx.fillStyle = pal.gemLight;
      ctx.fill();
    }

    // Joia central cravada na coroa
    ctx.beginPath();
    ctx.moveTo(cx, crownBaseY - 18);
    ctx.lineTo(cx + 8, crownBaseY - 8);
    ctx.lineTo(cx, crownBaseY + 2);
    ctx.lineTo(cx - 8, crownBaseY - 8);
    ctx.closePath();
    ctx.fillStyle = pal.gemLight;
    ctx.strokeStyle = '#090401';
    ctx.lineWidth = 2.6;
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();

  // 5. Patinha 3D em Alto-Relevo no Centro do Escudo
  const pawGrad = ctx.createLinearGradient(cx - 28, cy - 32, cx + 28, cy + 36);
  pawGrad.addColorStop(0, pal.pawLight);
  pawGrad.addColorStop(0.45, pal.pawMid);
  pawGrad.addColorStop(1, pal.pawDark);

  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.85)';
  ctx.shadowBlur = 6;
  ctx.shadowOffsetY = 4;

  ctx.beginPath();
  ctx.moveTo(cx, cy - 2);
  ctx.bezierCurveTo(cx + 16, cy - 2, cx + 26, cy + 12, cx + 22, cy + 25);
  ctx.bezierCurveTo(cx + 19, cy + 33, cx + 9, cy + 32, cx, cy + 27);
  ctx.bezierCurveTo(cx - 9, cy + 32, cx - 19, cy + 33, cx - 22, cy + 25);
  ctx.bezierCurveTo(cx - 26, cy + 12, cx - 16, cy - 2, cx, cy - 2);
  ctx.closePath();
  ctx.lineWidth = 6.5;
  ctx.strokeStyle = '#090401';
  ctx.stroke();
  ctx.fillStyle = pawGrad;
  ctx.fill();

  ctx.beginPath();
  ctx.ellipse(cx - 6, cy + 9, 8, 4.5, -0.35, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(255,255,255,0.58)';
  ctx.fill();

  const toes: Array<{ dx: number; dy: number; rx: number; ry: number; rot: number }> = [
    { dx: -27, dy: -6, rx: 7.5, ry: 10.5, rot: -0.42 },
    { dx: -10, dy: -19, rx: 8.2, ry: 11.5, rot: -0.15 },
    { dx: 10, dy: -19, rx: 8.2, ry: 11.5, rot: 0.15 },
    { dx: 27, dy: -6, rx: 7.5, ry: 10.5, rot: 0.42 },
  ];

  for (const toe of toes) {
    ctx.save();
    ctx.translate(cx + toe.dx, cy + toe.dy);
    ctx.rotate(toe.rot);
    ctx.beginPath();
    ctx.ellipse(0, 0, toe.rx, toe.ry, 0, 0, Math.PI * 2);
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#090401';
    ctx.stroke();
    ctx.fillStyle = pawGrad;
    ctx.fill();

    ctx.beginPath();
    ctx.ellipse(-toe.rx * 0.22, -toe.ry * 0.28, toe.rx * 0.36, toe.ry * 0.34, -0.2, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.fill();
    ctx.restore();
  }
  ctx.restore();

  // 5B. Pergaminho / Faixa Heráldica Inferior com Estrelas de Divisão (Bronze I até Lendário)
  if (pal.hasScroll && pal.divisionStars > 0) {
    const sy = cy + 88;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx - 48, sy - 8);
    ctx.quadraticCurveTo(cx, sy + 2, cx + 48, sy - 8);
    ctx.lineTo(cx + 42, sy + 14);
    ctx.quadraticCurveTo(cx, sy + 22, cx - 42, sy + 14);
    ctx.closePath();
    ctx.lineWidth = 5;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#090401';
    ctx.stroke();

    const sGrad = ctx.createLinearGradient(cx - 46, sy, cx + 46, sy + 12);
    sGrad.addColorStop(0, pal.metalDark);
    sGrad.addColorStop(0.5, pal.metalMid);
    sGrad.addColorStop(1, pal.metalDark);
    ctx.fillStyle = sGrad;
    ctx.fill();

    // Desenha 1 a 4 estrelas ou gemas douradas dentro da faixa
    const count = pal.divisionStars;
    for (let s = 0; s < count; s++) {
      const sx = cx + (s - (count - 1) / 2) * 18;
      const syDot = sy + 4 + Math.abs(s - (count - 1) / 2) * -1.2;
      ctx.beginPath();
      ctx.arc(sx, syDot, 5.2, 0, Math.PI * 2);
      ctx.fillStyle = clampedIdx >= 14 ? '#ffffff' : pal.gemLight;
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#090401';
      ctx.stroke();
    }
    ctx.restore();
  }

  // 6. Brilhos Estelares + Reflexo Diagonal + Estrela Apex do Mestre/Grão-Mestre/Desafiante/Lendário
  if (clampedIdx >= 5) {
    const sparkles = [
      [cx - 68, cy - 66, 7],
      [cx + 68, cy - 60, 8],
      [cx - 80, cy + 12, 6.5],
      [cx + 80, cy + 16, 7],
      [cx, cy - 108, 8.5],
    ];
    for (const [sx, sy, sr] of sparkles) {
      ctx.save();
      ctx.translate(sx, sy);
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(0, -sr);
      ctx.quadraticCurveTo(1.5, -1.5, sr, 0);
      ctx.quadraticCurveTo(1.5, 1.5, 0, sr);
      ctx.quadraticCurveTo(-1.5, 1.5, -sr, 0);
      ctx.quadraticCurveTo(-1.5, -1.5, 0, -sr);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }

  if (clampedIdx >= 4) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx - 56, cy - 58);
    ctx.quadraticCurveTo(cx - 8, cy - 68, cx + 26, cy - 42);
    ctx.lineWidth = 4.5 + clampedIdx * 0.25;
    ctx.lineCap = 'round';
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.stroke();
    ctx.restore();
  }

  if (clampedIdx >= 15) {
    const apexY = cy - (pal.doubleCrown ? 142 : 132);
    const rays = clampedIdx >= 18 ? 8 : 4;
    ctx.save();
    ctx.translate(cx, apexY);
    for (let i = 0; i < rays; i++) {
      ctx.save();
      ctx.rotate((i * Math.PI) / (rays / 2));
      const rLen = i % 2 === 0 ? (clampedIdx >= 18 ? 24 : 18) : 13;
      ctx.beginPath();
      ctx.moveTo(0, -rLen);
      ctx.quadraticCurveTo(2.4, -2.4, rLen, 0);
      ctx.quadraticCurveTo(2.4, 2.4, 0, rLen);
      ctx.quadraticCurveTo(-2.4, 2.4, -rLen, 0);
      ctx.quadraticCurveTo(-2.4, -2.4, 0, -rLen);
      ctx.closePath();
      ctx.fillStyle = clampedIdx >= 18 && i % 2 === 1 ? '#22d3ee' : '#ffffff';
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  ctx.restore();
  const dataUrl = canvas.toDataURL('image/png');
  cachedRankEmblemUrls[clampedIdx] = dataUrl;
  return dataUrl;
}

export function loadAllRankEmblemSprites(): Promise<Record<number, string>> {
  const total = RANK_TIERS.length;
  if (Object.keys(cachedRankEmblemUrls).length >= total) {
    return Promise.resolve(cachedRankEmblemUrls);
  }
  if (rankEmblemsLoadPromise) return rankEmblemsLoadPromise;

  rankEmblemsLoadPromise = new Promise((resolve) => {
    let idx = 0;
    const renderBatch = () => {
      const batchEnd = Math.min(total, idx + 2);
      while (idx < batchEnd) {
        if (!cachedRankEmblemUrls[idx]) {
          cachedRankEmblemUrls[idx] = renderProceduralRankEmblem(idx);
        }
        idx++;
      }
      if (idx >= total) {
        resolve(cachedRankEmblemUrls);
      } else {
        setTimeout(renderBatch, 8);
      }
    };
    setTimeout(renderBatch, 16);
  });

  return rankEmblemsLoadPromise;
}

export const DAILY_MISSION_INTERVAL_MS = 24 * 60 * 60 * 1000;
export const DAILY_NOTIF_ENABLED_STORAGE_KEY = 'caramelo_daily_mission_notif_enabled_v1';
export const DAILY_NOTIF_CYCLE_STORAGE_KEY = 'caramelo_daily_mission_cycle_v1';
export const DAILY_NOTIF_PREF_EVENT = 'caramelo_daily_notif_pref_change';

export interface DailyMissionCycleState {
  lastNotifiedAtMs: number;
  lastDismissedAtMs: number;
  featuredMissionId: string;
  cycleCount: number;
}

export interface DailyMissionAlertResult {
  shouldShow: boolean;
  mission: CompetitiveMission;
  isNew24hCycle: boolean;
  nextArrivalAtMs: number;
  remainingMs: number;
  nextCycleState: DailyMissionCycleState;
}

const FALLBACK_REWARD_BY_FREQUENCY: Record<CompetitiveMissionFrequency, number> = {
  daily: 30,
  weekly: 60,
  season: 100,
};

/**
 * Garante que todas as missões (inclusive salvas antigas no localStorage) paguem entre 30 e 100 OssoCoins.
 */
export function normalizeMissionCashRewards(
  missions: CompetitiveMission[],
  rankIndex = 0,
): CompetitiveMission[] {
  const canonical = new Map<string, number>();
  for (const cm of buildProgressiveMissionsForRank(rankIndex)) {
    canonical.set(cm.id, cm.cashReward);
  }
  return missions.map((m) => {
    const baseId = m.id.split('_r')[0] ?? m.id;
    let targetReward = canonical.get(m.id) ?? canonical.get(baseId);
    if (targetReward === undefined) {
      for (const [key, val] of canonical.entries()) {
        if (key.startsWith(baseId)) {
          targetReward = val;
          break;
        }
      }
    }
    const safeReward =
      targetReward ?? FALLBACK_REWARD_BY_FREQUENCY[m.frequency] ?? 40;
    const normalized =
      Number.isFinite(m.cashReward) && m.cashReward >= 30 && m.cashReward <= 100
        ? Math.round(m.cashReward)
        : safeReward;
    return normalized === m.cashReward ? m : { ...m, cashReward: normalized };
  });
}

export function isDailyMissionNotificationsEnabled(): boolean {
  try {
    if (typeof localStorage === 'undefined') return true;
    const raw = localStorage.getItem(DAILY_NOTIF_ENABLED_STORAGE_KEY);
    if (raw === null) return true;
    return raw !== 'false' && raw !== '0';
  } catch {
    return true;
  }
}

export function setDailyMissionNotificationsEnabled(enabled: boolean): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(DAILY_NOTIF_ENABLED_STORAGE_KEY, enabled ? 'true' : 'false');
    }
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent(DAILY_NOTIF_PREF_EVENT, { detail: { enabled } }),
      );
    }
  } catch {
    // Ignore storage/event errors
  }
}

export function loadDailyMissionCycleState(): DailyMissionCycleState {
  try {
    if (typeof localStorage !== 'undefined') {
      const raw = localStorage.getItem(DAILY_NOTIF_CYCLE_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<DailyMissionCycleState>;
        return {
          lastNotifiedAtMs: Math.max(0, Number(parsed.lastNotifiedAtMs) || 0),
          lastDismissedAtMs: Math.max(0, Number(parsed.lastDismissedAtMs) || 0),
          featuredMissionId: typeof parsed.featuredMissionId === 'string' ? parsed.featuredMissionId : '',
          cycleCount: Math.max(0, Math.floor(Number(parsed.cycleCount) || 0)),
        };
      }
    }
  } catch {
    // Ignore parse errors
  }
  return {
    lastNotifiedAtMs: 0,
    lastDismissedAtMs: 0,
    featuredMissionId: '',
    cycleCount: 0,
  };
}

export function saveDailyMissionCycleState(state: DailyMissionCycleState): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(DAILY_NOTIF_CYCLE_STORAGE_KEY, JSON.stringify(state));
    }
  } catch {
    // Ignore storage errors
  }
}

export function pickFeaturedDailyMission(
  rankingState: PlayerRankingState,
  cycleCount = 0,
  preferredId = '',
): CompetitiveMission {
  const normalized = normalizeMissionCashRewards(
    rankingState.missions,
    getRankTierByTrophies(rankingState.trophies).index,
  );
  const dailies = normalized.filter((m) => m.frequency === 'daily');
  const unclaimedDailies = dailies.filter((m) => !m.claimed);
  const pool =
    unclaimedDailies.length > 0
      ? unclaimedDailies
      : dailies.length > 0
        ? dailies
        : buildProgressiveMissionsForRank(0).filter((m) => m.frequency === 'daily');

  if (preferredId) {
    const found = pool.find((m) => m.id === preferredId);
    if (found) return found;
  }
  const idx = ((cycleCount % pool.length) + pool.length) % pool.length;
  return pool[idx];
}

/**
 * Avalia de forma pura o ciclo de 24 horas das Missões Diárias e se a barra de notificação deve aparecer.
 */
export function evaluateDailyNotificationSchedule(params: {
  nowMs: number;
  enabled: boolean;
  cycleState: DailyMissionCycleState;
  rankingState: PlayerRankingState;
}): DailyMissionAlertResult {
  const { nowMs, enabled, cycleState, rankingState } = params;
  const neverNotified = cycleState.lastNotifiedAtMs <= 0;
  const elapsed = neverNotified ? DAILY_MISSION_INTERVAL_MS : Math.max(0, nowMs - cycleState.lastNotifiedAtMs);
  const cycleArrived = neverNotified || elapsed >= DAILY_MISSION_INTERVAL_MS;

  if (cycleArrived) {
    const nextCycleCount = (cycleState.cycleCount || 0) + 1;
    const mission = pickFeaturedDailyMission(rankingState, nextCycleCount);
    const nextCycleState: DailyMissionCycleState = {
      lastNotifiedAtMs: nowMs,
      lastDismissedAtMs: cycleState.lastDismissedAtMs,
      featuredMissionId: mission.id,
      cycleCount: nextCycleCount,
    };
    return {
      shouldShow: enabled,
      mission,
      isNew24hCycle: true,
      nextArrivalAtMs: nowMs + DAILY_MISSION_INTERVAL_MS,
      remainingMs: DAILY_MISSION_INTERVAL_MS,
      nextCycleState,
    };
  }

  const mission = pickFeaturedDailyMission(
    rankingState,
    cycleState.cycleCount,
    cycleState.featuredMissionId,
  );
  const remainingMs = Math.max(0, DAILY_MISSION_INTERVAL_MS - elapsed);
  return {
    shouldShow: false,
    mission,
    isNew24hCycle: false,
    nextArrivalAtMs: cycleState.lastNotifiedAtMs + DAILY_MISSION_INTERVAL_MS,
    remainingMs,
    nextCycleState: cycleState,
  };
}

/**
 * Verifica a cada inicialização ou a cada minuto se completou 24h desde a última Missão Diária,
 * renovando as missões diárias caso um ciclo de 24h tenha se completado e persistindo o estado.
 */
export function checkOrRotateDailyMissionAlert(nowMs = Date.now()): DailyMissionAlertResult {
  const enabled = isDailyMissionNotificationsEnabled();
  let rankingState = loadPlayerRankingState();
  const cycleState = loadDailyMissionCycleState();
  const prevElapsed = cycleState.lastNotifiedAtMs > 0 ? nowMs - cycleState.lastNotifiedAtMs : 0;

  if (cycleState.lastNotifiedAtMs > 0 && prevElapsed >= DAILY_MISSION_INTERVAL_MS) {
    const tier = getRankTierByTrophies(rankingState.trophies);
    const freshDaily = buildProgressiveMissionsForRank(tier.index).filter(
      (m) => m.frequency === 'daily',
    );
    const nonDaily = normalizeMissionCashRewards(
      rankingState.missions.filter((m) => m.frequency !== 'daily'),
      tier.index,
    );
    rankingState = {
      ...rankingState,
      missions: [...freshDaily, ...nonDaily],
      lastDailyResetDay: getTodayIsoKey(),
    };
    savePlayerRankingState(rankingState);
  }

  const evalRes = evaluateDailyNotificationSchedule({
    nowMs,
    enabled,
    cycleState,
    rankingState,
  });

  if (evalRes.isNew24hCycle) {
    saveDailyMissionCycleState(evalRes.nextCycleState);
  }

  return evalRes;
}

export function dismissDailyMissionAlert(nowMs = Date.now()): void {
  const current = loadDailyMissionCycleState();
  saveDailyMissionCycleState({
    ...current,
    lastDismissedAtMs: nowMs,
  });
}
