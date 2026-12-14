/**
 * BRASIL WORLD — contrato central dos mapas (Agente 1: Brasil World Designer).
 * Cada mapa é apenas CONFIGURAÇÃO sobre a arquitetura procedural compartilhada.
 * "praia" (Copacabana) continua sendo o mapa original do jogo e é o 10º cartão.
 */

export type BrasilMapId =
  | 'amazonia'
  | 'sertao'
  | 'saopaulo'
  | 'pantanal'
  | 'lencois'
  | 'cerrado'
  | 'minas'
  | 'floripa'
  | 'pampa';

export type RoadKind = 'dirt' | 'asphalt' | 'cobble' | 'sand' | 'redclay' | 'jungle';
export type ShoulderKind = 'grass' | 'dirt' | 'sand' | 'paving' | 'redsoil' | 'mud';
export type AmbienceKind =
  | 'forest'
  | 'sertao'
  | 'city'
  | 'wetland'
  | 'dunes'
  | 'cerrado'
  | 'colonial'
  | 'coast'
  | 'pampa'
  | 'beach';

export interface RidgeLayer {
  z: number;
  height: number;
  color: number;
  amp: number;
  freq: number;
  flat?: number; // 0..1 => mesa/chapada (topo plano)
  y?: number;
}

export interface BrasilMapConfig {
  id: BrasilMapId;
  num: number;
  title: string;
  tag: string;
  coords: string;
  cover: string;
  /** Pontuação máxima histórica (stats.maiorPontuacao) exigida — usa dados já existentes no banco. */
  unlockScore: number;
  unlockHint: string;
  seed: number;
  road: RoadKind;
  roadTint: number;
  shoulder: ShoulderKind;
  curb: number;
  ground: number; // chão lateral
  ground2: number; // variação
  zenith: number;
  mid: number;
  horizon: number;
  fogColor: number;
  fogNear: number;
  fogFar: number;
  sunColor: number;
  sunIntensity: number;
  sunPos: [number, number, number];
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  rimColor: number;
  rimIntensity: number;
  cloudWarm: number; // 0 branco .. 1 alaranjado
  cloudCover: number; // 0..1
  sunDisc: number; // tamanho do sol (0 = sem disco)
  ridges: RidgeLayer[];
  ambience: AmbienceKind;
  /** pesos dos segmentos procedurais: [obstacles, vehicles, environment, event, transition] */
  segWeights: [number, number, number, number, number];
  features: string[];
}

export const BRASIL_MAPS: Record<BrasilMapId, BrasilMapConfig> = {
  amazonia: {
    id: 'amazonia', num: 1, title: 'Amazônia: Floresta Selvagem', tag: 'FLORESTA 3D • JACARÉS & ARARAS',
    coords: '03°06′S • 60°01′O', cover: '/images/maps/capa_amazonia.jpg', unlockScore: 0, unlockHint: 'Liberado',
    seed: 1101, road: 'jungle', roadTint: 0x357d3b, shoulder: 'mud', curb: 0x264824, ground: 0x22662c, ground2: 0x184f22,
    zenith: 0x246b8a, mid: 0x5ca48a, horizon: 0xa6d9b8, fogColor: 0x8bc9a4, fogNear: 48, fogFar: 215,
    sunColor: 0xffeeb5, sunIntensity: 1.18, sunPos: [-22, 52, -38], hemiSky: 0xbcebc4, hemiGround: 0x16421b, hemiIntensity: 0.92,
    rimColor: 0xa6e88e, rimIntensity: 0.45, cloudWarm: 0.05, cloudCover: 0.85, sunDisc: 0.45,
    ridges: [
      { z: -190, height: 64, color: 0x1d5c32, amp: 20, freq: 0.021, y: -6 },
      { z: -260, height: 86, color: 0x2a7048, amp: 26, freq: 0.012, y: -8 },
      { z: -340, height: 112, color: 0x468d6c, amp: 34, freq: 0.008, y: -10 },
    ],
    ambience: 'forest', segWeights: [3, 0.4, 3, 2.2, 1.2],
    features: ['Árvores gigantes', 'Jacaré emboscada', 'Araras', 'Cipós', 'Troncos & lama'],
  },
  sertao: {
    id: 'sertao', num: 3, title: 'Sertão: Estrada do Nordeste', tag: 'CAATINGA 3D • SOL & POEIRA',
    coords: '09°24′S • 40°30′O', cover: '/images/maps/capa_sertao.jpg', unlockScore: 1500, unlockHint: 'Alcance 1.500 pontos em uma corrida',
    seed: 2202, road: 'redclay', roadTint: 0xdc7634, shoulder: 'redsoil', curb: 0x994a20, ground: 0xcf6d2e, ground2: 0xb35522,
    zenith: 0x3b76c8, mid: 0xf89b52, horizon: 0xffb968, fogColor: 0xf5a462, fogNear: 62, fogFar: 270,
    sunColor: 0xff8f33, sunIntensity: 1.55, sunPos: [20, 17, -64], hemiSky: 0xffd7a0, hemiGround: 0xa44f22, hemiIntensity: 0.96,
    rimColor: 0xff842a, rimIntensity: 0.85, cloudWarm: 0.95, cloudCover: 0.42, sunDisc: 2.8,
    ridges: [
      { z: -170, height: 26, color: 0xb2542b, amp: 10, freq: 0.03, y: -3 },
      { z: -240, height: 56, color: 0xc76938, amp: 22, freq: 0.015, flat: 0.35, y: -6 },
      { z: -320, height: 86, color: 0xdf874e, amp: 30, freq: 0.009, flat: 0.5, y: -8 },
    ],
    ambience: 'sertao', segWeights: [3, 2.2, 2.4, 1.4, 1],
    features: ['Mandacarus', 'Casas de taipa', 'Caminhonetes', 'Carroças', 'Sol gigante'],
  },
  saopaulo: {
    id: 'saopaulo', num: 4, title: 'São Paulo: Caos Urbano', tag: 'AV. PAULISTA 3D • CRUZAMENTOS',
    coords: '23°33′S • 46°39′O', cover: '/images/maps/capa_saopaulo.jpg', unlockScore: 3500, unlockHint: 'Alcance 3.500 pontos em uma corrida',
    seed: 3303, road: 'asphalt', roadTint: 0xb9bcc4, shoulder: 'paving', curb: 0xcfd3da, ground: 0x7d838d, ground2: 0x6a707a,
    zenith: 0x2f7fd8, mid: 0x86bdf0, horizon: 0xe6f0fa, fogColor: 0xc9dcee, fogNear: 70, fogFar: 270,
    sunColor: 0xfff4de, sunIntensity: 1.45, sunPos: [-30, 60, -30], hemiSky: 0xe8f2ff, hemiGround: 0x6a6f78, hemiIntensity: 1.05,
    rimColor: 0xdfe8ff, rimIntensity: 0.5, cloudWarm: 0.1, cloudCover: 0.7, sunDisc: 0.5,
    ridges: [
      { z: -230, height: 40, color: 0x93a6bf, amp: 10, freq: 0.05, flat: 0.8, y: -4 },
      { z: -310, height: 62, color: 0xa9bad0, amp: 14, freq: 0.04, flat: 0.8, y: -6 },
    ],
    ambience: 'city', segWeights: [2.4, 3.2, 1.6, 2.4, 0.8],
    features: ['Semáforos vivos', 'Cruzamentos', 'Tráfego intenso', 'Tetos de carros', 'Prédios modulares'],
  },
  pantanal: {
    id: 'pantanal', num: 5, title: 'Pantanal: Estrada Alagada', tag: 'ALAGADOS 3D • CAPIVARAS & TUIUIÚS',
    coords: '17°39′S • 57°26′O', cover: '/images/maps/capa_pantanal.jpg', unlockScore: 6000, unlockHint: 'Alcance 6.000 pontos em uma corrida',
    seed: 4404, road: 'dirt', roadTint: 0xc7a06c, shoulder: 'mud', curb: 0x6a4a2a, ground: 0x4fae5a, ground2: 0x3f9c4a,
    zenith: 0x2a86e2, mid: 0x86c9f2, horizon: 0xe4f6ee, fogColor: 0xcdebe0, fogNear: 65, fogFar: 270,
    sunColor: 0xfff0c8, sunIntensity: 1.5, sunPos: [20, 56, -50], hemiSky: 0xe6fbff, hemiGround: 0x4a8a50, hemiIntensity: 1.08,
    rimColor: 0xc8f2ff, rimIntensity: 0.55, cloudWarm: 0.1, cloudCover: 0.85, sunDisc: 0.8,
    ridges: [
      { z: -240, height: 30, color: 0x6aa48a, amp: 8, freq: 0.03, y: -4 },
      { z: -330, height: 70, color: 0x7fb3a6, amp: 24, freq: 0.01, flat: 0.25, y: -8 },
    ],
    ambience: 'wetland', segWeights: [2.6, 0.5, 3, 2.2, 1.2],
    features: ['Água nas laterais', 'Capivaras cruzando', 'Tuiuiús', 'Pontes de madeira', 'Jacarés'],
  },
  lencois: {
    id: 'lencois', num: 6, title: 'Lençóis Maranhenses', tag: 'DUNAS 3D • LAGOAS AZUIS',
    coords: '02°29′S • 43°07′O', cover: '/images/maps/capa_lencois.jpg', unlockScore: 9000, unlockHint: 'Alcance 9.000 pontos em uma corrida',
    seed: 5505, road: 'sand', roadTint: 0xf1e6c8, shoulder: 'sand', curb: 0xe8dbb4, ground: 0xf6efd8, ground2: 0xeadfc0,
    zenith: 0x1f86e8, mid: 0x74c4f6, horizon: 0xe6f6ff, fogColor: 0xd8eef8, fogNear: 70, fogFar: 300,
    sunColor: 0xfffbea, sunIntensity: 1.65, sunPos: [-24, 66, -36], hemiSky: 0xf0fbff, hemiGround: 0xd9caa0, hemiIntensity: 1.12,
    rimColor: 0xfff2cf, rimIntensity: 0.5, cloudWarm: 0.0, cloudCover: 0.6, sunDisc: 0.7,
    ridges: [
      { z: -170, height: 22, color: 0xf2ead2, amp: 10, freq: 0.03, y: -3 },
      { z: -250, height: 38, color: 0xe9e0c8, amp: 14, freq: 0.02, y: -5 },
      { z: -340, height: 54, color: 0xd9e0dc, amp: 18, freq: 0.012, y: -7 },
    ],
    ambience: 'dunes', segWeights: [2.4, 0.2, 3.2, 1.6, 1.4],
    features: ['Dunas brancas', 'Lagoas azuis', 'Restinga', 'Reflexos solares', 'Trilha de areia'],
  },
  cerrado: {
    id: 'cerrado', num: 7, title: 'Cerrado: Chapadas e Veredas', tag: 'CHAPADAS 3D • BURITIS & CACHOEIRAS',
    coords: '14°08′S • 47°31′O', cover: '/images/maps/capa_cerrado.jpg', unlockScore: 13000, unlockHint: 'Alcance 13.000 pontos em uma corrida',
    seed: 6606, road: 'redclay', roadTint: 0xcf8a52, shoulder: 'redsoil', curb: 0x8a5a30, ground: 0xc8a850, ground2: 0x9aa84a,
    zenith: 0x3a8de0, mid: 0x8cc6f0, horizon: 0xf8ecd0, fogColor: 0xeedcb0, fogNear: 65, fogFar: 280,
    sunColor: 0xffecc0, sunIntensity: 1.5, sunPos: [30, 50, -44], hemiSky: 0xfff4d8, hemiGround: 0x9a8040, hemiIntensity: 1.0,
    rimColor: 0xffd890, rimIntensity: 0.6, cloudWarm: 0.25, cloudCover: 0.7, sunDisc: 1.0,
    ridges: [
      { z: -180, height: 34, color: 0xb88c50, amp: 8, freq: 0.03, flat: 0.55, y: -4 },
      { z: -260, height: 78, color: 0xc4905a, amp: 12, freq: 0.012, flat: 0.9, y: -8 },
      { z: -350, height: 120, color: 0xd0a070, amp: 14, freq: 0.008, flat: 0.95, y: -12 },
    ],
    ambience: 'cerrado', segWeights: [3, 1, 2.6, 1.4, 1.2],
    features: ['Chapadas gigantes', 'Buritis', 'Cachoeiras', 'Árvores retorcidas', 'Veredas'],
  },
  minas: {
    id: 'minas', num: 8, title: 'Minas Gerais: Estrada Colonial', tag: 'OURO PRETO 3D • IGREJAS & CASARIOS',
    coords: '20°23′S • 43°30′O', cover: '/images/maps/capa_minas.jpg', unlockScore: 18000, unlockHint: 'Alcance 18.000 pontos em uma corrida',
    seed: 7707, road: 'cobble', roadTint: 0xb8a78e, shoulder: 'paving', curb: 0x8a8070, ground: 0x5fa04a, ground2: 0x4a8c3e,
    zenith: 0x3b88de, mid: 0x93c8ee, horizon: 0xf2f0e2, fogColor: 0xd8e6dc, fogNear: 60, fogFar: 250,
    sunColor: 0xfff0d0, sunIntensity: 1.45, sunPos: [-26, 54, -40], hemiSky: 0xeaf4ff, hemiGround: 0x6a8a50, hemiIntensity: 1.05,
    rimColor: 0xffe0b0, rimIntensity: 0.55, cloudWarm: 0.12, cloudCover: 0.75, sunDisc: 0.6,
    ridges: [
      { z: -180, height: 44, color: 0x5a9a62, amp: 14, freq: 0.022, y: -5 },
      { z: -250, height: 70, color: 0x6fa57c, amp: 20, freq: 0.014, y: -8 },
      { z: -330, height: 96, color: 0x8ab8a0, amp: 26, freq: 0.009, y: -10 },
    ],
    ambience: 'colonial', segWeights: [2.6, 2.4, 2.4, 1.2, 1.2],
    features: ['Casarões coloridos', 'Igrejas barrocas', 'Ruas de pedra', 'Pontes antigas', 'Montanhas verdes'],
  },
  floripa: {
    id: 'floripa', num: 9, title: 'Florianópolis: Estrada Litorânea', tag: 'ILHA DA MAGIA 3D • MAR & MORROS',
    coords: '27°35′S • 48°32′O', cover: '/images/maps/capa_floripa.jpg', unlockScore: 24000, unlockHint: 'Alcance 24.000 pontos em uma corrida',
    seed: 8808, road: 'asphalt', roadTint: 0xc2c4c8, shoulder: 'sand', curb: 0xe6e0d0, ground: 0xe9dcae, ground2: 0x6aae5a,
    zenith: 0x1e88ea, mid: 0x6cc4f8, horizon: 0xe2f6ff, fogColor: 0xcfeaf6, fogNear: 65, fogFar: 285,
    sunColor: 0xfff6dc, sunIntensity: 1.55, sunPos: [28, 60, -44], hemiSky: 0xe8f8ff, hemiGround: 0xcfc08a, hemiIntensity: 1.1,
    rimColor: 0xd6f1ff, rimIntensity: 0.55, cloudWarm: 0.05, cloudCover: 0.7, sunDisc: 0.7,
    ridges: [
      { z: -190, height: 56, color: 0x3c8a5a, amp: 20, freq: 0.02, y: -6 },
      { z: -270, height: 82, color: 0x58a078, amp: 26, freq: 0.012, y: -8 },
      { z: -350, height: 100, color: 0x86bca4, amp: 30, freq: 0.008, y: -10 },
    ],
    ambience: 'coast', segWeights: [2.6, 2.2, 2.6, 1.2, 1.4],
    features: ['Mar e morros', 'Lagoas', 'Barcos', 'Casas de praia', 'Pontes'],
  },
  pampa: {
    id: 'pampa', num: 10, title: 'Pampa Gaúcho: Campos do Sul', tag: 'COXILHAS 3D • PÔR DO SOL DOURADO',
    coords: '30°02′S • 53°48′O', cover: '/images/maps/capa_pampa.jpg', unlockScore: 31000, unlockHint: 'Alcance 31.000 pontos em uma corrida',
    seed: 9909, road: 'redclay', roadTint: 0xc98a58, shoulder: 'grass', curb: 0x7a5a38, ground: 0x6fb84a, ground2: 0x58a040,
    zenith: 0x3a78d0, mid: 0xf0b890, horizon: 0xffd6a0, fogColor: 0xf2c898, fogNear: 60, fogFar: 270,
    sunColor: 0xffc070, sunIntensity: 1.6, sunPos: [-34, 24, -56], hemiSky: 0xffe6c0, hemiGround: 0x5a8a3a, hemiIntensity: 1.0,
    rimColor: 0xffb060, rimIntensity: 0.85, cloudWarm: 0.8, cloudCover: 0.6, sunDisc: 2.0,
    ridges: [
      { z: -190, height: 24, color: 0x5a9a48, amp: 10, freq: 0.02, y: -3 },
      { z: -260, height: 46, color: 0x6e9e6a, amp: 16, freq: 0.012, y: -6 },
      { z: -340, height: 70, color: 0x9a9ab4, amp: 22, freq: 0.008, y: -8 },
    ],
    ambience: 'pampa', segWeights: [2.6, 1.6, 2.6, 1.4, 1.2],
    features: ['Coxilhas', 'Cercas & galpões', 'Tratores', 'Açudes', 'Sol dourado'],
  },
};

/** Ordem dos 10 cartões do menu (respeita a estrutura atual: 2 liberados + 8 em progressão). */
export const MENU_ORDER: Array<BrasilMapId | 'praia'> = [
  'amazonia', 'praia', 'sertao', 'saopaulo', 'pantanal', 'lencois', 'cerrado', 'minas', 'floripa', 'pampa',
];

export const isBrasilMapId = (id: string | null | undefined): id is BrasilMapId =>
  !!id && Object.prototype.hasOwnProperty.call(BRASIL_MAPS, id);

export const getBrasilMap = (id: string): BrasilMapConfig | null =>
  isBrasilMapId(id) ? BRASIL_MAPS[id] : null;

/** Mapa liberado? Usa apenas stats.maiorPontuacao já existente + liberação do modo infinito. */
export function isBrasilMapUnlocked(id: string, bestScore: number, unlockAll: boolean): boolean {
  if (id === 'praia' || id === 'favela') return true;
  const cfg = getBrasilMap(id);
  if (!cfg) return false;
  if (unlockAll) return true;
  try {
    if (localStorage.getItem('caramelo_unlock_all_maps') === '1') return true;
  } catch {
    /* ignore */
  }
  return bestScore >= cfg.unlockScore;
}
