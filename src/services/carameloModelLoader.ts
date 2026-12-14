import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { initMeshSimplifier, simplifyIndexedAttributesInPlace } from '../game/meshSimplifier';
import {
  JOINT_CHEST,
  JOINT_FL_ARM,
  JOINT_FL_FOREARM,
  JOINT_FL_HAND,
  JOINT_FL_SHOULDER,
  JOINT_FR_ARM,
  JOINT_FR_FOREARM,
  JOINT_FR_HAND,
  JOINT_FR_SHOULDER,
  JOINT_HEAD,
  JOINT_HIPS,
  JOINT_HL_FOOT,
  JOINT_HL_LEG,
  JOINT_HL_UPLEG,
  JOINT_HR_FOOT,
  JOINT_HR_LEG,
  JOINT_HR_UPLEG,
  JOINT_NECK,
  JOINT_SPINE_LOWER,
  JOINT_SPINE_MID,
  JOINT_TAIL0,
  JOINT_TAIL1,
  applySadSittingPose,
  applyWorldDeltaToRetargetBone,
  createCarameloRetargetScratch,
  evaluateBlendedLocomotionPose,
  resolveCarameloRigMap,
  type RetargetRigBone,
} from './carameloRigRetargeter';

const carameloOutlineGeoCache = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();

function getSimplifiedCarameloOutlineGeo(srcGeo: THREE.BufferGeometry): THREE.BufferGeometry {
  // Mantém a mesma topologia do corpo para o contorno BackSide acompanhar dobras côncavas sem vazar traços pretos internos.
  return srcGeo;
}

export type PlayMode = 'moto' | 'caramelo';

export interface CarameloSpec {
  id: string;
  name: string;
  subtitle: string;
  glbPath: string;
  price: number;
  rarity: 'Comum' | 'Especial' | 'Lendária' | 'Mítica';
  primaryColor: string;
  accentColor: string;
  speedPct: number;
  agilityPct: number;
  staminaPct: number;
  description: string;
}

export const CARAMELO_CATALOG: CarameloSpec[] = [
  {
    id: 'caramelo_default',
    name: 'Caramelo Raiz',
    subtitle: 'Clássico da Quebrada',
    glbPath: '/models/caramelo/caramelo_default.glb',
    price: 0,
    rarity: 'Comum',
    primaryColor: '#d97706',
    accentColor: '#fbbf24',
    speedPct: 76,
    agilityPct: 82,
    staminaPct: 84,
    description: 'O patrimônio brasileiro das calçadas! Corre atrás de qualquer moto sem cansar.',
  },
  {
    id: 'caramelo_style',
    name: 'Caramelo Chavoso',
    subtitle: 'Estilo & Juliete',
    glbPath: '/models/caramelo/caramelo_style.glb',
    price: 28000,
    rarity: 'Especial',
    primaryColor: '#f59e0b',
    accentColor: '#38bdf8',
    speedPct: 82,
    agilityPct: 88,
    staminaPct: 86,
    description: 'Na régua máxima da Vila Tropical! Desvia de ônibus no puro estilo.',
  },
  {
    id: 'caramelo_praia',
    name: 'Caramelo Praiano',
    subtitle: 'Sol & Calçadão',
    glbPath: '/models/caramelo/caramelo_praia.glb',
    price: 55000,
    rarity: 'Especial',
    primaryColor: '#0ea5e9',
    accentColor: '#fde047',
    speedPct: 85,
    agilityPct: 90,
    staminaPct: 88,
    description: 'Direto da orla carioca! Passada leve, rápida e cheia de gingado.',
  },
  {
    id: 'caramelo_skin1',
    name: 'Caramelo Ouro',
    subtitle: 'Pelagem Dourada',
    glbPath: '/models/caramelo/caramelo_skin1.glb',
    price: 115000,
    rarity: 'Lendária',
    primaryColor: '#eab308',
    accentColor: '#fef08a',
    speedPct: 89,
    agilityPct: 92,
    staminaPct: 91,
    description: 'Brilho dourado reluzente no asfalto! Ímã natural de notas na avenida.',
  },
  {
    id: 'caramelo_samurai',
    name: 'Caramelo Samurai',
    subtitle: 'Reflexo Ninja',
    glbPath: '/models/caramelo/caramelo_samurai.glb',
    price: 155000,
    rarity: 'Lendária',
    primaryColor: '#dc2626',
    accentColor: '#fbbf24',
    speedPct: 93,
    agilityPct: 95,
    staminaPct: 93,
    description: 'Foco total olhando pra frente! Corta o trânsito pesado com precisão cirúrgica.',
  },
  {
    id: 'caramelo_novo1',
    name: 'Caramelo Fera Blindado',
    subtitle: 'Armadura & Mordida Brutal',
    glbPath: '/models/caramelo/caramelo_novo1.fbx',
    price: 190000,
    rarity: 'Lendária',
    primaryColor: '#b45309',
    accentColor: '#fbbf24',
    speedPct: 98,
    agilityPct: 96,
    staminaPct: 99,
    description: 'Armadura pesada forjada nas oficinas da quebrada! Força pura nas 3 faixas.',
  },
  {
    id: 'caramelo_cyber',
    name: 'Caramelo Cyber Robô',
    subtitle: 'Turbo Noturno & Drones',
    glbPath: '/models/caramelo/caramelo_cyber.glb',
    price: 215000,
    rarity: 'Mítica',
    primaryColor: '#06b6d4',
    accentColor: '#a855f7',
    speedPct: 96,
    agilityPct: 97,
    staminaPct: 96,
    description: 'Feito para brilhar sob as estrelas e a Aurora Boreal nas noites da Vila!',
  },
  {
    id: 'caramelo_skin2',
    name: 'Caramelo Supremo Alfa',
    subtitle: 'Lenda da Vila',
    glbPath: '/models/caramelo/caramelo_skin2.glb',
    price: 240000,
    rarity: 'Mítica',
    primaryColor: '#f97316',
    accentColor: '#fef08a',
    speedPct: 100,
    agilityPct: 99,
    staminaPct: 100,
    description: 'O líder absoluto da matilha! Arrancada explosiva nas 3 pistas.',
  },
  {
    id: 'caramelo_diabo',
    name: 'Caramelo do Mau',
    subtitle: 'Guardião das Chamas',
    glbPath: '/models/caramelo/caramelo_diabo.glb?v=2',
    price: 250000,
    rarity: 'Lendária',
    primaryColor: '#dc2626',
    accentColor: '#f97316',
    speedPct: 100,
    agilityPct: 100,
    staminaPct: 100,
    description: 'A forma flamejante do Caramelo no Modo Extremo! Chifres, asas escarlates e velocidade máxima nas pistas.',
  },
  {
    id: 'caramelo_novo2',
    name: 'Caramelo Fênix Místico',
    subtitle: 'Lenda & Asas de Fogo',
    glbPath: '/models/caramelo/caramelo_novo2.fbx',
    price: 320000,
    rarity: 'Mítica',
    primaryColor: '#7c3aed',
    accentColor: '#38bdf8',
    speedPct: 100,
    agilityPct: 98,
    staminaPct: 100,
    description: 'Espírito lendário que protege as noites da Vila Tropical! Velocidade de raio nas curvas.',
  },
  {
    id: 'caramelo_super',
    name: 'Super Caramelo',
    subtitle: 'Visão Laser & Capa',
    glbPath: '/models/caramelo/caramelo_super.glb',
    price: 360000,
    rarity: 'Mítica',
    primaryColor: '#dc2626',
    accentColor: '#38bdf8',
    speedPct: 100,
    agilityPct: 99,
    staminaPct: 100,
    description: 'O herói máximo da Vila! Não pula na mordida — dispara raios laser vermelhos pelos olhos direto no alvo ou no asfalto!',
  },
  {
    id: 'caramelo_diabo_abissal',
    name: 'Caramelo Brasa Negra',
    subtitle: 'Obsidiana & Partículas Pretas',
    glbPath: '/models/caramelo/caramelo_diabo.glb?v=2',
    price: 295000,
    rarity: 'Mítica',
    primaryColor: '#09090b',
    accentColor: '#ef4444',
    speedPct: 100,
    agilityPct: 100,
    staminaPct: 100,
    description: 'Edição sombria em obsidiana vulcânica do Caramelo do Mau, envolto em partículas pretas de fuligem e chamas rubras.',
  },
];

export function isDiaboCarameloId(id?: string | null): boolean {
  return Boolean(id && id.startsWith('caramelo_diabo'));
}

const EQUIPPED_CARAMELO_KEY = 'caramelo_equipped_dog_v1';
const UNLOCKED_CARAMELOS_KEY = 'caramelo_unlocked_dogs_v1';
const PLAY_MODE_KEY = 'caramelo_play_mode_v1';

export function getCarameloSpecById(id?: string): CarameloSpec {
  if (!id) return CARAMELO_CATALOG[0];
  const resolvedId = id === 'caramelo_diabo_ouro' ? 'caramelo_diabo_abissal' : id;
  return CARAMELO_CATALOG.find((c) => c.id === resolvedId) || CARAMELO_CATALOG[0];
}

export function getSavedEquippedCarameloId(): string {
  try {
    const v = localStorage.getItem(EQUIPPED_CARAMELO_KEY);
    const resolved = v === 'caramelo_diabo_ouro' ? 'caramelo_diabo_abissal' : v;
    if (resolved && CARAMELO_CATALOG.some((c) => c.id === resolved)) return resolved;
  } catch {}
  return CARAMELO_CATALOG[0].id;
}

export function saveEquippedCarameloId(id: string): void {
  try {
    const resolved = id === 'caramelo_diabo_ouro' ? 'caramelo_diabo_abissal' : id;
    localStorage.setItem(EQUIPPED_CARAMELO_KEY, resolved);
  } catch {}
}

export function getUnlockedCarameloIds(): string[] {
  try {
    const raw = localStorage.getItem(UNLOCKED_CARAMELOS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const cleaned = parsed.map((x) =>
          x === 'caramelo_diabo_ouro' ? 'caramelo_diabo_abissal' : x
        );
        return Array.from(new Set(['caramelo_default', ...cleaned]));
      }
    }
  } catch {}
  return ['caramelo_default'];
}

export function saveUnlockedCarameloIds(ids: string[]): void {
  try {
    localStorage.setItem(
      UNLOCKED_CARAMELOS_KEY,
      JSON.stringify(Array.from(new Set(['caramelo_default', ...ids])))
    );
  } catch {}
}

export function getSavedPlayMode(): PlayMode {
  try {
    const v = localStorage.getItem(PLAY_MODE_KEY);
    if (v === 'caramelo' || v === 'moto') return v;
  } catch {}
  return 'caramelo';
}

export function savePlayMode(mode: PlayMode): void {
  try {
    localStorage.setItem(PLAY_MODE_KEY, mode);
  } catch {}
}

export type CarameloAttackVariant = 'snap_bite' | 'spin_whip' | 'alpha_pounce';
export type CarameloFireBreathPhase = 'idle' | 'charge' | 'blast' | 'dissipate';

export interface CarameloInstance {
  spec: CarameloSpec;
  root: THREE.Group;
  mixer: THREE.AnimationMixer | null;
  triggerBonePuff: () => void;
  triggerBiteChomp: (variant?: CarameloAttackVariant) => void;
  setBitePrepFactor: (factor: number) => void;
  setFireBreathState: (
    phase: CarameloFireBreathPhase,
    progress01: number,
    targetWorldPos?: THREE.Vector3
  ) => void;
  setEyeLaserState: (
    phase: CarameloFireBreathPhase,
    progress01: number,
    targetWorldPos?: THREE.Vector3
  ) => void;
  setDefeatPose: (factor01: number) => void;
  setSadSitPose: (factor01: number) => void;
  setMudLevel?: (level01: number) => void;
  triggerLandingDip: (strength?: number) => void;
  update: (
    dt: number,
    speedMs: number,
    steerLean?: number,
    jumpY?: number,
    isRolling?: boolean
  ) => void;
  dispose: () => void;
}

interface CachedCarameloAsset {
  scene: THREE.Group;
}

const glbAssetCache = new Map<string, CachedCarameloAsset>();
const glbLoadingPromises = new Map<string, Promise<CachedCarameloAsset>>();
let sharedCarameloGradientMap: THREE.DataTexture | null = null;

// ============================================================================
// MOTOR BIOMECÂNICO DE GALOPE QUADRÚPEDE (Quadruped Run Cycle — 14 Frames)
// Baseado na referência clássica de locomoção canina (Pelvis Power Base):
// - Galope rotativo/transverso coordenado nas 4 patas (FL, FR, HL, HR)
// - Dianteiras: extensão frontal -> contato amortecido -> tração -> flexão recolhida
// - Traseiras: recolhimento profundo sob o abdômen -> apoio -> impulsão explosiva
// - Fase real de suspensão aérea com as 4 patas fora do chão (frames 10–11)
// - Sincronização de coluna, pelve, peito, pescoço, cabeça e cauda
// - Interpolação cíclica Catmull-Rom C¹ contínua (zero salto entre primeiro e último frame)
// - Garantia estrita de contato com o solo (patas nunca atravessam o chão)
// ============================================================================

interface SagittalRigBone {
  bone: THREE.Object3D;
  bindQuat: THREE.Quaternion;
  sagittalAxis: THREE.Vector3; // Eixo +X do mundo (plano sagital YZ) no espaço local do osso
  verticalAxis: THREE.Vector3; // Eixo +Y do mundo (guinada lateral) no espaço local do osso
}

// 8 nós de controle cíclicos (double-suspension gallop canino) em p ∈ [0, 1) para a Pata Dianteira:
// [Shoulder, Arm (Úmero), ForeArm (Rádio/Cotovelo), Hand (Carpo/Pata)]
const FORELEG_SPLINE_KEYS: readonly [number, number, number, number][] = [
  [0.06, 0.14, -0.38, -0.20],  // k=0 (p=0.000): Desdobramento inicial preparando extensão máxima
  [0.28, 0.48, 0.08, -0.08],   // k=1 (p=0.125): Extensão aérea máxima (alcance longo para frente!)
  [0.16, 0.24, 0.04, 0.20],    // k=2 (p=0.250): Contato firme e recepção da pata dianteira no asfalto
  [-0.08, -0.12, -0.02, 0.16], // k=3 (p=0.375): Passagem rápida do peito sobre o apoio dianteiro
  [-0.26, -0.44, -0.14, -0.22],// k=4 (p=0.500): Impulso forte empurrando o solo para trás
  [-0.16, -0.24, -0.72, -0.44],// k=5 (p=0.625): Recolhimento fechado sob o tórax no salto agrupado
  [-0.02, -0.02, -0.66, -0.36],// k=6 (p=0.750): Transição no ar pronto para lançar a passada
  [0.16, 0.28, -0.24, -0.14],  // k=7 (p=0.875): Lançamento fluido da pata à frente
];

// 8 nós de controle cíclicos (double-suspension gallop canino) em p ∈ [0, 1) para a Pata Traseira:
// [UpLeg (Quadril/Fêmur), Leg (Joelho/Tíbia), Foot (Jarrete/Pata)]
const HINDLEG_SPLINE_KEYS: readonly [number, number, number][] = [
  [0.46, -0.52, 0.36],  // k=0 (p=0.000): Avanço veloz trazendo a pata sob o abdômen
  [0.60, -0.44, 0.30],  // k=1 (p=0.125): Agrupamento máximo (joelhos dobrados prontos para impulsionar)
  [0.38, -0.14, 0.14],  // k=2 (p=0.250): Apoio traseiro firme ganhando tração no asfalto
  [-0.10, -0.06, 0.06], // k=3 (p=0.375): Carga explosiva abrindo o quadril
  [-0.48, 0.22, -0.28], // k=4 (p=0.500): Coice potente empurrando o chão para trás!
  [-0.60, 0.24, -0.36], // k=5 (p=0.625): Suspensão aérea máxima com patas traseiras totalmente estendidas
  [-0.36, -0.22, -0.16],// k=6 (p=0.750): Início do recolhimento pós-impulso no ar
  [0.12, -0.56, 0.26],  // k=7 (p=0.875): Retorno rápido e fluido para novo ciclo
];

function evalPeriodicCatmullRom(
  v0: number,
  v1: number,
  v2: number,
  v3: number,
  t: number
): number {
  const t2 = t * t;
  const t3 = t2 * t;
  return (
    0.5 *
    (2 * v1 +
      (-v0 + v2) * t +
      (2 * v0 - 5 * v1 + 4 * v2 - v3) * t2 +
      (-v0 + 3 * v1 - 3 * v2 + v3) * t3)
  );
}

const _foreOut: [number, number, number, number] = [0, 0, 0, 0];
function sampleForelegAngles(phase: number): [number, number, number, number] {
  const n = FORELEG_SPLINE_KEYS.length; // 6
  const wrapped = ((phase % 1) + 1) % 1;
  const scaled = wrapped * n;
  const idx1 = Math.floor(scaled) % n;
  const frac = scaled - Math.floor(scaled);
  const idx0 = (idx1 + n - 1) % n;
  const idx2 = (idx1 + 1) % n;
  const idx3 = (idx1 + 2) % n;

  const k0 = FORELEG_SPLINE_KEYS[idx0];
  const k1 = FORELEG_SPLINE_KEYS[idx1];
  const k2 = FORELEG_SPLINE_KEYS[idx2];
  const k3 = FORELEG_SPLINE_KEYS[idx3];

  for (let c = 0; c < 4; c++) {
    _foreOut[c] = evalPeriodicCatmullRom(k0[c], k1[c], k2[c], k3[c], frac);
  }
  return _foreOut;
}

const _hindOut: [number, number, number] = [0, 0, 0];
function sampleHindlegAngles(phase: number): [number, number, number] {
  const n = HINDLEG_SPLINE_KEYS.length; // 6
  const wrapped = ((phase % 1) + 1) % 1;
  const scaled = wrapped * n;
  const idx1 = Math.floor(scaled) % n;
  const frac = scaled - Math.floor(scaled);
  const idx0 = (idx1 + n - 1) % n;
  const idx2 = (idx1 + 1) % n;
  const idx3 = (idx1 + 2) % n;

  const k0 = HINDLEG_SPLINE_KEYS[idx0];
  const k1 = HINDLEG_SPLINE_KEYS[idx1];
  const k2 = HINDLEG_SPLINE_KEYS[idx2];
  const k3 = HINDLEG_SPLINE_KEYS[idx3];

  for (let c = 0; c < 3; c++) {
    _hindOut[c] = evalPeriodicCatmullRom(k0[c], k1[c], k2[c], k3[c], frac);
  }
  return _hindOut;
}

// Objetos scratch reutilizáveis sem GC no loop de animação
const _qSagittal = new THREE.Quaternion();
const _qVertical = new THREE.Quaternion();
const _qCombinedA = new THREE.Quaternion();
const _qCombinedB = new THREE.Quaternion();
const _pawWorldVec = new THREE.Vector3();
const _tempEyePos = new THREE.Vector3();
const _tempTearPos = new THREE.Vector3();

let _cachedAnimeRedFlareTexture: THREE.CanvasTexture | null = null;
function getAnimeRedFlareTexture(): THREE.CanvasTexture {
  if (_cachedAnimeRedFlareTexture) return _cachedAnimeRedFlareTexture;
  if (typeof document === 'undefined') return new THREE.CanvasTexture({} as any);

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) return new THREE.CanvasTexture(canvas);

  const cx = 256;
  const cy = 128;

  // 1. Long Anamorphic Horizontal Laser Streak (vermelho rubi com núcleo branco puro)
  const gradStreak = ctx.createLinearGradient(0, cy, 512, cy);
  gradStreak.addColorStop(0.0, 'rgba(255, 0, 30, 0.0)');
  gradStreak.addColorStop(0.22, 'rgba(255, 0, 50, 0.18)');
  gradStreak.addColorStop(0.40, 'rgba(255, 20, 60, 0.72)');
  gradStreak.addColorStop(0.47, 'rgba(255, 140, 170, 0.95)');
  gradStreak.addColorStop(0.50, 'rgba(255, 255, 255, 1.0)');
  gradStreak.addColorStop(0.53, 'rgba(255, 140, 170, 0.95)');
  gradStreak.addColorStop(0.60, 'rgba(255, 20, 60, 0.72)');
  gradStreak.addColorStop(0.78, 'rgba(255, 0, 50, 0.18)');
  gradStreak.addColorStop(1.0, 'rgba(255, 0, 30, 0.0)');

  ctx.fillStyle = gradStreak;
  ctx.beginPath();
  ctx.moveTo(0, cy);
  ctx.bezierCurveTo(180, cy - 8, 332, cy - 8, 512, cy);
  ctx.bezierCurveTo(332, cy + 8, 180, cy + 8, 0, cy);
  ctx.closePath();
  ctx.fill();

  // Linha central ultra-fina super branca no núcleo do feixe
  ctx.fillStyle = 'rgba(255, 255, 255, 0.95)';
  ctx.fillRect(180, cy - 1.5, 152, 3.0);

  // 2. Feixe óptico vertical (cruz ótica anamórfica)
  const gradCross = ctx.createLinearGradient(cx, 16, cx, 240);
  gradCross.addColorStop(0.0, 'rgba(255, 0, 30, 0.0)');
  gradCross.addColorStop(0.35, 'rgba(255, 10, 50, 0.45)');
  gradCross.addColorStop(0.48, 'rgba(255, 180, 200, 0.9)');
  gradCross.addColorStop(0.50, 'rgba(255, 255, 255, 1.0)');
  gradCross.addColorStop(0.52, 'rgba(255, 180, 200, 0.9)');
  gradCross.addColorStop(0.65, 'rgba(255, 10, 50, 0.45)');
  gradCross.addColorStop(1.0, 'rgba(255, 0, 30, 0.0)');

  ctx.fillStyle = gradCross;
  ctx.beginPath();
  ctx.moveTo(cx, 16);
  ctx.bezierCurveTo(cx - 6, 80, cx - 6, 176, cx, 240);
  ctx.bezierCurveTo(cx + 6, 176, cx + 6, 80, cx, 16);
  ctx.closePath();
  ctx.fill();

  // 3. Brilho radial central intenso (hotspot diamante branco + aura vermelha incandescente)
  const radGlow = ctx.createRadialGradient(cx, cy, 0, cx, cy, 110);
  radGlow.addColorStop(0.0, 'rgba(255, 255, 255, 1.0)');
  radGlow.addColorStop(0.08, 'rgba(255, 240, 245, 0.98)');
  radGlow.addColorStop(0.22, 'rgba(255, 20, 60, 0.85)');
  radGlow.addColorStop(0.45, 'rgba(220, 0, 40, 0.45)');
  radGlow.addColorStop(0.75, 'rgba(180, 0, 25, 0.12)');
  radGlow.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');

  ctx.fillStyle = radGlow;
  ctx.beginPath();
  ctx.arc(cx, cy, 110, 0, Math.PI * 2);
  ctx.fill();

  // 4. Fantasma anamórfico secundário suave à direita
  const ghostGlow = ctx.createRadialGradient(cx + 95, cy, 0, cx + 95, cy, 26);
  ghostGlow.addColorStop(0.0, 'rgba(255, 30, 70, 0.38)');
  ghostGlow.addColorStop(0.6, 'rgba(220, 0, 40, 0.14)');
  ghostGlow.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
  ctx.fillStyle = ghostGlow;
  ctx.beginPath();
  ctx.arc(cx + 95, cy, 26, 0, Math.PI * 2);
  ctx.fill();

  _cachedAnimeRedFlareTexture = new THREE.CanvasTexture(canvas);
  return _cachedAnimeRedFlareTexture;
}

let _cachedSuperCapeTexture: THREE.CanvasTexture | null = null;
function getSuperCapeTexture(): THREE.CanvasTexture {
  if (_cachedSuperCapeTexture) return _cachedSuperCapeTexture;
  if (typeof document === 'undefined') return new THREE.CanvasTexture({} as any);

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (!ctx) return new THREE.CanvasTexture(canvas);

  // 1. Fundo Preto Acetinado com gradiente escuro profundo
  const grad = ctx.createLinearGradient(0, 0, 0, 512);
  grad.addColorStop(0.0, '#1c1917');
  grad.addColorStop(0.2, '#0c0a09');
  grad.addColorStop(0.5, '#09090b');
  grad.addColorStop(0.8, '#111827');
  grad.addColorStop(1.0, '#18181b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // 2. Borda Vermelha Cartoon Dupla nos 4 lados
  ctx.strokeStyle = '#dc2626';
  ctx.lineWidth = 28;
  ctx.strokeRect(14, 14, 484, 484);

  // Faixa interna de realce vermelho escarlate
  ctx.strokeStyle = '#ef4444';
  ctx.lineWidth = 10;
  ctx.strokeRect(34, 34, 444, 444);

  // Filete dourado sutil de nobreza heroica
  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 5;
  ctx.strokeRect(46, 46, 420, 420);

  // 3. Ícone de um Osso Cartoon Branco/Dourado Estilizado no Centro das Costas
  ctx.save();
  ctx.translate(256, 280); // Posicionado no centro das costas da capa

  ctx.shadowColor = 'rgba(0, 0, 0, 0.95)';
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 6;

  const drawBoneShape = (w: number, h: number, r: number) => {
    ctx.beginPath();
    const hw = w * 0.5;
    const hh = h * 0.5;
    // Barra central
    ctx.rect(-hw, -hh, w, h);
    // 4 nós nas extremidades do osso
    ctx.arc(-hw, -hh * 1.05, r, 0, Math.PI * 2);
    ctx.arc(-hw, hh * 1.05, r, 0, Math.PI * 2);
    ctx.arc(hw, -hh * 1.05, r, 0, Math.PI * 2);
    ctx.arc(hw, hh * 1.05, r, 0, Math.PI * 2);
    ctx.closePath();
  };

  // Contorno preto cartoon espesso
  ctx.fillStyle = '#050505';
  drawBoneShape(184, 56, 42);
  ctx.fill();

  // Borda vermelha cartoon
  ctx.fillStyle = '#ef4444';
  drawBoneShape(170, 46, 36);
  ctx.fill();

  // Corpo branco com degradê suave de osso
  const boneGrad = ctx.createLinearGradient(0, -38, 0, 38);
  boneGrad.addColorStop(0.0, '#ffffff');
  boneGrad.addColorStop(0.65, '#fef9c3');
  boneGrad.addColorStop(1.0, '#fde047');
  ctx.fillStyle = boneGrad;
  drawBoneShape(152, 36, 30);
  ctx.fill();

  // Brilho estrela / reflexo specular cartoon no osso
  ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
  ctx.beginPath();
  ctx.ellipse(-26, -5, 34, 8, -0.16, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();

  _cachedSuperCapeTexture = new THREE.CanvasTexture(canvas);
  _cachedSuperCapeTexture.colorSpace = THREE.SRGBColorSpace;
  return _cachedSuperCapeTexture;
}

let _cachedSuperCapeLiningTexture: THREE.CanvasTexture | null = null;
function getSuperCapeLiningTexture(): THREE.CanvasTexture {
  if (_cachedSuperCapeLiningTexture) return _cachedSuperCapeLiningTexture;
  if (typeof document === 'undefined') return new THREE.CanvasTexture({} as any);

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  if (!ctx) return new THREE.CanvasTexture(canvas);

  // Forro vermelho vivo rubi para o interior da capa
  const grad = ctx.createRadialGradient(128, 128, 20, 128, 128, 140);
  grad.addColorStop(0.0, '#ef4444');
  grad.addColorStop(0.55, '#dc2626');
  grad.addColorStop(1.0, '#991b1b');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = '#f59e0b';
  ctx.lineWidth = 12;
  ctx.strokeRect(6, 6, 244, 244);

  _cachedSuperCapeLiningTexture = new THREE.CanvasTexture(canvas);
  _cachedSuperCapeLiningTexture.colorSpace = THREE.SRGBColorSpace;
  return _cachedSuperCapeLiningTexture;
}

function applySagittalBonePose(
  rb: SagittalRigBone | RetargetRigBone | null,
  sagittalAngle: number,
  yawAngle = 0
): void {
  if (!rb) return;
  const baseQ = 'bindLocalQuat' in rb ? rb.bindLocalQuat : rb.bindQuat;
  rb.bone.quaternion.copy(baseQ);
  if (Math.abs(sagittalAngle) > 1e-5) {
    _qSagittal.setFromAxisAngle(rb.sagittalAxis, sagittalAngle);
    rb.bone.quaternion.multiply(_qSagittal);
  }
  if (Math.abs(yawAngle) > 1e-5) {
    _qVertical.setFromAxisAngle(rb.verticalAxis, yawAngle);
    rb.bone.quaternion.multiply(_qVertical);
  }
}

function getCarameloCartoonGradientMap(): THREE.DataTexture {
  if (sharedCarameloGradientMap) return sharedCarameloGradientMap;
  const steps = [138, 194, 236, 255];
  const data = new Uint8Array(steps.length * 4);
  for (let i = 0; i < steps.length; i++) {
    const v = steps[i];
    data[i * 4 + 0] = v;
    data[i * 4 + 1] = v;
    data[i * 4 + 2] = v;
    data[i * 4 + 3] = 255;
  }
  const tex = new THREE.DataTexture(data, steps.length, 1, THREE.RGBAFormat);
  tex.minFilter = THREE.NearestFilter;
  tex.magFilter = THREE.NearestFilter;
  tex.generateMipmaps = false;
  tex.needsUpdate = true;
  sharedCarameloGradientMap = tex;
  return tex;
}

/**
 * Pré-calcula normais suavizadas espacialmente soldadas (sem quebras em costuras UV)
 * e fator de afilamento nas extremidades das patas para contorno cartoon 100% limpo sem manchas pretas!
 */
function ensureSmoothOutlineAttributes(geo: THREE.BufferGeometry): void {
  if (geo.userData?.smoothOutlinePrepared) return;
  const posAttr = geo.getAttribute('position');
  const normAttr = geo.getAttribute('normal');
  if (!posAttr || !normAttr) return;

  const count = posAttr.count;
  if (!geo.boundingBox) geo.computeBoundingBox();
  const minZ = geo.boundingBox ? geo.boundingBox.min.z : -0.10;
  const spanZ = geo.boundingBox ? Math.max(0.05, geo.boundingBox.max.z - minZ) : 0.70;

  const bucketMap = new Map<string, number>();
  const sumNx: number[] = [];
  const sumNy: number[] = [];
  const sumNz: number[] = [];
  const vertBucket = new Int32Array(count);

  for (let i = 0; i < count; i++) {
    const px = posAttr.getX(i);
    const py = posAttr.getY(i);
    const pz = posAttr.getZ(i);
    const key = `${Math.round(px * 5000)},${Math.round(py * 5000)},${Math.round(pz * 5000)}`;
    let bid = bucketMap.get(key);
    if (bid === undefined) {
      bid = sumNx.length;
      bucketMap.set(key, bid);
      sumNx.push(0);
      sumNy.push(0);
      sumNz.push(0);
    }
    sumNx[bid] += normAttr.getX(i);
    sumNy[bid] += normAttr.getY(i);
    sumNz[bid] += normAttr.getZ(i);
    vertBucket[i] = bid;
  }

  const outNormals = new Float32Array(count * 3);
  const outScale = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    const bid = vertBucket[i];
    let nx = sumNx[bid];
    let ny = sumNy[bid];
    let nz = sumNz[bid];
    const len = Math.hypot(nx, ny, nz);
    if (len > 1e-5) {
      nx /= len;
      ny /= len;
      nz /= len;
    } else {
      nx = 0;
      ny = 0;
      nz = 1;
    }
    outNormals[i * 3] = nx;
    outNormals[i * 3 + 1] = ny;
    outNormals[i * 3 + 2] = nz;

    // Afila suavemente a extrusão nos dígitos das patas (z próximo de minZ) para evitar auto-interseção
    const relZ = THREE.MathUtils.clamp((posAttr.getZ(i) - minZ) / (spanZ * 0.22), 0, 1);
    outScale[i] = 0.56 + 0.44 * (relZ * relZ * (3 - 2 * relZ));
  }

  geo.setAttribute('aOutlineNormal', new THREE.BufferAttribute(outNormals, 3));
  geo.setAttribute('aOutlineScale', new THREE.BufferAttribute(outScale, 1));
  geo.userData.smoothOutlinePrepared = true;
}

function createBlackOutlineMaterial(
  localExtrusion: number,
  useSmoothOutlineAttr = false,
  outlineColor = 0x050302,
  isOuro = false
): THREE.MeshBasicMaterial {
  const mat = new THREE.MeshBasicMaterial({
    color: outlineColor,
    side: THREE.BackSide,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });

  const extrudeStr = localExtrusion.toFixed(5);
  mat.customProgramCacheKey = () =>
    `caramelo_outline_${useSmoothOutlineAttr ? 's' : 'r'}_${extrudeStr}_${isOuro ? 'ouro' : 'std'}`;
  mat.onBeforeCompile = (shader) => {
    const varyings = isOuro ? `varying vec3 vOutWorldPos;\nvarying vec3 vOutNormal;\n` : '';
    if (useSmoothOutlineAttr) {
      shader.vertexShader =
        `attribute vec3 aOutlineNormal;\nattribute float aOutlineScale;\n${varyings}` +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
          #include <begin_vertex>
          vec3 safeN = length(aOutlineNormal) > 0.0001 ? normalize(aOutlineNormal) : vec3(0.0, 1.0, 0.0);
          transformed += safeN * (${extrudeStr} * aOutlineScale);
          ${isOuro ? 'vOutWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvOutNormal = normalize(mat3(modelMatrix) * safeN);\n' : ''}
          `
        );
    } else {
      shader.vertexShader =
        `${varyings}` +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
          #include <begin_vertex>
          vec3 safeN = length(normal) > 0.0001 ? normalize(normal) : vec3(0.0, 1.0, 0.0);
          transformed += safeN * ${extrudeStr};
          ${isOuro ? 'vOutWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvOutNormal = normalize(mat3(modelMatrix) * safeN);\n' : ''}
          `
        );
    }

    if (isOuro) {
      shader.fragmentShader =
        `varying vec3 vOutWorldPos;\nvarying vec3 vOutNormal;\n` +
        shader.fragmentShader.replace(
          '#include <dithering_fragment>',
          `
          #include <dithering_fragment>
          // Contorno meio alaranjado e amarelo cartoon reluzente
          vec3 colOrange = vec3(0.96, 0.42, 0.04);
          vec3 colYellow = vec3(0.99, 0.88, 0.22);
          float gradT = clamp((vOutNormal.y * 0.5 + 0.5) + sin(vOutWorldPos.y * 6.5) * 0.15, 0.0, 1.0);
          vec3 goldOutline = mix(colOrange, colYellow, gradT);
          gl_FragColor = vec4(goldOutline, 1.0);
          `
        );
    }
  };
  return mat;
}

async function loadCarameloAsset(spec: CarameloSpec): Promise<CachedCarameloAsset> {
  const cached = glbAssetCache.get(spec.id);
  if (cached) return cached;

  const pending = glbLoadingPromises.get(spec.id);
  if (pending) return pending;

  const promise = new Promise<CachedCarameloAsset>((resolve, reject) => {
    const isFbx = spec.glbPath.toLowerCase().includes('.fbx');
    if (isFbx) {
      const fbxLoader = new FBXLoader();
      const explicitTexUrl =
        spec.id === 'caramelo_novo1'
          ? '/models/caramelo/caramelo_novo1_tex.jpg'
          : spec.id === 'caramelo_novo2'
          ? '/models/caramelo/caramelo_novo2_tex.jpg'
          : null;

      const loadExplicitTex = (): Promise<THREE.Texture | null> => {
        if (!explicitTexUrl) return Promise.resolve(null);
        return new Promise((resTex) => {
          const texLoader = new THREE.TextureLoader();
          texLoader.load(
            explicitTexUrl,
            (tex) => {
              tex.colorSpace = THREE.SRGBColorSpace;
              tex.flipY = true;
              tex.needsUpdate = true;
              resTex(tex);
            },
            undefined,
            () => resTex(null)
          );
        });
      };

      fbxLoader.load(
        spec.glbPath,
        async (fbxGroup) => {
          const explicitTex = await loadExplicitTex();
          const imagePromises: Promise<void>[] = [];

          fbxGroup.traverse((child) => {
            if ((child as THREE.Mesh).isMesh) {
              const mesh = child as THREE.Mesh;
              const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
              for (const m of mats) {
                const std = m as THREE.MeshStandardMaterial;
                if (explicitTex) {
                  std.map = explicitTex;
                  std.needsUpdate = true;
                } else if (std?.map) {
                  std.map.colorSpace = THREE.SRGBColorSpace;
                  const img = std.map.image as HTMLImageElement | undefined;
                  if (img && !img.complete) {
                    imagePromises.push(
                      new Promise<void>((r) => {
                        img.addEventListener('load', () => r(), { once: true });
                        img.addEventListener('error', () => r(), { once: true });
                      })
                    );
                  }
                }
              }
            }
          });

          if (imagePromises.length > 0) {
            await Promise.race([
              Promise.all(imagePromises),
              new Promise<void>((resolve) => setTimeout(resolve, 4000)),
            ]);
          }

          fbxGroup.updateMatrixWorld(true);
          const asset: CachedCarameloAsset = {
            scene: fbxGroup,
          };
          glbAssetCache.set(spec.id, asset);
          glbLoadingPromises.delete(spec.id);
          resolve(asset);
        },
        undefined,
        (err) => {
          console.error(`[carameloModelLoader] Erro ao carregar FBX ${spec.glbPath}:`, err);
          glbLoadingPromises.delete(spec.id);
          reject(err);
        }
      );
    } else {
      const loader = new GLTFLoader();
      loader.setMeshoptDecoder(MeshoptDecoder);
      loader.load(
        spec.glbPath,
        (gltf) => {
          const asset: CachedCarameloAsset = {
            scene: gltf.scene,
          };
          glbAssetCache.set(spec.id, asset);
          glbLoadingPromises.delete(spec.id);
          resolve(asset);
        },
        undefined,
        (err) => {
          console.error(`[carameloModelLoader] Erro ao carregar ${spec.glbPath}:`, err);
          glbLoadingPromises.delete(spec.id);
          reject(err);
        }
      );
    }
  });

  glbLoadingPromises.set(spec.id, promise);
  return promise;
}

export async function createCarameloInstance(
  carameloId?: string,
  options?: { targetHeight?: number; castShadow?: boolean; receiveShadow?: boolean }
): Promise<CarameloInstance> {
  const spec = getCarameloSpecById(carameloId);
  const [asset] = await Promise.all([loadCarameloAsset(spec), initMeshSimplifier()]);

  const clonedModel = SkeletonUtils.clone(asset.scene) as THREE.Group;
  clonedModel.name = `CarameloMesh_${spec.id}`;

  const materialsToDispose: THREE.Material[] = [];
  const skinnedMeshes: THREE.SkinnedMesh[] = [];
  const staticMeshes: THREE.Mesh[] = [];
  const gradientMap = getCarameloCartoonGradientMap();
  const diaboWingUniforms = {
    uWingFlapAngle: { value: 0.0 },
  };
  const alfaWingUniforms = {
    uAlfaWingAngle: { value: 0.0 },
    uAlfaWingClock: { value: 0.0 },
  };
  const staticIdleUniforms = {
    uIdleTime: { value: 0.0 },
    uIdleWeight: { value: 1.0 },
    uRunPhase: { value: 0.0 },
    uRunWeight: { value: 0.0 },
  };
  const goldSparkleMeshes: Array<{
    mesh: THREE.Mesh;
    basePos: THREE.Vector3;
    phase: number;
    speed: number;
    rotSpeed: number;
    orbitRadius: number;
  }> = [];

  clonedModel.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const mesh = child as THREE.Mesh;
      mesh.castShadow = options?.castShadow ?? true;
      mesh.receiveShadow = options?.receiveShadow ?? true;
      mesh.frustumCulled = false;

      const std = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as THREE.MeshStandardMaterial;
      const baseColor = std?.color ? std.color.clone() : new THREE.Color(0xffffff);
      if (std?.map) {
        std.map.colorSpace = THREE.SRGBColorSpace;
        baseColor.setRGB(1.0, 1.0, 1.0);
      } else {
        const hsl = { h: 0, s: 0, l: 0 };
        baseColor.getHSL(hsl);
        baseColor.setHSL(hsl.h, Math.min(1, hsl.s * 1.2), Math.min(0.92, hsl.l * 1.12));
      }

      const isCyber = spec.id === 'caramelo_cyber';
      const isDiabo = isDiaboCarameloId(spec.id);
      const isDiaboAbissal = spec.id === 'caramelo_diabo_abissal';
      const isSupremoAlfa = spec.id === 'caramelo_skin2';
      const isOuro = spec.id === 'caramelo_skin1';
      const isFbxDog = spec.glbPath.toLowerCase().includes('.fbx');
      const resolvedToonColor = isOuro
        ? new THREE.Color(0xfef08a)
        : isDiaboAbissal
        ? baseColor.clone().multiplyScalar(0.18).lerp(new THREE.Color(0x0b0b10), 0.74)
        : isFbxDog
        ? new THREE.Color(1.24, 1.20, 1.15)
        : baseColor;
      const toonMat = new THREE.MeshToonMaterial({
        color: resolvedToonColor,
        map: std?.map || null,
        gradientMap,
        side: isDiabo ? THREE.DoubleSide : THREE.FrontSide,
        emissiveMap: isFbxDog ? std?.map || null : null,
        emissive: isCyber
          ? new THREE.Color(0x0284c7)
          : isDiaboAbissal
          ? new THREE.Color(0x450a0a)
          : isDiabo
          ? new THREE.Color(0x450a0a)
          : isOuro
          ? new THREE.Color(0xb45309)
          : isFbxDog
          ? new THREE.Color(0xffffff)
          : new THREE.Color(0x000000),
        emissiveIntensity: isCyber ? 0.28 : isDiaboAbissal ? 0.22 : isDiabo ? 0.18 : isOuro ? 0.22 : isFbxDog ? 0.42 : 0.0,
      });
      mudColorEntries.push({ mat: toonMat, base: resolvedToonColor.clone() });

      // Animação de bater de asas fluida e calculada (Caramelo Diabo)
      // O dorso e a coluna do cachorro são rigorosamente preservados via peso zero de isolamento!
      if (isDiabo) {
        toonMat.customProgramCacheKey = () => 'caramelo_diabo_wings_v1';
        toonMat.onBeforeCompile = (shader) => {
          shader.uniforms.uWingFlapAngle = diaboWingUniforms.uWingFlapAngle;
          shader.vertexShader =
            `uniform float uWingFlapAngle;\n` +
            shader.vertexShader.replace(
              '#include <begin_vertex>',
              `
              #include <begin_vertex>
              if (position.z > 0.35 && position.y > -0.15) {
                float wingW = smoothstep(0.065, 0.17, abs(position.x)) * smoothstep(0.35, 0.44, position.z);
                if (wingW > 0.0001) {
                  if (position.x > 0.0) {
                    vec3 pivot = vec3(0.065, position.y, 0.36);
                    vec3 rel = transformed - pivot;
                    float ang = uWingFlapAngle * wingW;
                    float cosA = cos(ang);
                    float sinA = sin(ang);
                    float rotX = rel.x * cosA - rel.z * sinA;
                    float rotZ = rel.x * sinA + rel.z * cosA;
                    float tipFlex = sin(uWingFlapAngle * 1.4 - 0.25) * 0.12 * smoothstep(0.14, 0.36, position.x) * wingW;
                    transformed = pivot + vec3(rotX, rel.y, rotZ + tipFlex);
                  } else {
                    vec3 pivot = vec3(-0.065, position.y, 0.36);
                    vec3 rel = transformed - pivot;
                    float ang = -uWingFlapAngle * wingW;
                    float cosA = cos(ang);
                    float sinA = sin(ang);
                    float rotX = rel.x * cosA - rel.z * sinA;
                    float rotZ = rel.x * sinA + rel.z * cosA;
                    float tipFlex = sin(uWingFlapAngle * 1.4 - 0.25) * 0.12 * smoothstep(0.14, 0.36, -position.x) * wingW;
                    transformed = pivot + vec3(rotX, rel.y, rotZ + tipFlex);
                  }
                }
              }
              `
            );
        };
      }

      // Animação fluida das asinhas de dragão do Caramelo Supremo Alfa (caramelo_skin2):
      // Isola milimetricamente apenas as asas laterais (|x| > 0.195, y ∈ [-0.43, +0.17], z ∈ [-0.14, +0.35]),
      // preservando 100% o dorso, moletom, patas e rabo, com batimento articulado na raiz + onda orgânica na ponta!
      if (isSupremoAlfa) {
        toonMat.customProgramCacheKey = () => 'caramelo_alfa_wings_v1';
        toonMat.onBeforeCompile = (shader) => {
          shader.uniforms.uAlfaWingAngle = alfaWingUniforms.uAlfaWingAngle;
          shader.uniforms.uAlfaWingClock = alfaWingUniforms.uAlfaWingClock;
          shader.vertexShader =
            `uniform float uAlfaWingAngle;\nuniform float uAlfaWingClock;\n` +
            shader.vertexShader.replace(
              '#include <begin_vertex>',
              `
              #include <begin_vertex>
              {
                float absX = abs(position.x);
                if (absX > 0.195 && position.y > -0.43 && position.y < 0.17 && position.z > -0.14 && position.z < 0.35) {
                  float latMask = smoothstep(0.195, 0.268, absX);
                  float yMask = smoothstep(-0.43, -0.35, position.y) * (1.0 - smoothstep(0.10, 0.17, position.y));
                  float zMask = smoothstep(-0.14, -0.05, position.z) * (1.0 - smoothstep(0.26, 0.35, position.z));
                  float wingW = latMask * yMask * zMask;
                  if (wingW > 0.0001) {
                    float sideSign = position.x >= 0.0 ? 1.0 : -1.0;
                    vec3 pivot = vec3(sideSign * 0.195, position.y, 0.235);
                    vec3 rel = transformed - pivot;
                    float spanT = smoothstep(0.20, 0.48, absX);
                    float chordT = smoothstep(-0.36, 0.14, position.y);
                    float ang = sideSign * (uAlfaWingAngle * (0.82 + 0.28 * spanT)) * wingW;
                    float cosA = cos(ang);
                    float sinA = sin(ang);
                    float rotX = rel.x * cosA - rel.z * sinA;
                    float rotZ = rel.x * sinA + rel.z * cosA;
                    float membraneWave = sin(uAlfaWingClock - spanT * 1.35 - chordT * 0.95) * 0.052 * spanT * wingW;
                    float trailSweepY = cos(uAlfaWingClock - spanT * 1.1) * 0.018 * spanT * wingW;
                    transformed = pivot + vec3(rotX, rel.y + trailSweepY, rotZ + membraneWave);
                  }
                }
              }
              `
            );
        };
      }

      materialsToDispose.push(toonMat);
      mesh.material = toonMat;

      if ((mesh as THREE.SkinnedMesh).isSkinnedMesh) {
        skinnedMeshes.push(mesh as THREE.SkinnedMesh);
      } else {
        staticMeshes.push(mesh);
      }
    }
  });

  // Contorno Cartoon Preto Nítido em cada malha (SkinnedMesh ou estática)
  const computeLocalOutlineOffset = (geo: THREE.BufferGeometry): number => {
    if (!geo.boundingBox) geo.computeBoundingBox();
    const bb = geo.boundingBox;
    if (!bb) return 0.012;
    const span = Math.max(bb.max.x - bb.min.x, bb.max.y - bb.min.y, bb.max.z - bb.min.z);
    return span > 0.01 ? span * 0.018 : 0.012;
  };

  // Contorno Cartoon: contorno alaranjado para o Caramelo Fênix Místico, rubro sombrio para Brasa Negra, dourado queimado para Caramelo do Mau
  const isDiabo = isDiaboCarameloId(spec.id);
  const isDiaboAbissal = spec.id === 'caramelo_diabo_abissal';
  const isFenix = spec.id === 'caramelo_novo2';
  const outlineColor = isFenix ? 0xf59e0b : isDiaboAbissal ? 0xdc2626 : isDiabo ? 0xd4a028 : 0x050302;
  const isFbxModel = spec.glbPath.toLowerCase().includes('.fbx');

  // Helper para injetar animação natural de Idle no vertex shader de malhas estáticas (inclusive os 2 novos FBX!),
  // mantendo as 4 patas 100% firmes no chão enquanto anima rabo, respiração, cabeça esquerda/direita e orelhas!
  const attachStaticIdleAnimationShader = (mat: THREE.Material, geo: THREE.BufferGeometry) => {
    if (!geo.boundingBox) geo.computeBoundingBox();
    const bb = geo.boundingBox;
    if (!bb) return;
    const minX = bb.min.x;
    const minY = bb.min.y;
    const minZ = bb.min.z;
    const spanX = Math.max(0.001, bb.max.x - bb.min.x);
    const spanY = Math.max(0.001, bb.max.y - bb.min.y);
    const spanZ = Math.max(0.001, bb.max.z - bb.min.z);
    const prevCacheKey =
      typeof mat.customProgramCacheKey === 'function' ? mat.customProgramCacheKey.bind(mat) : null;
    const idleCacheTag = `fbx_idle_${minX.toFixed(5)},${minY.toFixed(5)},${minZ.toFixed(5)}_${spanX.toFixed(5)},${spanY.toFixed(5)},${spanZ.toFixed(5)}`;
    mat.customProgramCacheKey = () => `${prevCacheKey ? prevCacheKey() : ''}|${idleCacheTag}`;
    const prevCompile = mat.onBeforeCompile;
    mat.onBeforeCompile = (shader, renderer) => {
      if (prevCompile) prevCompile(shader, renderer);
      shader.uniforms.uIdleTime = staticIdleUniforms.uIdleTime;
      shader.uniforms.uIdleWeight = staticIdleUniforms.uIdleWeight;
      shader.uniforms.uRunPhase = staticIdleUniforms.uRunPhase;
      shader.uniforms.uRunWeight = staticIdleUniforms.uRunWeight;
      const bMinStr = `vec3(${minX.toFixed(5)}, ${minY.toFixed(5)}, ${minZ.toFixed(5)})`;
      const bSpanStr = `vec3(${spanX.toFixed(5)}, ${spanY.toFixed(5)}, ${spanZ.toFixed(5)})`;
      // Tanto os GLBs quanto as malhas internas dos FBX (que possuem rotation.x = -PI/2) usam Z como altura local e Y como comprimento!
      const isYUpStr = 'false';
      shader.vertexShader =
        `uniform float uIdleTime;\nuniform float uIdleWeight;\nuniform float uRunPhase;\nuniform float uRunWeight;\n` +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
          #include <begin_vertex>
          {
            vec3 bMin = ${bMinStr};
            vec3 bSpan = ${bSpanStr};
            vec3 nPos = clamp((position - bMin) / bSpan, 0.0, 1.0);
            float hNorm = ${isYUpStr} ? nPos.y : nPos.z;
            float lNorm = ${isYUpStr} ? nPos.z : nPos.y;
            if (uIdleWeight > 0.001) {
              // Trava 100% as 4 patas no chão no modo idle
              float footLock = smoothstep(0.14, 0.36, hNorm);
              // 1. Respiração suave no peito/tronco
              float chestMask = smoothstep(0.28, 0.55, hNorm) * (1.0 - smoothstep(0.68, 0.88, hNorm));
              float breathWave = sin(uIdleTime * 2.6) * 0.012 * chestMask * footLock * uIdleWeight;
              transformed.z += breathWave * bSpan.z;
              transformed.x += sign(position.x) * breathWave * 0.45 * bSpan.x;
              // 2. Movimento natural do rabo abanando suavemente na parte traseira
              float tailMask = (1.0 - smoothstep(0.0, 0.30, lNorm)) * smoothstep(0.32, 0.58, hNorm);
              float tailWag = sin(uIdleTime * 5.2 + lNorm * 4.0) * 0.038 * tailMask * footLock * uIdleWeight;
              transformed.x += tailWag * bSpan.x;
              // 3. Cabeça virando suavemente para os lados + orelhas
              float headMask = smoothstep(0.58, 0.82, lNorm) * smoothstep(0.46, 0.72, hNorm);
              float headYaw = (sin(uIdleTime * 1.15) * 0.11 + sin(uIdleTime * 0.48) * 0.05) * headMask * footLock * uIdleWeight;
              float pivotX = bMin.x + bSpan.x * 0.5;
              float pivotL = bMin.y + bSpan.y * 0.62;
              float relX = transformed.x - pivotX;
              float relL = transformed.y - pivotL;
              float cosH = cos(headYaw);
              float sinH = sin(headYaw);
              transformed.x = pivotX + (relX * cosH - relL * sinH);
              transformed.y = pivotL + (relX * sinH + relL * cosH);
              // 4. Pequenas movimentações de orelhas
              float earMask = smoothstep(0.78, 0.96, hNorm) * smoothstep(0.18, 0.42, abs(nPos.x - 0.5));
              float earTwitch = sin(uIdleTime * 3.8 + sign(nPos.x - 0.5) * 1.4) * 0.014 * earMask * footLock * uIdleWeight;
              transformed.z += earTwitch * bSpan.z;
            }
            if (uRunWeight > 0.001) {
              // Galope canino orgânico para malhas estáticas / FBX (double-suspension gallop!)
              float rw = uRunWeight;
              float phase = uRunPhase;
              // Patas dianteiras vs traseiras usando eixo longitudinal (lNorm) + altura abaixo dos ombros/quadris
              float legMask = 1.0 - smoothstep(0.28, 0.54, hNorm);
              float armSwingMask = legMask * smoothstep(0.05, 0.48, 0.54 - hNorm);
              float sideOffset = nPos.x < 0.5 ? 0.0 : 0.78;
              float frontLegW = smoothstep(0.50, 0.70, lNorm) * armSwingMask;
              float hindLegW = (1.0 - smoothstep(0.26, 0.48, lNorm)) * armSwingMask;
              float fSin = sin(phase + sideOffset);
              float fCos = cos(phase + sideOffset);
              float hSin = sin(phase + 3.14159 + sideOffset * 0.85);
              float hCos = cos(phase + 3.14159 + sideOffset * 0.85);
              // Oscilação ampla frontal-traseira (alcance dianteiro + coice traseiro) + elevação curva ao recolher
              float foreReach = fSin * 0.165 * frontLegW * rw * bSpan.y;
              float foreLift = max(0.0, -fCos) * 0.115 * frontLegW * rw * bSpan.z;
              float hindReach = hSin * 0.185 * hindLegW * rw * bSpan.y;
              float hindLift = max(0.0, -hCos) * 0.125 * hindLegW * rw * bSpan.z;
              transformed.y += foreReach + hindReach;
              transformed.z += foreLift + hindLift;
              // Flexão rítmica de dorso / coluna entre agrupamento e extensão
              float torsoH = smoothstep(0.32, 0.62, hNorm);
              float spineWave = sin(phase - lNorm * 1.8) * 0.042 * torsoH * rw;
              transformed.z += spineWave * bSpan.z;
              // Cauda aerodinâmica esticada com chicote fluido e orelhas levadas pelo vento
              float tailRunMask = (1.0 - smoothstep(0.0, 0.30, lNorm)) * smoothstep(0.30, 0.60, hNorm);
              transformed.z += sin(phase * 1.0 - 1.1) * 0.055 * tailRunMask * rw * bSpan.z;
              transformed.x += sin(phase * 2.0) * 0.032 * tailRunMask * rw * bSpan.x;
              float earRunMask = smoothstep(0.72, 0.96, hNorm) * smoothstep(0.14, 0.42, abs(nPos.x - 0.5));
              transformed.y -= (0.045 + sin(phase * 2.0) * 0.025) * earRunMask * rw * bSpan.y;
            }
          }
          `
        );
    };
  };

  for (const sMesh of staticMeshes) {
    ensureSmoothOutlineAttributes(sMesh.geometry);
    if (!sMesh.geometry.userData._carameloBodySimplified) {
      sMesh.geometry.userData._carameloBodySimplified = true;
      simplifyIndexedAttributesInPlace(sMesh.geometry, {
        targetRatio: 0.72,
        minTriangles: 12000,
        maxError: 0.0025,
        lockBorder: true,
      });
    }
    attachStaticIdleAnimationShader(sMesh.material as THREE.Material, sMesh.geometry);
    const baseOff = computeLocalOutlineOffset(sMesh.geometry);
    const outMat = createBlackOutlineMaterial(baseOff, true, outlineColor, isFenix);
    attachStaticIdleAnimationShader(outMat, sMesh.geometry);
    materialsToDispose.push(outMat);
    const staticOutlineGeo = getSimplifiedCarameloOutlineGeo(sMesh.geometry);
    const hull = new THREE.Mesh(staticOutlineGeo, outMat);
    hull.name = 'caramelo_cartoon_outline';
    hull.frustumCulled = false;
    hull.castShadow = false;
    hull.receiveShadow = false;
    sMesh.add(hull);

    // Leve brilho em volta para o Caramelo Fênix Místico (quando em staticMesh)
    if (isFenix) {
      const fenixBloomMat = new THREE.MeshBasicMaterial({
        color: 0xfbbf24,
        side: THREE.BackSide,
        transparent: true,
        opacity: 0.16,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      const bloomExtrude = (baseOff * 2.25).toFixed(5);
      fenixBloomMat.customProgramCacheKey = () => `caramelo_fenix_bloom_${bloomExtrude}`;
      fenixBloomMat.onBeforeCompile = (shader) => {
        shader.vertexShader = shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
          #include <begin_vertex>
          vec3 safeNB = length(normal) > 0.0001 ? normalize(normal) : vec3(0.0, 1.0, 0.0);
          transformed += safeNB * ${bloomExtrude};
          `
        );
      };
      if (isFbxModel) {
        attachStaticIdleAnimationShader(fenixBloomMat, sMesh.geometry);
      }
      materialsToDispose.push(fenixBloomMat);
      const bloomHull = new THREE.Mesh(staticOutlineGeo, fenixBloomMat);
      bloomHull.name = 'caramelo_fenix_aura_bloom';
      bloomHull.frustumCulled = false;
      bloomHull.castShadow = false;
      bloomHull.receiveShadow = false;
      sMesh.add(bloomHull);
    }
  }

  for (const skMesh of skinnedMeshes) {
    try {
      ensureSmoothOutlineAttributes(skMesh.geometry);
      if (!skMesh.geometry.userData._carameloBodySimplified) {
        skMesh.geometry.userData._carameloBodySimplified = true;
        simplifyIndexedAttributesInPlace(skMesh.geometry, {
          targetRatio: 0.72,
          minTriangles: 12000,
          maxError: 0.0025,
          lockBorder: true,
        });
      }
      // Malhas skinned (incluindo os FBX Tripo!) agora são animadas 100% pelo esqueleto retargetado,
      // sem deformação duplicada no vertex shader (que antes causava estiramento de textura/armadura).
      const baseOff = computeLocalOutlineOffset(skMesh.geometry);
      const outMat = createBlackOutlineMaterial(baseOff, true, outlineColor, isFenix);
      if (isDiaboCarameloId(spec.id)) {
        const prevCacheKey =
          typeof outMat.customProgramCacheKey === 'function'
            ? outMat.customProgramCacheKey.bind(outMat)
            : null;
        outMat.customProgramCacheKey = () => `${prevCacheKey ? prevCacheKey() : ''}|diabo_wings_v1`;
        const prevCompile = outMat.onBeforeCompile;
        outMat.onBeforeCompile = (shader, renderer) => {
          if (prevCompile) prevCompile(shader, renderer);
          shader.uniforms.uWingFlapAngle = diaboWingUniforms.uWingFlapAngle;
          shader.vertexShader =
            `uniform float uWingFlapAngle;\n` +
            shader.vertexShader.replace(
              '#include <begin_vertex>',
              `
              #include <begin_vertex>
              if (position.z > 0.35 && position.y > -0.15) {
                float wingW = smoothstep(0.065, 0.17, abs(position.x)) * smoothstep(0.35, 0.44, position.z);
                if (wingW > 0.0001) {
                  if (position.x > 0.0) {
                    vec3 pivot = vec3(0.065, position.y, 0.36);
                    vec3 rel = transformed - pivot;
                    float ang = uWingFlapAngle * wingW;
                    float cosA = cos(ang);
                    float sinA = sin(ang);
                    float rotX = rel.x * cosA - rel.z * sinA;
                    float rotZ = rel.x * sinA + rel.z * cosA;
                    float tipFlex = sin(uWingFlapAngle * 1.4 - 0.25) * 0.12 * smoothstep(0.14, 0.36, position.x) * wingW;
                    transformed = pivot + vec3(rotX, rel.y, rotZ + tipFlex);
                  } else {
                    vec3 pivot = vec3(-0.065, position.y, 0.36);
                    vec3 rel = transformed - pivot;
                    float ang = -uWingFlapAngle * wingW;
                    float cosA = cos(ang);
                    float sinA = sin(ang);
                    float rotX = rel.x * cosA - rel.z * sinA;
                    float rotZ = rel.x * sinA + rel.z * cosA;
                    float tipFlex = sin(uWingFlapAngle * 1.4 - 0.25) * 0.12 * smoothstep(0.14, 0.36, -position.x) * wingW;
                    transformed = pivot + vec3(rotX, rel.y, rotZ + tipFlex);
                  }
                }
              }
              `
            );
        };
      }
      if (spec.id === 'caramelo_skin2') {
        const prevCacheKey =
          typeof outMat.customProgramCacheKey === 'function'
            ? outMat.customProgramCacheKey.bind(outMat)
            : null;
        outMat.customProgramCacheKey = () => `${prevCacheKey ? prevCacheKey() : ''}|alfa_wings_v1`;
        const prevCompile = outMat.onBeforeCompile;
        outMat.onBeforeCompile = (shader, renderer) => {
          if (prevCompile) prevCompile(shader, renderer);
          shader.uniforms.uAlfaWingAngle = alfaWingUniforms.uAlfaWingAngle;
          shader.uniforms.uAlfaWingClock = alfaWingUniforms.uAlfaWingClock;
          shader.vertexShader =
            `uniform float uAlfaWingAngle;\nuniform float uAlfaWingClock;\n` +
            shader.vertexShader.replace(
              '#include <begin_vertex>',
              `
              #include <begin_vertex>
              {
                float absX = abs(position.x);
                if (absX > 0.195 && position.y > -0.43 && position.y < 0.17 && position.z > -0.14 && position.z < 0.35) {
                  float latMask = smoothstep(0.195, 0.268, absX);
                  float yMask = smoothstep(-0.43, -0.35, position.y) * (1.0 - smoothstep(0.10, 0.17, position.y));
                  float zMask = smoothstep(-0.14, -0.05, position.z) * (1.0 - smoothstep(0.26, 0.35, position.z));
                  float wingW = latMask * yMask * zMask;
                  if (wingW > 0.0001) {
                    float sideSign = position.x >= 0.0 ? 1.0 : -1.0;
                    vec3 pivot = vec3(sideSign * 0.195, position.y, 0.235);
                    vec3 rel = transformed - pivot;
                    float spanT = smoothstep(0.20, 0.48, absX);
                    float chordT = smoothstep(-0.36, 0.14, position.y);
                    float ang = sideSign * (uAlfaWingAngle * (0.82 + 0.28 * spanT)) * wingW;
                    float cosA = cos(ang);
                    float sinA = sin(ang);
                    float rotX = rel.x * cosA - rel.z * sinA;
                    float rotZ = rel.x * sinA + rel.z * cosA;
                    float membraneWave = sin(uAlfaWingClock - spanT * 1.35 - chordT * 0.95) * 0.052 * spanT * wingW;
                    float trailSweepY = cos(uAlfaWingClock - spanT * 1.1) * 0.018 * spanT * wingW;
                    transformed = pivot + vec3(rotX, rel.y + trailSweepY, rotZ + membraneWave);
                  }
                }
              }
              `
            );
        };
      }
      materialsToDispose.push(outMat);
      const skinnedOutlineGeo = getSimplifiedCarameloOutlineGeo(skMesh.geometry);
      const outlineSkinned = new THREE.SkinnedMesh(skinnedOutlineGeo, outMat);
      outlineSkinned.name = 'caramelo_skinned_cartoon_outline';
      outlineSkinned.position.copy(skMesh.position);
      outlineSkinned.quaternion.copy(skMesh.quaternion);
      outlineSkinned.scale.copy(skMesh.scale);
      outlineSkinned.frustumCulled = false;
      outlineSkinned.castShadow = false;
      outlineSkinned.receiveShadow = false;
      outlineSkinned.bind(skMesh.skeleton, skMesh.bindMatrix.clone());
      if (skMesh.parent) {
        skMesh.parent.add(outlineSkinned);
      }

      // Leve Bloom Neon Azul na armadura do Caramelo Cyber (casca aditiva suave sem pesar na GPU!)
      if (spec.id === 'caramelo_cyber') {
        const bloomMat = new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          side: THREE.BackSide,
          transparent: true,
          opacity: 0.18,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const bloomExtrude = (baseOff * 2.15).toFixed(5);
        bloomMat.customProgramCacheKey = () => `caramelo_cyber_bloom_${bloomExtrude}`;
        bloomMat.onBeforeCompile = (shader) => {
          shader.vertexShader = shader.vertexShader.replace(
            '#include <begin_vertex>',
            `
            #include <begin_vertex>
            vec3 safeNB = length(normal) > 0.0001 ? normalize(normal) : vec3(0.0, 1.0, 0.0);
            transformed += safeNB * ${bloomExtrude};
            `
          );
        };
        materialsToDispose.push(bloomMat);

        const bloomSkinned = new THREE.SkinnedMesh(skinnedOutlineGeo, bloomMat);
        bloomSkinned.name = 'caramelo_cyber_armor_bloom';
        bloomSkinned.position.copy(skMesh.position);
        bloomSkinned.quaternion.copy(skMesh.quaternion);
        bloomSkinned.scale.copy(skMesh.scale);
        bloomSkinned.frustumCulled = false;
        bloomSkinned.castShadow = false;
        bloomSkinned.receiveShadow = false;
        bloomSkinned.bind(skMesh.skeleton, skMesh.bindMatrix.clone());
        if (skMesh.parent) {
          skMesh.parent.add(bloomSkinned);
        }
      }

      // Leve Aura Dourada/Alaranjada ao redor do corpo do Caramelo Fênix Místico (skin mítica)
      if (isFenix) {
        const goldBloomMat = new THREE.MeshBasicMaterial({
          color: 0xfbbf24,
          side: THREE.BackSide,
          transparent: true,
          opacity: 0.16,
          blending: THREE.AdditiveBlending,
          depthWrite: false,
        });
        const bloomExtrude = (baseOff * 2.25).toFixed(5);
        goldBloomMat.customProgramCacheKey = () => `caramelo_gold_bloom_${bloomExtrude}`;
        goldBloomMat.onBeforeCompile = (shader) => {
          shader.vertexShader = shader.vertexShader.replace(
            '#include <begin_vertex>',
            `
            #include <begin_vertex>
            vec3 safeNB = length(normal) > 0.0001 ? normalize(normal) : vec3(0.0, 1.0, 0.0);
            transformed += safeNB * ${bloomExtrude};
            `
          );
        };
        materialsToDispose.push(goldBloomMat);

        const goldBloomSkinned = new THREE.SkinnedMesh(skinnedOutlineGeo, goldBloomMat);
        goldBloomSkinned.name = 'caramelo_fenix_aura_bloom';
        goldBloomSkinned.position.copy(skMesh.position);
        goldBloomSkinned.quaternion.copy(skMesh.quaternion);
        goldBloomSkinned.scale.copy(skMesh.scale);
        goldBloomSkinned.frustumCulled = false;
        goldBloomSkinned.castShadow = false;
        goldBloomSkinned.receiveShadow = false;
        goldBloomSkinned.bind(skMesh.skeleton, skMesh.bindMatrix.clone());
        if (skMesh.parent) {
          skMesh.parent.add(goldBloomSkinned);
        }
      }
    } catch (e) {
      console.warn('[carameloModelLoader] Aviso no contorno SkinnedMesh:', e);
    }
  }

  // Orientação do modelo: GLBs nativos do Caramelo são Z-up; FBX da Tripo já apontam para -Z; Super Caramelo GLB é Y-up apontando para +Z
  const isFbx = spec.glbPath.toLowerCase().includes('.fbx');
  const isSuperSpec = spec.id === 'caramelo_super';
  const orientationPivot = new THREE.Group();
  orientationPivot.rotation.order = 'YXZ';
  if (isFbx) {
    orientationPivot.rotation.x = 0;
    orientationPivot.rotation.y = 0;
  } else if (isSuperSpec) {
    orientationPivot.rotation.x = 0;
    orientationPivot.rotation.y = Math.PI;
  } else {
    orientationPivot.rotation.x = -Math.PI / 2;
    orientationPivot.rotation.y = Math.PI;
  }
  orientationPivot.add(clonedModel);

  const visualHolder = new THREE.Group();
  visualHolder.name = 'CarameloVisualHolder';
  visualHolder.add(orientationPivot);

  visualHolder.updateMatrixWorld(true);

  const targetHeight = options?.targetHeight ?? 0.72;
  const initialBox = new THREE.Box3().setFromObject(orientationPivot);
  const currentHeight = initialBox.max.y - initialBox.min.y;
  if (currentHeight > 0.05 && Number.isFinite(currentHeight)) {
    const scaleFactor = targetHeight / currentHeight;
    orientationPivot.scale.multiplyScalar(scaleFactor);
  }

  visualHolder.updateMatrixWorld(true);
  const alignedBox = new THREE.Box3().setFromObject(orientationPivot);
  if (Number.isFinite(alignedBox.min.y)) {
    orientationPivot.position.y -= alignedBox.min.y;
  }
  const basePivotY = orientationPivot.position.y - 0.018;
  orientationPivot.position.y = basePivotY;

  // Brilho suave, partículas cintilantes e luz dourada ao redor do Caramelo Fênix Místico (em escala normalizada real!)
  if (spec.id === 'caramelo_novo2') {
    const goldSparkles = new THREE.Group();
    goldSparkles.name = 'CarameloFenixSparkles';

    // Partículas delicadas (estrelinhas/faíscas brancas, amarelas e laranjas) orbitando ao redor do corpo
    const pScale = targetHeight / 0.72;
    const spOctaGeo = new THREE.OctahedronGeometry(0.017 * pScale, 0);
    const spTetraGeo = new THREE.TetrahedronGeometry(0.014 * pScale, 0);
    const spMatWhite = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.92,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const spMatYellow = new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const spMatOrange = new THREE.MeshBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0.86,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    materialsToDispose.push(spMatWhite, spMatYellow, spMatOrange);

    for (let i = 0; i < 24; i++) {
      const geo = i % 2 === 0 ? spOctaGeo : spTetraGeo;
      const mat = i % 3 === 0 ? spMatWhite : i % 3 === 1 ? spMatYellow : spMatOrange;
      const sp = new THREE.Mesh(geo, mat);
      const orbitR = (0.22 + Math.random() * 0.24) * pScale;
      const angle = (i / 24) * Math.PI * 2;
      const basePos = new THREE.Vector3(
        Math.cos(angle) * orbitR,
        (0.10 + Math.random() * 0.62) * pScale,
        Math.sin(angle) * orbitR
      );
      sp.position.copy(basePos);
      goldSparkles.add(sp);
      goldSparkleMeshes.push({
        mesh: sp,
        basePos,
        phase: i * 0.42,
        speed: 1.7 + (i % 5) * 0.35,
        rotSpeed: 2.2 + (i % 3) * 0.8,
        orbitRadius: orbitR,
      });
    }

    visualHolder.add(goldSparkles);
  }

  // Resolve o mapeamento anatômico exato das 4 famílias de esqueleto (GLB padrão, Super Mixamo e Tripo FBX 1/2),
  // garantindo alinhamento Left (-X) / Right (+X) em espaço padronizado (-Z frente, +Y cima) sem bugs de rig ou textura!
  visualHolder.updateMatrixWorld(true);
  const rigMap = resolveCarameloRigMap(clonedModel, visualHolder, spec.id);
  const retargetScratch = createCarameloRetargetScratch();

  const hipsRig = rigMap.hips;
  const spineRig = rigMap.spine;
  const spine1Rig = rigMap.chest;
  const superSpine2Rig = rigMap.family === 'super_mixamo' ? rigMap.chest : null;
  const neckRig = rigMap.neck;
  const headRig = rigMap.head;
  const tailRig = rigMap.tail0;
  const tail1Rig = rigMap.tail1;

  // Coordenadas rígidas dos olhos do Super Cão no espaço local do osso Head em bind pose (para acompanhar 100% qualquer rotação da cabeça!)
  const initPScale = targetHeight / 0.72;
  const superLeftEyeHeadLocal = new THREE.Vector3(-0.045 * initPScale, 0.056 * initPScale, -0.095 * initPScale);
  const superRightEyeHeadLocal = new THREE.Vector3(0.045 * initPScale, 0.056 * initPScale, -0.095 * initPScale);
  if (headRig?.bone) {
    const bindHeadWorld = new THREE.Vector3();
    headRig.bone.getWorldPosition(bindHeadWorld);
    const lEyeW = bindHeadWorld.clone().add(superLeftEyeHeadLocal);
    const rEyeW = bindHeadWorld.clone().add(superRightEyeHeadLocal);
    headRig.bone.worldToLocal(lEyeW);
    headRig.bone.worldToLocal(rEyeW);
    superLeftEyeHeadLocal.copy(lEyeW);
    superRightEyeHeadLocal.copy(rEyeW);
  }

  // Referências das 4 patas (já garantidas Left=-X e Right=+X pelo rigMap!)
  const flShoulder = rigMap.flShoulder;
  const flArm = rigMap.flArm;
  const flForeArm = rigMap.flForeArm;
  const flHand = rigMap.flHand;
  const frShoulder = rigMap.frShoulder;
  const frArm = rigMap.frArm;
  const frForeArm = rigMap.frForeArm;
  const frHand = rigMap.frHand;
  const hlUpLeg = rigMap.hlUpLeg;
  const hlLeg = rigMap.hlLeg;
  const hlFoot = rigMap.hlFoot;
  const hrUpLeg = rigMap.hrUpLeg;
  const hrLeg = rigMap.hrLeg;
  const hrFoot = rigMap.hrFoot;

  // Sensores nas extremidades das 4 patas (GLB padrão, Super Mixamo e Tripo FBX) para contato firme com o solo!
  const pawSensors: { node: THREE.Object3D; restY: number }[] = [];
  const pawCandidateGroups: string[][] = [
    [
      'LeftHandSite',
      'LeftHand',
      'mixamorigLeftHandIndex1',
      'mixamorigLeftHand',
      'mixamorig:LeftHandIndex1',
      'mixamorig:LeftHand',
      'tripo0_Left_Limb_3',
    ],
    [
      'RightHandSite',
      'RightHand',
      'mixamorigRightHandIndex1',
      'mixamorigRightHand',
      'mixamorig:RightHandIndex1',
      'mixamorig:RightHand',
      'tripo0_Right_Limb_4',
      'tripo0_Right_Limb_3',
    ],
    [
      'LeftFootSite',
      'LeftFoot',
      'mixamorigLeftToeBase',
      'mixamorigLeftFoot',
      'mixamorig:LeftToeBase',
      'mixamorig:LeftFoot',
      'bone_28',
      'tripo1_Left_Limb_3',
    ],
    [
      'RightFootSite',
      'RightFoot',
      'mixamorigRightToeBase',
      'mixamorigRightFoot',
      'mixamorig:RightToeBase',
      'mixamorig:RightFoot',
      'tripo1_Right_Limb_3',
    ],
  ];
  for (const candidates of pawCandidateGroups) {
    let node: THREE.Object3D | undefined;
    for (const cName of candidates) {
      node = clonedModel.getObjectByName(cName);
      if (node) break;
    }
    if (node) {
      node.getWorldPosition(_pawWorldVec);
      visualHolder.worldToLocal(_pawWorldVec);
      pawSensors.push({ node, restY: _pawWorldVec.y });
    }
  }

  const root = new THREE.Group();
  root.name = `CarameloRoot_${spec.id}`;
  root.add(visualHolder);

  // =========================================================================
  // DRONES FUTURISTAS AZUIS CARTOON (EXCLUSIVOS DO CARAMELO CYBER!)
  // Inspirados no drone tático bi-rotor: chassi facetado escuro c/ detalhe caramelo,
  // olho central azul neon c/ bloom e 2 hélices dutadas azuis flutuando acima dele!
  // =========================================================================
  const cyberDrones: Array<{
    group: THREE.Group;
    rotors: THREE.Object3D[];
    eyeHalo: THREE.Mesh;
    baseX: number;
    baseY: number;
    baseZ: number;
    phase: number;
    orbitAngle: number;
    orbitSpeed: number;
    radiusX: number;
    radiusZ: number;
    freqA: number;
    freqB: number;
    freqC: number;
    curX: number;
    curY: number;
    curZ: number;
    vx: number;
    vy: number;
    vz: number;
    wanderTimer: number;
    wanderX: number;
    wanderY: number;
    wanderZ: number;
  }> = [];
  const droneGeometriesToDispose: THREE.BufferGeometry[] = [];

  if (spec.id === 'caramelo_cyber') {
    const dScale = targetHeight / 0.78;
    const darkHullMat = new THREE.MeshToonMaterial({ color: 0x1e293b, gradientMap });
    const caramelTrimMat = new THREE.MeshToonMaterial({ color: 0xf59e0b, gradientMap });
    const neonBlueMat = new THREE.MeshBasicMaterial({ color: 0x00e5ff });
    const neonRingGlowMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.52,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const rotorDiscMat = new THREE.MeshBasicMaterial({
      color: 0x7dd3fc,
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const droneOutlineMat = new THREE.MeshBasicMaterial({
      color: 0x090d16,
      side: THREE.BackSide,
    });
    materialsToDispose.push(
      darkHullMat,
      caramelTrimMat,
      neonBlueMat,
      neonRingGlowMat,
      rotorDiscMat,
      droneOutlineMat
    );

    const coreGeo = new THREE.CylinderGeometry(0.056, 0.068, 0.072, 8);
    coreGeo.rotateX(Math.PI / 2);
    const topCrestGeo = new THREE.BoxGeometry(0.068, 0.022, 0.076);
    const eyeBezelGeo = new THREE.CylinderGeometry(0.032, 0.036, 0.022, 12);
    eyeBezelGeo.rotateX(Math.PI / 2);
    const eyeLensGeo = new THREE.SphereGeometry(0.022, 12, 10);
    const eyeHaloGeo = new THREE.CircleGeometry(0.052, 16);
    const armGeo = new THREE.BoxGeometry(0.115, 0.016, 0.024);
    const ductOuterGeo = new THREE.TorusGeometry(0.068, 0.014, 8, 20);
    ductOuterGeo.rotateX(Math.PI / 2);
    const ductNeonGeo = new THREE.TorusGeometry(0.064, 0.0065, 6, 20);
    ductNeonGeo.rotateX(Math.PI / 2);
    const bladeGeo = new THREE.BoxGeometry(0.112, 0.004, 0.016);
    const discGeo = new THREE.CircleGeometry(0.058, 16);
    discGeo.rotateX(-Math.PI / 2);
    const skidGeo = new THREE.BoxGeometry(0.01, 0.046, 0.012);

    droneGeometriesToDispose.push(
      coreGeo,
      topCrestGeo,
      eyeBezelGeo,
      eyeLensGeo,
      eyeHaloGeo,
      armGeo,
      ductOuterGeo,
      ductNeonGeo,
      bladeGeo,
      discGeo,
      skidGeo
    );

    const addOutlinedDroneMesh = (
      parent: THREE.Object3D,
      geo: THREE.BufferGeometry,
      mat: THREE.Material,
      outlineScale = 1.09
    ) => {
      const m = new THREE.Mesh(geo, mat);
      const hull = new THREE.Mesh(geo, droneOutlineMat);
      hull.scale.setScalar(outlineScale);
      m.add(hull);
      parent.add(m);
      return m;
    };

    // Item 2: Drones posicionados com distância, altura e órbitas independentes ao redor do cachorro (nunca colados sobre ele!)
    const droneSpecs: Array<{
      bx: number;
      by: number;
      bz: number;
      ph: number;
      orbitSpeed: number;
      rx: number;
      rz: number;
      fA: number;
      fB: number;
      fC: number;
    }> = [
      {
        bx: -0.62 * dScale,
        by: targetHeight + 0.36 * dScale,
        bz: -0.18 * dScale,
        ph: 0.4,
        orbitSpeed: 0.78,
        rx: 0.48 * dScale,
        rz: 0.44 * dScale,
        fA: 1.37,
        fB: 2.13,
        fC: 0.89,
      },
      {
        bx: 0.68 * dScale,
        by: targetHeight + 0.48 * dScale,
        bz: 0.24 * dScale,
        ph: 3.65,
        orbitSpeed: -0.64,
        rx: 0.54 * dScale,
        rz: 0.50 * dScale,
        fA: 1.79,
        fB: 1.24,
        fC: 1.53,
      },
    ];

    for (const sp of droneSpecs) {
      const { bx, by, bz, ph } = sp;
      const dGroup = new THREE.Group();
      dGroup.scale.setScalar(dScale);
      dGroup.position.set(bx, by, bz);

      // Núcleo octogonal blindado + crista caramelo-dourada combinando com o Caramelo!
      addOutlinedDroneMesh(dGroup, coreGeo, darkHullMat, 1.08);
      const crest = addOutlinedDroneMesh(dGroup, topCrestGeo, caramelTrimMat, 1.09);
      crest.position.set(0, 0.042, 0.004);

      // Olho central azul brilhante apontado para frente (-Z) + halo bloom
      const bezel = addOutlinedDroneMesh(dGroup, eyeBezelGeo, darkHullMat, 1.08);
      bezel.position.set(0, -0.004, -0.038);

      const eyeLens = new THREE.Mesh(eyeLensGeo, neonBlueMat);
      eyeLens.position.set(0, -0.004, -0.046);
      dGroup.add(eyeLens);

      const eyeHalo = new THREE.Mesh(eyeHaloGeo, neonRingGlowMat);
      eyeHalo.position.set(0, -0.004, -0.052);
      eyeHalo.rotation.y = Math.PI;
      dGroup.add(eyeHalo);

      // Garras / Trem de pouso inferior tático
      for (const sSide of [-1, 1]) {
        const skid = addOutlinedDroneMesh(dGroup, skidGeo, darkHullMat, 1.12);
        skid.position.set(sSide * 0.028, -0.048, 0.005);
        skid.rotation.z = sSide * 0.24;
      }

      // 2 Braços Laterais + 2 Rotores Dutados Circulares com Anel Neon Azul!
      const rotors: THREE.Object3D[] = [];
      for (const rSide of [-1, 1]) {
        const arm = addOutlinedDroneMesh(dGroup, armGeo, darkHullMat, 1.09);
        arm.position.set(rSide * 0.082, 0.018, 0);
        arm.rotation.z = rSide * 0.14;

        const podX = rSide * 0.148;
        const podY = 0.032;

        const shroud = addOutlinedDroneMesh(dGroup, ductOuterGeo, darkHullMat, 1.07);
        shroud.position.set(podX, podY, 0);

        const neonRingUpper = new THREE.Mesh(ductNeonGeo, neonBlueMat);
        neonRingUpper.position.set(podX, podY - 0.008, 0);
        dGroup.add(neonRingUpper);

        const neonRingGlow = new THREE.Mesh(ductNeonGeo, neonRingGlowMat);
        neonRingGlow.scale.setScalar(1.08);
        neonRingGlow.position.set(podX, podY - 0.01, 0);
        dGroup.add(neonRingGlow);

        const disc = new THREE.Mesh(discGeo, rotorDiscMat);
        disc.position.set(podX, podY + 0.002, 0);
        dGroup.add(disc);

        const rotorHub = new THREE.Group();
        rotorHub.position.set(podX, podY + 0.004, 0);
        const b1 = new THREE.Mesh(bladeGeo, neonBlueMat);
        const b2 = new THREE.Mesh(bladeGeo, caramelTrimMat);
        b2.rotation.y = Math.PI / 2;
        rotorHub.add(b1, b2);
        dGroup.add(rotorHub);
        rotors.push(rotorHub);
      }

      root.add(dGroup);
      cyberDrones.push({
        group: dGroup,
        rotors,
        eyeHalo,
        baseX: bx,
        baseY: by,
        baseZ: bz,
        phase: ph,
        orbitAngle: ph,
        orbitSpeed: sp.orbitSpeed,
        radiusX: sp.rx,
        radiusZ: sp.rz,
        freqA: sp.fA,
        freqB: sp.fB,
        freqC: sp.fC,
        curX: bx,
        curY: by,
        curZ: bz,
        vx: 0,
        vy: 0,
        vz: 0,
        wanderTimer: 0.4 + Math.random() * 0.9,
        wanderX: 0,
        wanderY: 0,
        wanderZ: 0,
      });
    }
  }

  // Fase contínua u ∈ [0, 1) perfeitamente periódica sem saltos entre frames
  let cycleU = Math.random();
  let idleClock = 0;
  let wingFlapClock = 0;
  let idleCycleU = 0;
  let walkCycleU = 0;
  let runBlend = 0;
  let walkBlend = 0;
  let bonePuffTimer = 0;
  let biteChompTimer = 0;
  let activeAttackVariant: CarameloAttackVariant = 'snap_bite';
  let attackCycleCounter = 0;
  let targetBitePrep = 0;
  let smoothBitePrep = 0;
  let superHoverBlend = isSuperSpec ? 1 : 0;
  let prevJumpY = 0;
  let landingDip = 0;
  let landingDipVel = 0;
  let prevCapeVerticalY = 0;

  const triggerBonePuff = () => {
    // Pulso cômico de inflar o corpo ao coletar Osso Branco (volta suavemente ao tamanho normal!)
    bonePuffTimer = 0.78;
  };

  const triggerBiteChomp = (variant?: CarameloAttackVariant) => {
    // Item 11: Novas variações de ataque do Caramelo (mordida rápida, giro chicote ou bote duplo alfa!)
    if (variant) {
      activeAttackVariant = variant;
    } else {
      const variants: CarameloAttackVariant[] = ['snap_bite', 'spin_whip', 'alpha_pounce'];
      activeAttackVariant = variants[attackCycleCounter % variants.length];
      attackCycleCounter += 1;
    }
    biteChompTimer = activeAttackVariant === 'alpha_pounce' ? 0.64 : 0.56;
  };

  const setBitePrepFactor = (factor: number) => {
    targetBitePrep = THREE.MathUtils.clamp(factor, 0, 1);
  };

  let defeatPoseFactor = 0;
  const setDefeatPose = (factor01: number) => {
    defeatPoseFactor = THREE.MathUtils.clamp(factor01, 0, 1);
  };

  let sadSitFactor = 0;
  const mudColorEntries: Array<{ mat: THREE.MeshToonMaterial; base: THREE.Color }> = [];
  const _mudCoatColor = new THREE.Color(0x5c3c1e);
  let lastMudLevel = -1;
  const setMudLevel = (level01: number) => {
    const clamped = THREE.MathUtils.clamp(level01, 0, 1);
    if (Math.abs(clamped - lastMudLevel) < 0.015) return;
    lastMudLevel = clamped;
    const blend = clamped * 0.44; // sujeira de barro suave preservando a pelagem/skin do Caramelo
    for (let i = 0; i < mudColorEntries.length; i++) {
      const e = mudColorEntries[i];
      e.mat.color.copy(e.base).lerp(_mudCoatColor, blend);
    }
  };

  const setSadSitPose = (factor01: number) => {
    sadSitFactor = THREE.MathUtils.clamp(factor01, 0, 1);
  };

  // Lágrimas cartoon sutis para a cutscene em que o Caramelo senta triste no chão quando o Motoboy foge!
  const sadTearVfxGroup = new THREE.Group();
  sadTearVfxGroup.name = 'CarameloSadTearVFX';
  sadTearVfxGroup.visible = false;
  visualHolder.add(sadTearVfxGroup);

  const tearScale = targetHeight / 0.72;
  const tearDropGeo = new THREE.SphereGeometry(0.013 * tearScale, 10, 8);
  tearDropGeo.scale(0.82, 1.38, 0.82);
  const tearMat = new THREE.MeshBasicMaterial({
    color: 0x38bdf8,
    transparent: true,
    opacity: 0.92,
  });
  const tearSpecMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.95,
  });
  const tearOutlineMat = new THREE.MeshBasicMaterial({
    color: 0x0c4a6e,
    side: THREE.BackSide,
    transparent: true,
    opacity: 0.9,
  });
  const tearSpecGeo = new THREE.SphereGeometry(0.0055 * tearScale, 6, 6);
  droneGeometriesToDispose.push(tearDropGeo, tearSpecGeo);
  materialsToDispose.push(tearMat, tearSpecMat, tearOutlineMat);

  const makeSadTearMesh = () => {
    const g = new THREE.Group();
    const drop = new THREE.Mesh(tearDropGeo, tearMat);
    const out = new THREE.Mesh(tearDropGeo, tearOutlineMat);
    out.scale.setScalar(1.22);
    const specDot = new THREE.Mesh(tearSpecGeo, tearSpecMat);
    specDot.position.set(0.005 * tearScale, 0.006 * tearScale, -0.011 * tearScale);
    g.add(drop, out, specDot);
    return g;
  };
  const sadLeftTear = makeSadTearMesh();
  const sadRightTear = makeSadTearMesh();
  sadTearVfxGroup.add(sadLeftTear, sadRightTear);

  // Item 5: Efeito Visual Cartoon 3D de Dentes se Fechando ("NHAC!") na frente do focinho do Caramelo!
  const biteTeethVfxGroup = new THREE.Group();
  biteTeethVfxGroup.name = 'CarameloSnappingTeethVFX';
  biteTeethVfxGroup.position.set(0, 0.74, -0.62);
  biteTeethVfxGroup.visible = false;
  visualHolder.add(biteTeethVfxGroup);

  const gumMat = new THREE.MeshToonMaterial({ color: 0xe11d48, gradientMap: getCarameloCartoonGradientMap() });
  const toothMat = new THREE.MeshToonMaterial({ color: 0xffffff, gradientMap: getCarameloCartoonGradientMap() });
  const snapFlashMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
  const snapCrimsonFlashMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
  const jawOutlineMat = new THREE.MeshBasicMaterial({ color: 0x090d16, side: THREE.BackSide });
  materialsToDispose.push(gumMat, toothMat, snapFlashMat, snapCrimsonFlashMat, jawOutlineMat);

  const upperJawPivot = new THREE.Group();
  const lowerJawPivot = new THREE.Group();
  biteTeethVfxGroup.add(upperJawPivot, lowerJawPivot);

  const gumGeo = new THREE.TorusGeometry(0.24, 0.056, 10, 18, Math.PI);
  const toothConeGeo = new THREE.ConeGeometry(0.048, 0.155, 8);
  const snapStarGeo = new THREE.OctahedronGeometry(0.19, 0);
  droneGeometriesToDispose.push(gumGeo, toothConeGeo, snapStarGeo);

  const upperGum = new THREE.Mesh(gumGeo, gumMat);
  upperGum.rotation.x = Math.PI * 0.5;
  const upperGumOutline = new THREE.Mesh(gumGeo, jawOutlineMat);
  upperGumOutline.scale.setScalar(1.12);
  upperGum.add(upperGumOutline);
  upperJawPivot.add(upperGum);

  const lowerGum = new THREE.Mesh(gumGeo, gumMat);
  lowerGum.rotation.x = Math.PI * 0.5;
  const lowerGumOutline = new THREE.Mesh(gumGeo, jawOutlineMat);
  lowerGumOutline.scale.setScalar(1.12);
  lowerGum.add(lowerGumOutline);
  lowerJawPivot.add(lowerGum);

  for (let tIdx = -3; tIdx <= 3; tIdx++) {
    const ang = (tIdx / 3.2) * (Math.PI * 0.44);
    const tx = Math.sin(ang) * 0.24;
    const tz = -Math.cos(ang) * 0.24;
    const isFang = Math.abs(tIdx) === 2;
    const tScaleY = isFang ? 1.55 : 1.08;
    const tScaleXZ = isFang ? 1.22 : 1.0;

    const uTooth = new THREE.Mesh(toothConeGeo, toothMat);
    uTooth.position.set(tx, -0.072 * tScaleY, tz);
    uTooth.rotation.x = Math.PI;
    uTooth.scale.set(tScaleXZ, tScaleY, tScaleXZ);
    const uToothHull = new THREE.Mesh(toothConeGeo, jawOutlineMat);
    uToothHull.scale.setScalar(1.14);
    uTooth.add(uToothHull);
    upperJawPivot.add(uTooth);

    const lTooth = new THREE.Mesh(toothConeGeo, toothMat);
    lTooth.position.set(tx, 0.072 * tScaleY, tz);
    lTooth.scale.set(tScaleXZ, tScaleY, tScaleXZ);
    const lToothHull = new THREE.Mesh(toothConeGeo, jawOutlineMat);
    lToothHull.scale.setScalar(1.14);
    lTooth.add(lToothHull);
    lowerJawPivot.add(lTooth);
  }

  const snapFlashStar = new THREE.Mesh(snapStarGeo, snapFlashMat);
  snapFlashStar.scale.set(1.65, 1.0, 0.65);
  const snapOuterBurst = new THREE.Mesh(snapStarGeo, snapCrimsonFlashMat);
  snapOuterBurst.scale.setScalar(1.38);
  snapOuterBurst.rotation.z = Math.PI / 4;
  snapFlashStar.add(snapOuterBurst);
  biteTeethVfxGroup.add(snapFlashStar);

  // =========================================================================
  // CARAMELO DIABO (MODO EXTREMO: INFERNO) — CHIFRES, OLHOS AMEAÇADORES,
  // ASAS DEMONÍACAS PARCIALMENTE ENCOLHIDAS NAS COSTAS + BAFORADA DE FOGO!
  // =========================================================================
  let fireBreathPhase: CarameloFireBreathPhase = 'idle';
  let fireBreathProgress = 0;
  let fireBreathHasTarget = false;
  const fireBreathTargetWorld = new THREE.Vector3();
  const _fireTargetLocal = new THREE.Vector3();
  const _fireAimDir = new THREE.Vector3();
  const _fireForwardNegZ = new THREE.Vector3(0, 0, -1);
  const fireBreathVfxGroup = new THREE.Group();
  fireBreathVfxGroup.name = 'CarameloDiabo_FireBreathVFX';
  fireBreathVfxGroup.position.set(0, 0.72, -0.54);
  fireBreathVfxGroup.visible = false;
  visualHolder.add(fireBreathVfxGroup);

  const fireChargeOrb = new THREE.Group();
  const fireBlastStream = new THREE.Group();
  fireChargeOrb.scale.setScalar(0.0001);
  fireBlastStream.scale.setScalar(0.0001);
  const fireEmberMeshes: THREE.Mesh[] = [];
  const firePuffMeshes: THREE.Mesh[] = [];
  const fireShockRings: THREE.Mesh[] = [];
  const fireJetUniforms = {
    uTime: { value: 0 },
    uIntensity: { value: 1 },
  };
  fireBreathVfxGroup.add(fireChargeOrb, fireBlastStream);

  const setFireBreathState = (
    phase: CarameloFireBreathPhase,
    progress01: number,
    targetWorldPos?: THREE.Vector3
  ) => {
    fireBreathPhase = phase;
    fireBreathProgress = THREE.MathUtils.clamp(progress01, 0, 1);
    if (targetWorldPos) {
      fireBreathHasTarget = true;
      fireBreathTargetWorld.copy(targetWorldPos);
    } else if (phase === 'idle') {
      fireBreathHasTarget = false;
    }
  };

  // O modelo nativo caramelo_diabo.glb já possui chifres e asas demoníacas esculpidos na malha 3D!

  // 3. Construção da Baforada de Fogo Cinematográfica (Shader Volumétrico Turbulento 3 Camadas + Ondas de Choque + Fagulhas Velozes)
  {
    const makeFireJetShaderMat = (
      innerColorHex: number,
      midColorHex: number,
      outerColorHex: number,
      opacityGain: number,
      turbulenceAmp: number,
      scrollSpeed: number,
    ): THREE.ShaderMaterial => {
      const mat = new THREE.ShaderMaterial({
        uniforms: {
          uTime: fireJetUniforms.uTime,
          uIntensity: fireJetUniforms.uIntensity,
          uInnerCol: { value: new THREE.Color(innerColorHex) },
          uMidCol: { value: new THREE.Color(midColorHex) },
          uOuterCol: { value: new THREE.Color(outerColorHex) },
          uOpacityGain: { value: opacityGain },
          uTurbAmp: { value: turbulenceAmp },
          uScrollSpeed: { value: scrollSpeed },
        },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
        vertexShader: `
          uniform float uTime;
          uniform float uTurbAmp;
          uniform float uScrollSpeed;
          varying vec2 vUv;
          varying vec3 vViewNorm;
          varying vec3 vViewDir;
          void main() {
            vUv = uv;
            float axial = 1.0 - uv.y;
            float radialAngle = uv.x * 6.2831853;
            vec3 pos = position;
            float waveA = sin(axial * 13.5 - uTime * uScrollSpeed + radialAngle * 2.0);
            float waveB = cos(axial * 21.0 - uTime * (uScrollSpeed * 1.35) - radialAngle * 3.0);
            float disp = (waveA * 0.62 + waveB * 0.38) * uTurbAmp * smoothstep(0.06, 0.82, axial);
            vec2 radialDir = length(pos.xy) > 0.0001 ? normalize(pos.xy) : vec2(0.0);
            pos.xy += radialDir * disp + vec2(sin(axial * 9.0 - uTime * 19.0), cos(axial * 8.0 - uTime * 17.0)) * (uTurbAmp * 0.45 * axial);
            vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
            vViewNorm = normalize(normalMatrix * normal);
            vViewDir = normalize(-mvPos.xyz);
            gl_Position = projectionMatrix * mvPos;
          }
        `,
        fragmentShader: `
          uniform float uTime;
          uniform float uIntensity;
          uniform vec3 uInnerCol;
          uniform vec3 uMidCol;
          uniform vec3 uOuterCol;
          uniform float uOpacityGain;
          uniform float uScrollSpeed;
          varying vec2 vUv;
          varying vec3 vViewNorm;
          varying vec3 vViewDir;

          float hash21(vec2 p) {
            p = fract(p * vec2(123.34, 456.21));
            p += dot(p, p + 45.32);
            return fract(p.x * p.y);
          }

          float vnoise(vec2 p) {
            vec2 i = floor(p);
            vec2 f = fract(p);
            vec2 u = f * f * (3.0 - 2.0 * f);
            float a = hash21(i);
            float b = hash21(i + vec2(1.0, 0.0));
            float c = hash21(i + vec2(0.0, 1.0));
            float d = hash21(i + vec2(1.0, 1.0));
            return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);
          }

          void main() {
            float axial = clamp(1.0 - vUv.y, 0.0, 1.0);
            float theta = vUv.x * 6.2831853;
            vec2 flowCoord = vec2(sin(theta + axial * 4.2) * 1.45 + vUv.x * 3.0, axial * 5.2 - uTime * (uScrollSpeed * 0.36));
            float n1 = vnoise(flowCoord * 2.4);
            float n2 = vnoise(flowCoord * 5.4 + vec2(1.7, -uTime * 3.5));
            float turb = n1 * 0.65 + n2 * 0.35;

            float tongueCutoff = smoothstep(0.18, 0.94, axial + (turb - 0.5) * 0.42);
            float tipFade = 1.0 - smoothstep(0.58, 1.0, axial + (0.45 - turb) * 0.28);
            float mouthFade = smoothstep(0.0, 0.09, axial);
            float fresnel = pow(clamp(abs(dot(normalize(vViewNorm), normalize(vViewDir))), 0.0, 1.0), 0.72);

            float heat = clamp((1.0 - tongueCutoff) * 0.68 + turb * 0.52, 0.0, 1.0);
            vec3 col = mix(uOuterCol, uMidCol, smoothstep(0.18, 0.62, heat));
            col = mix(col, uInnerCol, smoothstep(0.56, 0.96, heat) * (1.0 - axial * 0.42));

            float alpha = mouthFade * tipFade * fresnel * (0.48 + turb * 0.68) * uOpacityGain * uIntensity;
            if (alpha <= 0.01) discard;
            gl_FragColor = vec4(col * (1.0 + (1.0 - axial) * 0.45), clamp(alpha, 0.0, 0.98));
          }
        `,
      });
      materialsToDispose.push(mat);
      return mat;
    };

    const jetCoreShaderMat = makeFireJetShaderMat(0xffffff, 0xfef08a, 0xf97316, 0.96, 0.08, 34.0);
    const jetMidShaderMat = makeFireJetShaderMat(0xfef08a, 0xfb923c, 0xef4444, 0.88, 0.16, 26.0);
    const jetOuterShaderMat = makeFireJetShaderMat(0xf97316, 0xea580c, 0x991b1b, 0.76, 0.24, 20.0);

    const coreWhiteMat = new THREE.MeshBasicMaterial({
      color: 0xfffbeb,
      transparent: true,
      opacity: 0.98,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const coreYellowMat = new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.94,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const midOrangeMat = new THREE.MeshBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0.88,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const outerRedMat = new THREE.MeshBasicMaterial({
      color: 0xdc2626,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const emberGlowMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const darkSootMat = new THREE.MeshBasicMaterial({
      color: 0x291512,
      transparent: true,
      opacity: 0.54,
      depthWrite: false,
    });
    materialsToDispose.push(
      coreWhiteMat,
      coreYellowMat,
      midOrangeMat,
      outerRedMat,
      emberGlowMat,
      darkSootMat
    );

    // Esfera de energia acumulando na boca + coroa radiante (Fase 'charge')
    const orbCoreGeo = new THREE.SphereGeometry(0.14, 12, 12);
    const orbOuterGeo = new THREE.SphereGeometry(0.24, 12, 12);
    const orbRingGeo = new THREE.TorusGeometry(0.27, 0.032, 8, 20);
    droneGeometriesToDispose.push(orbCoreGeo, orbOuterGeo, orbRingGeo);

    const orbCore = new THREE.Mesh(orbCoreGeo, coreWhiteMat);
    const orbOuter = new THREE.Mesh(orbOuterGeo, coreYellowMat);
    const orbRing = new THREE.Mesh(orbRingGeo, midOrangeMat);
    const orbRing2 = new THREE.Mesh(orbRingGeo, coreYellowMat);
    orbRing2.rotation.y = Math.PI / 2;
    fireChargeOrb.add(orbCore, orbOuter, orbRing, orbRing2);

    // Jato de Fogo Volumétrico 3 Camadas com Shader Turbulento apontando para -Z (boca em z=0 -> ponta em -Z)
    const innerJetGeo = new THREE.CylinderGeometry(0.06, 0.42, 5.4, 18, 12, true);
    innerJetGeo.rotateX(Math.PI / 2);
    innerJetGeo.translate(0, 0, -2.7);

    const midJetGeo = new THREE.CylinderGeometry(0.11, 0.78, 6.4, 20, 14, true);
    midJetGeo.rotateX(Math.PI / 2);
    midJetGeo.translate(0, 0, -3.2);

    const outerJetGeo = new THREE.CylinderGeometry(0.17, 1.18, 7.2, 22, 14, true);
    outerJetGeo.rotateX(Math.PI / 2);
    outerJetGeo.translate(0, 0, -3.6);

    const flameRingGeo = new THREE.TorusGeometry(0.46, 0.055, 8, 20);
    const emberGeo = new THREE.OctahedronGeometry(0.075, 0);
    const puffGeo = new THREE.SphereGeometry(0.23, 8, 8);
    droneGeometriesToDispose.push(innerJetGeo, midJetGeo, outerJetGeo, flameRingGeo, emberGeo, puffGeo);

    const innerJet = new THREE.Mesh(innerJetGeo, jetCoreShaderMat);
    const midJet = new THREE.Mesh(midJetGeo, jetMidShaderMat);
    const outerJet = new THREE.Mesh(outerJetGeo, jetOuterShaderMat);
    fireBlastStream.add(outerJet, midJet, innerJet);

    // Anéis de choque / plasma de fogo contínuo
    for (let r = 0; r < 6; r++) {
      const fRing = new THREE.Mesh(flameRingGeo, r % 2 === 0 ? coreWhiteMat : coreYellowMat);
      fRing.position.set(0, 0, -0.7 - r * 1.1);
      fRing.scale.setScalar(0.42 + r * 0.22);
      fireBlastStream.add(fRing);
      fireShockRings.push(fRing);
    }

    // Puffs incandescentes + fumaça quente saindo da rajada
    for (let pIdx = 0; pIdx < 18; pIdx++) {
      const puffMat =
        pIdx % 5 === 0
          ? darkSootMat
          : pIdx % 4 === 0
          ? coreWhiteMat
          : pIdx % 3 === 0
          ? coreYellowMat
          : pIdx % 2 === 0
          ? midOrangeMat
          : outerRedMat;
      const puffMesh = new THREE.Mesh(puffGeo, puffMat);
      fireBlastStream.add(puffMesh);
      firePuffMeshes.push(puffMesh);
    }

    // Fagulhas e rastos velozes saltando para fora do cone
    for (let e = 0; e < 26; e++) {
      const emb = new THREE.Mesh(
        emberGeo,
        e % 3 === 0 ? coreWhiteMat : e % 2 === 0 ? coreYellowMat : emberGlowMat
      );
      fireBlastStream.add(emb);
      fireEmberMeshes.push(emb);
    }
  }

  // =========================================================================
  // OLHOS COM BRILHO VERMELHO ANAMÓRFICO ESTILO ANIME (CARAMELO DIABO)
  // Cravados milimetricamente nas órbitas oculares do osso Head 3D!
  // =========================================================================
  const isDiaboSpec = isDiaboCarameloId(spec.id);
  const diaboEyesGroup = new THREE.Group();
  diaboEyesGroup.name = 'CarameloDiabo_RedEyesGlow';
  diaboEyesGroup.visible = isDiaboSpec;
  visualHolder.add(diaboEyesGroup);

  const rightEyeHeadLocal = new THREE.Vector3(0.1039, 0.2859, 0.0549);
  const leftEyeHeadLocal = new THREE.Vector3(0.0621, 0.2825, -0.0695);

  const flareTexture = getAnimeRedFlareTexture();
  const flareMat = new THREE.SpriteMaterial({
    map: flareTexture,
    color: 0xffffff,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    transparent: true,
  });
  materialsToDispose.push(flareMat);

  const rightEyeFlare = new THREE.Sprite(flareMat);
  rightEyeFlare.scale.set(0.34, 0.17, 1.0);
  const leftEyeFlare = new THREE.Sprite(flareMat);
  leftEyeFlare.scale.set(0.34, 0.17, 1.0);
  diaboEyesGroup.add(rightEyeFlare, leftEyeFlare);

  const corneaGeo = new THREE.SphereGeometry(0.022, 10, 8);
  const pupilDotGeo = new THREE.SphereGeometry(0.010, 8, 6);
  droneGeometriesToDispose.push(corneaGeo, pupilDotGeo);
  const corneaMat = new THREE.MeshBasicMaterial({ color: 0xff0522 });
  const corneaWhiteMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  materialsToDispose.push(corneaMat, corneaWhiteMat);

  const rightEyeMesh = new THREE.Mesh(corneaGeo, corneaMat);
  const rightPupilMesh = new THREE.Mesh(pupilDotGeo, corneaWhiteMat);
  rightPupilMesh.position.z = -0.013;
  rightEyeMesh.add(rightPupilMesh);

  const leftEyeMesh = new THREE.Mesh(corneaGeo, corneaMat);
  const leftPupilMesh = new THREE.Mesh(pupilDotGeo, corneaWhiteMat);
  leftPupilMesh.position.z = -0.013;
  leftEyeMesh.add(leftPupilMesh);

  diaboEyesGroup.add(rightEyeMesh, leftEyeMesh);

  // =========================================================================
  // SUPER CARAMELO — VISÃO LASER CARTOON VERMELHA COM BRILHO SUAVE + IMPACTO!
  // =========================================================================
  let eyeLaserPhase: CarameloFireBreathPhase = 'idle';
  let eyeLaserProgress = 0;
  let eyeLaserHasExplicitTarget = false;
  const eyeLaserTargetWorld = new THREE.Vector3();

  const eyeLaserVfxGroup = new THREE.Group();
  eyeLaserVfxGroup.name = 'SuperCaramelo_EyeLaserVFX';
  eyeLaserVfxGroup.visible = false;
  root.add(eyeLaserVfxGroup);

  const setEyeLaserState = (
    phase: CarameloFireBreathPhase,
    progress01: number,
    targetWorldPos?: THREE.Vector3
  ) => {
    eyeLaserPhase = phase;
    eyeLaserProgress = THREE.MathUtils.clamp(progress01, 0, 1);
    if (targetWorldPos) {
      eyeLaserHasExplicitTarget = true;
      eyeLaserTargetWorld.copy(targetWorldPos);
    } else if (phase === 'idle') {
      eyeLaserHasExplicitTarget = false;
    }
  };

  // Materiais cartoon vermelhos + brilho suave (additive glow) para o laser do Super Cão
  const superLaserCoreMat = new THREE.MeshBasicMaterial({
    color: 0xffe4e6,
    transparent: true,
    opacity: 0.98,
  });
  const superLaserMidMat = new THREE.MeshBasicMaterial({
    color: 0xef4444,
    transparent: true,
    opacity: 0.94,
  });
  const superLaserGlowMat = new THREE.MeshBasicMaterial({
    color: 0xff2200,
    transparent: true,
    opacity: 0.34,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const superLaserScorchRingMat = new THREE.MeshBasicMaterial({
    color: 0x7f1d1d,
    transparent: true,
    opacity: 0.82,
    depthWrite: false,
  });
  const superLaserEyeOrbMat = new THREE.MeshBasicMaterial({
    color: 0xff1e2d,
    transparent: true,
    opacity: 0.96,
  });
  const superLaserFlareMat = new THREE.SpriteMaterial({
    map: flareTexture,
    color: 0xff4444,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    transparent: true,
    opacity: 0.9,
  });
  materialsToDispose.push(
    superLaserCoreMat,
    superLaserMidMat,
    superLaserGlowMat,
    superLaserScorchRingMat,
    superLaserEyeOrbMat,
    superLaserFlareMat
  );

  const superEyeOrbGeo = new THREE.SphereGeometry(0.024, 10, 8);
  const superBeamCoreGeo = new THREE.CylinderGeometry(0.015, 0.019, 1, 10, 1, false);
  superBeamCoreGeo.rotateX(Math.PI / 2);
  superBeamCoreGeo.translate(0, 0, 0.5);
  const superBeamMidGeo = new THREE.CylinderGeometry(0.042, 0.056, 1, 12, 1, false);
  superBeamMidGeo.rotateX(Math.PI / 2);
  superBeamMidGeo.translate(0, 0, 0.5);
  const superBeamGlowGeo = new THREE.CylinderGeometry(0.095, 0.125, 1, 12, 1, false);
  superBeamGlowGeo.rotateX(Math.PI / 2);
  superBeamGlowGeo.translate(0, 0, 0.5);
  const superScorchDiscGeo = new THREE.CircleGeometry(0.46, 18);
  superScorchDiscGeo.rotateX(-Math.PI / 2);
  const superImpactRingGeo = new THREE.TorusGeometry(0.32, 0.055, 8, 18);
  superImpactRingGeo.rotateX(Math.PI / 2);
  const superImpactSparkGeo = new THREE.OctahedronGeometry(0.075, 0);
  droneGeometriesToDispose.push(
    superEyeOrbGeo,
    superBeamCoreGeo,
    superBeamMidGeo,
    superBeamGlowGeo,
    superScorchDiscGeo,
    superImpactRingGeo,
    superImpactSparkGeo
  );

  const superLeftEyeOrb = new THREE.Mesh(superEyeOrbGeo, superLaserEyeOrbMat);
  const superRightEyeOrb = new THREE.Mesh(superEyeOrbGeo, superLaserEyeOrbMat);
  const superLeftEyeFlare = new THREE.Sprite(superLaserFlareMat);
  superLeftEyeFlare.scale.set(0.38, 0.22, 1);
  const superRightEyeFlare = new THREE.Sprite(superLaserFlareMat);
  superRightEyeFlare.scale.set(0.38, 0.22, 1);
  eyeLaserVfxGroup.add(superLeftEyeOrb, superRightEyeOrb, superLeftEyeFlare, superRightEyeFlare);

  const buildSingleBeamGroup = () => {
    const g = new THREE.Group();
    const glow = new THREE.Mesh(superBeamGlowGeo, superLaserGlowMat);
    const mid = new THREE.Mesh(superBeamMidGeo, superLaserMidMat);
    const core = new THREE.Mesh(superBeamCoreGeo, superLaserCoreMat);
    g.add(glow, mid, core);
    return g;
  };
  const superLeftBeamGroup = buildSingleBeamGroup();
  const superRightBeamGroup = buildSingleBeamGroup();
  eyeLaserVfxGroup.add(superLeftBeamGroup, superRightBeamGroup);

  const superLaserImpactGroup = new THREE.Group();
  const superScorchDisc = new THREE.Mesh(superScorchDiscGeo, superLaserScorchRingMat);
  superScorchDisc.position.y = 0.015;
  const superImpactCore = new THREE.Mesh(superEyeOrbGeo, superLaserCoreMat);
  superImpactCore.scale.set(6.5, 4.0, 6.5);
  const superImpactHalo = new THREE.Mesh(superImpactRingGeo, superLaserGlowMat);
  superImpactHalo.position.y = 0.04;
  const superImpactRingInner = new THREE.Mesh(superImpactRingGeo, superLaserMidMat);
  superImpactRingInner.position.y = 0.05;
  superImpactRingInner.scale.setScalar(0.62);
  superLaserImpactGroup.add(superScorchDisc, superImpactCore, superImpactHalo, superImpactRingInner);

  const superLaserSparks: THREE.Mesh[] = [];
  for (let spIdx = 0; spIdx < 10; spIdx++) {
    const spMesh = new THREE.Mesh(
      superImpactSparkGeo,
      spIdx % 3 === 0 ? superLaserCoreMat : spIdx % 2 === 0 ? superLaserMidMat : superLaserGlowMat
    );
    superLaserImpactGroup.add(spMesh);
    superLaserSparks.push(spMesh);
  }
  eyeLaserVfxGroup.add(superLaserImpactGroup);

  // Partículas convergentes de carga + anéis de pulso viajando pelos feixes (efeito cinematográfico sem pesar FPS!)
  const superChargeParticles: THREE.Mesh[] = [];
  for (let cpIdx = 0; cpIdx < 8; cpIdx++) {
    const cpMesh = new THREE.Mesh(
      superEyeOrbGeo,
      cpIdx % 2 === 0 ? superLaserCoreMat : superLaserMidMat
    );
    cpMesh.visible = false;
    eyeLaserVfxGroup.add(cpMesh);
    superChargeParticles.push(cpMesh);
  }

  const superBeamPulseRings: THREE.Mesh[] = [];
  const superBeamPulseGeo = new THREE.TorusGeometry(0.085, 0.018, 6, 14);
  droneGeometriesToDispose.push(superBeamPulseGeo);
  for (let brIdx = 0; brIdx < 4; brIdx++) {
    const ringMesh = new THREE.Mesh(
      superBeamPulseGeo,
      brIdx % 2 === 0 ? superLaserCoreMat : superLaserGlowMat
    );
    ringMesh.visible = false;
    eyeLaserVfxGroup.add(ringMesh);
    superBeamPulseRings.push(ringMesh);
  }

  const _laserHeadTmp = new THREE.Vector3();
  const _laserLeftEyeTmp = new THREE.Vector3();
  const _laserRightEyeTmp = new THREE.Vector3();
  const _laserTargetLocalTmp = new THREE.Vector3();
  const _laserDirTmp = new THREE.Vector3();
  const _laserMidEyeTmp = new THREE.Vector3();
  const _laserUpY = new THREE.Vector3(0, 1, 0);
  const _laserForwardZ = new THREE.Vector3(0, 0, 1);

  // =========================================================================
  // BRASAS / FAGULHAS DAS ASAS E PARTÍCULAS PRETAS DA BRASA NEGRA (1 INSTANCEDMESH!)
  // (Sem fogo nas patas e sem fogo no rabo conforme especificação)
  // =========================================================================
  const isBrasaNegraSpec = spec.id === 'caramelo_diabo_abissal';
  const _muzzleLeftPos = new THREE.Vector3();
  const _muzzleRightPos = new THREE.Vector3();
  const wingEmberGeo = new THREE.OctahedronGeometry(isBrasaNegraSpec ? 0.024 : 0.018, 0);
  droneGeometriesToDispose.push(wingEmberGeo);

  const diaboEmberInstancedMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: isBrasaNegraSpec ? 0.95 : 0.94,
    blending: isBrasaNegraSpec ? THREE.NormalBlending : THREE.AdditiveBlending,
    depthWrite: false,
  });
  materialsToDispose.push(diaboEmberInstancedMat);

  interface DiaboWingEmberParticle {
    pos: THREE.Vector3;
    vel: THREE.Vector3;
    life: number;
    maxLife: number;
    baseScale: number;
    side: -1 | 1;
    isAuraParticle: boolean;
    colorHex: number;
  }
  const diaboWingEmbers: DiaboWingEmberParticle[] = [];
  let diaboEmberInstanced: THREE.InstancedMesh | null = null;
  const _diaboEmberDummy = new THREE.Object3D();
  const _diaboEmberCol = new THREE.Color();

  const respawnDiaboEmber = (
    wEmber: DiaboWingEmberParticle,
    wingFlap: number,
    activeSpeed: number,
    speedTrailBlend: number
  ) => {
    const sideX = wEmber.side;
    if (wEmber.isAuraParticle) {
      wEmber.pos.set(
        sideX * (0.14 + Math.random() * 0.24),
        0.16 + Math.random() * 0.56,
        (Math.random() - 0.5) * 0.62
      );
      wEmber.vel.set(
        sideX * (0.08 + Math.random() * 0.24) + (Math.random() - 0.5) * 0.14,
        0.38 + Math.random() * 0.55,
        speedTrailBlend * (1.2 + Math.random() * 1.4) + (Math.random() - 0.5) * 0.22 + activeSpeed * 0.14
      );
    } else {
      const spanT = 0.22 + Math.random() * 0.16;
      wEmber.pos.set(
        sideX * spanT,
        0.64 + wingFlap * 0.28 * (spanT / 0.36) + (Math.random() - 0.5) * 0.05,
        0.36 + (Math.random() - 0.5) * 0.10
      );
      wEmber.vel.set(
        sideX * (0.2 + Math.random() * 0.35),
        0.45 + Math.random() * 0.65,
        speedTrailBlend * (1.1 + Math.random() * 1.5) + (Math.random() - 0.5) * 0.25 + activeSpeed * 0.16
      );
    }
  };

  if (isDiaboSpec) {
    const paletteHex = isBrasaNegraSpec
      ? [0x030305, 0x07070b, 0x0f0f15, 0x18181f]
      : [0xfef08a, 0xfb923c, 0xef4444];
    const emberCount = isBrasaNegraSpec ? 56 : 28;
    for (let wep = 0; wep < emberCount; wep++) {
      const side = wep % 2 === 0 ? 1 : -1;
      const isAuraParticle = isBrasaNegraSpec && wep >= 32;
      const maxLife = isBrasaNegraSpec ? 0.55 + (wep / emberCount) * 0.55 : 0.40 + (wep / emberCount) * 0.45;
      const p: DiaboWingEmberParticle = {
        pos: new THREE.Vector3(0, -10, 0),
        vel: new THREE.Vector3(0, 0, 0),
        life: ((wep % 14) / 14) * maxLife,
        maxLife,
        baseScale: isBrasaNegraSpec ? 1.15 + Math.random() * 0.85 : 0.85 + Math.random() * 0.55,
        side,
        isAuraParticle,
        colorHex: paletteHex[wep % paletteHex.length],
      };
      respawnDiaboEmber(p, 0, 0, 0);
      p.pos.addScaledVector(p.vel, p.life * 0.65);
      diaboWingEmbers.push(p);
    }

    if (diaboWingEmbers.length > 0) {
      diaboEmberInstanced = new THREE.InstancedMesh(
        wingEmberGeo,
        diaboEmberInstancedMat,
        diaboWingEmbers.length
      );
      diaboEmberInstanced.name = isBrasaNegraSpec
        ? 'CarameloBrasaNegra_BlackParticles'
        : 'CarameloDiabo_WingEmberParticles';
      diaboEmberInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      diaboEmberInstanced.frustumCulled = false;
      for (let idx = 0; idx < diaboWingEmbers.length; idx++) {
        diaboEmberInstanced.setColorAt(idx, _diaboEmberCol.setHex(diaboWingEmbers[idx].colorHex));
      }
      if (diaboEmberInstanced.instanceColor) {
        diaboEmberInstanced.instanceColor.needsUpdate = true;
      }
      visualHolder.add(diaboEmberInstanced);
    }
  }

  // =========================================================================
  // CAPA HEROICA DO SUPER CARAMELO COM FÍSICA DE PANO + FORRO VERMELHO RUBI
  // Exterior preto c/ bordas vermelhas & ícone de osso; interior vermelho vivo;
  // ancoragem exata em Spine2/Neck com gola, física Verlet FPS-independente
  // e colisão anatômica completa pelo dorso/quadril/cauda sem atravessar!
  // =========================================================================
  interface CapeNode {
    x: number;
    y: number;
    z: number;
    ox: number;
    oy: number;
    oz: number;
    pinned: boolean;
    relCollarU: number;
  }

  interface CapeConstraint {
    i1: number;
    i2: number;
    restDist: number;
  }

  let superCapeGeo: THREE.BufferGeometry | null = null;
  const superCapeNodes: CapeNode[] = [];
  const superCapeConstraints: CapeConstraint[] = [];
  const CAPE_COLS = 7;
  const CAPE_ROWS = 10;
  const _capeAnchorLocal = new THREE.Vector3();
  const _capeSpine2World = new THREE.Vector3();
  const _capeNeckWorld = new THREE.Vector3();
  const _capeSpine0Local = new THREE.Vector3();
  const _capeSpine1Local = new THREE.Vector3();
  const _capeHipsLocal = new THREE.Vector3();
  const _capeTailBaseLocal = new THREE.Vector3();
  const _capeFwdTmp = new THREE.Vector3();
  const _capeRightTmp = new THREE.Vector3();
  const _capeWorldDown = new THREE.Vector3();
  const _capeInvHolderQuat = new THREE.Quaternion();
  let superCollarGroup: THREE.Group | null = null;

  if (isSuperSpec) {
    const capeScale = targetHeight / 0.72;
    const capeOuterMat = new THREE.MeshToonMaterial({
      map: getSuperCapeTexture(),
      gradientMap,
      side: THREE.FrontSide,
      shadowSide: THREE.DoubleSide,
    });
    const capeInnerMat = new THREE.MeshToonMaterial({
      map: getSuperCapeLiningTexture(),
      gradientMap,
      side: THREE.BackSide,
    });
    materialsToDispose.push(capeOuterMat, capeInnerMat);

    superCapeGeo = new THREE.BufferGeometry();
    const positions = new Float32Array(CAPE_COLS * CAPE_ROWS * 3);
    const uvs = new Float32Array(CAPE_COLS * CAPE_ROWS * 2);
    const indices: number[] = [];

    const topWidth = 0.29 * capeScale;
    const bottomWidth = 0.46 * capeScale;
    const capeLength = 0.68 * capeScale;
    // Posição inicial dorsal acima da cernelha real do Super Cão (superfície Z=-0.205 tem Y=0.558)
    const restAnchorY = 0.58 * capeScale;
    const restAnchorZ = -0.205 * capeScale;

    for (let r = 0; r < CAPE_ROWS; r++) {
      const v = r / (CAPE_ROWS - 1);
      const rowWidth = topWidth + (bottomWidth - topWidth) * v;
      for (let c = 0; c < CAPE_COLS; c++) {
        const u = c / (CAPE_COLS - 1);
        const idx = r * CAPE_COLS + c;
        const sideAbs = Math.abs(u - 0.5) * 2.0;

        const nx = (u - 0.5) * rowWidth;
        const nz = restAnchorZ + v * capeLength + sideAbs * 0.025 * capeScale;
        const dorsalArcY = restAnchorY - v * 0.145 * capeScale - Math.pow(sideAbs, 1.4) * 0.068 * capeScale;
        const ny = dorsalArcY;

        superCapeNodes.push({
          x: nx,
          y: ny,
          z: nz,
          ox: nx,
          oy: ny,
          oz: nz,
          pinned: r === 0,
          relCollarU: u,
        });

        positions[idx * 3] = nx;
        positions[idx * 3 + 1] = ny;
        positions[idx * 3 + 2] = nz;

        uvs[idx * 2] = u;
        uvs[idx * 2 + 1] = 1.0 - v;
      }
    }

    for (let r = 0; r < CAPE_ROWS - 1; r++) {
      for (let c = 0; c < CAPE_COLS - 1; c++) {
        const i0 = r * CAPE_COLS + c;
        const i1 = i0 + 1;
        const i2 = (r + 1) * CAPE_COLS + c;
        const i3 = i2 + 1;
        indices.push(i0, i2, i1);
        indices.push(i1, i2, i3);
      }
    }

    const posAttr = new THREE.BufferAttribute(positions, 3);
    posAttr.setUsage(THREE.DynamicDrawUsage);
    superCapeGeo.setAttribute('position', posAttr);
    superCapeGeo.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
    superCapeGeo.setIndex(indices);
    superCapeGeo.computeVertexNormals();
    droneGeometriesToDispose.push(superCapeGeo);

    // Dois meshes compartilhando a mesma BufferGeometry: 0 overhead de vértice e forro interno real!
    const superCapeOuterMesh = new THREE.Mesh(superCapeGeo, capeOuterMat);
    superCapeOuterMesh.name = 'SuperCaramelo_HeroCapeOuter';
    superCapeOuterMesh.castShadow = true;
    superCapeOuterMesh.receiveShadow = false;

    const superCapeInnerMesh = new THREE.Mesh(superCapeGeo, capeInnerMat);
    superCapeInnerMesh.name = 'SuperCaramelo_HeroCapeInner';
    superCapeInnerMesh.castShadow = false;
    superCapeInnerMesh.receiveShadow = false;

    visualHolder.add(superCapeOuterMesh, superCapeInnerMesh);

    // Gola e Broche de Ouro no Pescoço (envolvendo a base do pescoço por fora dos ombros!)
    superCollarGroup = new THREE.Group();
    superCollarGroup.name = 'SuperCaramelo_Collar';
    const collarRingGeo = new THREE.TorusGeometry(0.132 * capeScale, 0.015 * capeScale, 8, 22);
    collarRingGeo.rotateX(Math.PI * 0.24);
    const collarMat = new THREE.MeshToonMaterial({
      color: 0xdc2626,
      gradientMap,
    });
    const collarMesh = new THREE.Mesh(collarRingGeo, collarMat);
    superCollarGroup.add(collarMesh);

    const broochGeo = new THREE.OctahedronGeometry(0.032 * capeScale, 0);
    broochGeo.scale(1.2, 0.9, 0.7);
    const broochMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      metalness: 0.88,
      roughness: 0.22,
      emissive: 0x78350f,
      emissiveIntensity: 0.35,
    });
    const broochMesh = new THREE.Mesh(broochGeo, broochMat);
    broochMesh.position.set(0, -0.052 * capeScale, -0.118 * capeScale);
    superCollarGroup.add(broochMesh);

    droneGeometriesToDispose.push(collarRingGeo, broochGeo);
    materialsToDispose.push(collarMat, broochMat);
    visualHolder.add(superCollarGroup);

    // Restrições estruturais, de cisalhamento e de dobra
    const addDistConstraint = (idxA: number, idxB: number) => {
      const nA = superCapeNodes[idxA];
      const nB = superCapeNodes[idxB];
      const dist = Math.hypot(nB.x - nA.x, nB.y - nA.y, nB.z - nA.z);
      superCapeConstraints.push({ i1: idxA, i2: idxB, restDist: dist });
    };

    for (let r = 0; r < CAPE_ROWS; r++) {
      for (let c = 0; c < CAPE_COLS; c++) {
        const i0 = r * CAPE_COLS + c;
        if (c < CAPE_COLS - 1) addDistConstraint(i0, i0 + 1);
        if (r < CAPE_ROWS - 1) addDistConstraint(i0, i0 + CAPE_COLS);
        if (r < CAPE_ROWS - 1 && c < CAPE_COLS - 1) {
          addDistConstraint(i0, i0 + CAPE_COLS + 1);
          addDistConstraint(i0 + 1, i0 + CAPE_COLS);
        }
        if (r < CAPE_ROWS - 2) {
          addDistConstraint(i0, i0 + CAPE_COLS * 2);
        }
      }
    }
  }

  const update = (
    dt: number,
    speedMs: number,
    steerLean = 0,
    jumpY = 0,
    isRolling = false
  ) => {
    const clampedDt = Math.min(0.05, Math.max(0, dt));
    const activeSpeed = Math.max(0, speedMs);
    idleClock = (idleClock + clampedDt) % 628.3185;

    // Animação calculada das Asas do Caramelo Diabo (bate para cima e para baixo suave e fluido sem tocar o dorso)
    if (isDiaboCarameloId(spec.id)) {
      const flapSpeed = activeSpeed > 0.25 ? (7.8 + activeSpeed * 0.24) : 4.6;
      wingFlapClock = (wingFlapClock + clampedDt * flapSpeed) % 628.3185;
      // Curva com harmônico secundário suave para dar sensação aerodinâmica de pena e membrana
      const primaryFlap = Math.sin(wingFlapClock) * 0.38;
      const harmonicFlap = Math.sin(wingFlapClock * 2.0 - 0.4) * 0.05;
      diaboWingUniforms.uWingFlapAngle.value = primaryFlap + harmonicFlap;
    }

    // Batimento bem fluido e orgânico das asinhas do Caramelo Supremo Alfa (caramelo_skin2):
    // Suave e gracioso na Garagem/Idle, rápido e aerodinâmico na corrida, caindo devagar quando triste!
    if (spec.id === 'caramelo_skin2') {
      const sadSlow = 1.0 - THREE.MathUtils.clamp(sadSitFactor, 0, 1) * 0.72;
      const alfaFlapSpeed = (activeSpeed > 0.25 ? 8.2 + Math.min(activeSpeed, 22) * 0.22 : 4.8) * sadSlow;
      wingFlapClock = (wingFlapClock + clampedDt * alfaFlapSpeed) % 628.3185;
      const flapAmp = (activeSpeed > 0.25 ? 0.46 : 0.36) * sadSlow;
      const primaryBeat = Math.sin(wingFlapClock) * flapAmp;
      const downstrokeSnap = Math.sin(wingFlapClock * 2.0 - 0.65) * (flapAmp * 0.18);
      const liftBias = (activeSpeed > 0.25 ? 0.14 : 0.08) * sadSlow - sadSitFactor * 0.18;
      alfaWingUniforms.uAlfaWingAngle.value = primaryBeat + downstrokeSnap + liftBias;
      alfaWingUniforms.uAlfaWingClock.value = wingFlapClock;
    }

    if (bonePuffTimer > 0) {
      bonePuffTimer = Math.max(0, bonePuffTimer - clampedDt);
    }
    if (biteChompTimer > 0) {
      biteChompTimer = Math.max(0, biteChompTimer - clampedDt);
    }
    smoothBitePrep = THREE.MathUtils.lerp(
      smoothBitePrep,
      targetBitePrep,
      1 - Math.exp(-11 * clampedDt)
    );

    const estJumpVy = clampedDt > 0.0001 ? (jumpY - prevJumpY) / clampedDt : 0;
    if (prevJumpY > 0.05 && jumpY <= 0.02) {
      landingDipVel = THREE.MathUtils.clamp(-estJumpVy * 0.045, 0.14, 0.42);
    }
    prevJumpY = jumpY;
    const landSpringAcc = -landingDip * 145.0 - landingDipVel * 17.5;
    landingDipVel += landSpringAcc * clampedDt;
    landingDip = THREE.MathUtils.clamp(landingDip + landingDipVel * clampedDt, -0.06, 0.24);

    const isRunning = activeSpeed > 0.25 && sadSitFactor < 0.75;
    const locomotionFade = 1.0 - THREE.MathUtils.smoothstep(sadSitFactor, 0.05, 0.75);
    const effectiveSpeed = activeSpeed * locomotionFade;

    // Transição fluida entre Idle Breathing -> Walk Loop -> Run Loop (+ Run Lean Left/Right nas curvas)
    const targetWalkBlend =
      effectiveSpeed > 0.2 ? THREE.MathUtils.clamp((effectiveSpeed - 0.2) / 1.8, 0, 1) : 0;
    const targetRunBlend =
      effectiveSpeed > 2.4 ? THREE.MathUtils.clamp((effectiveSpeed - 2.4) / 3.4, 0, 1) : 0;
    walkBlend = THREE.MathUtils.lerp(walkBlend, targetWalkBlend, 1 - Math.exp(-10 * clampedDt));
    runBlend = THREE.MathUtils.lerp(runBlend, targetRunBlend, 1 - Math.exp(-10 * clampedDt));
    const moveBlend = Math.max(walkBlend, runBlend);

    // Ciclos de fase sincronizados com a velocidade real (Run Loop nativo FBX = 0.40s -> ~2.5Hz)
    idleCycleU = (idleCycleU + clampedDt * 1.0) % 1.0;
    if (walkBlend > 0.01) {
      const walkCyclesPerSec = THREE.MathUtils.clamp(1.25 + effectiveSpeed * 0.26, 1.35, 2.55);
      walkCycleU = (walkCycleU + clampedDt * walkCyclesPerSec) % 1.0;
    }
    if (runBlend > 0.01 || isRunning) {
      const runCyclesPerSec = THREE.MathUtils.clamp(
        1.75 + effectiveSpeed * 0.072 + smoothBitePrep * 0.24,
        1.85,
        3.75
      );
      cycleU = (cycleU + clampedDt * runCyclesPerSec) % 1.0;
    }

    const twoPiU = cycleU * Math.PI * 2;
    const airBlend = THREE.MathUtils.clamp((jumpY - 0.06) / 0.34, 0, 1);
    const groundRunWeight = moveBlend * (1.0 - airBlend * 0.65);

    // Avalia o clipe retargetado (Idle Breathing / Walk Loop / Run Loop + Lean Left & Right) sem alocações GC!
    evaluateBlendedLocomotionPose(
      retargetScratch,
      idleCycleU,
      walkCycleU,
      cycleU,
      walkBlend * (1.0 - runBlend),
      runBlend,
      steerLean
    );

    const idleWeight = (1.0 - moveBlend) * (1.0 - sadSitFactor);
    const targetSuperHover =
      isSuperSpec && !isRunning && jumpY <= 0.02 && defeatPoseFactor <= 0.01 && sadSitFactor <= 0.01
        ? 1.0
        : 0.0;
    const hoverBlendRate = targetSuperHover > superHoverBlend ? 3.4 : 7.8;
    superHoverBlend = THREE.MathUtils.lerp(
      superHoverBlend,
      targetSuperHover,
      1 - Math.exp(-hoverBlendRate * clampedDt)
    );
    const superHoverY =
      superHoverBlend > 0.002
        ? (0.024 + Math.sin(idleClock * 1.55) * 0.015 + Math.sin(idleClock * 0.82 + 0.4) * 0.005) *
          superHoverBlend
        : 0;
    const superIdlePawBias = isSuperSpec ? idleWeight * (0.45 + superHoverBlend * 0.55) : 0;
    const hWaveL = Math.sin(idleClock * 1.65 - 0.35) * 0.042 * superIdlePawBias;
    const hWaveR = Math.sin(idleClock * 1.65 + 0.55) * 0.042 * superIdlePawBias;
    const hHindL = Math.sin(idleClock * 1.55 + 0.2) * 0.036 * superIdlePawBias;
    const hHindR = Math.sin(idleClock * 1.55 + 1.05) * 0.036 * superIdlePawBias;

    // Aditivos biomecânicos sutis para preparação de mordida, aterrissagem, pulo e ataques
    const landKneeFlex = Math.max(0, landingDip) * 1.15;
    const prepForeArmBias = -0.10 * smoothBitePrep - landKneeFlex * 0.32;
    const prepArmBias = 0.09 * smoothBitePrep + landKneeFlex * 0.25;
    const prepHindUpBias = 0.11 * smoothBitePrep - landKneeFlex * 0.28;
    const prepHindLegBias = -0.12 * smoothBitePrep + landKneeFlex * 0.36;

    const airAnimScale = 1.0 - airBlend * 0.62;
    const limbG = rigMap.limbGain * airAnimScale;
    const pawG = rigMap.distalPawGain * airAnimScale;
    const spineG = rigMap.spineGain * (1.0 - airBlend * 0.35);

    const chompDuration = activeAttackVariant === 'alpha_pounce' ? 0.64 : 0.56;
    const chompNorm = biteChompTimer > 0 ? biteChompTimer / chompDuration : 0;
    const chompProgress = biteChompTimer > 0 ? 1.0 - chompNorm : 0;
    const swipeWave =
      chompNorm > 0 && activeAttackVariant === 'alpha_pounce'
        ? Math.sin(chompProgress * Math.PI) * 0.46
        : 0;

    // 1. Pata Dianteira Esquerda (FL) e Direita (FR) dirigidas pelos FBX retargetados
    applyWorldDeltaToRetargetBone(
      flShoulder,
      retargetScratch.quats[JOINT_FL_SHOULDER],
      limbG,
      airBlend * 0.16 + superHoverBlend * 0.03
    );
    applyWorldDeltaToRetargetBone(
      flArm,
      retargetScratch.quats[JOINT_FL_ARM],
      limbG,
      prepArmBias + airBlend * 0.26 + superHoverBlend * 0.075 + hWaveL + swipeWave
    );
    applyWorldDeltaToRetargetBone(
      flForeArm,
      retargetScratch.quats[JOINT_FL_FOREARM],
      limbG * 0.92,
      prepForeArmBias - airBlend * 0.24 - superHoverBlend * 0.12 - hWaveL * 0.6
    );
    applyWorldDeltaToRetargetBone(
      flHand,
      retargetScratch.quats[JOINT_FL_HAND],
      pawG,
      -airBlend * 0.12 - superHoverBlend * 0.055 + hWaveL * 0.32
    );

    applyWorldDeltaToRetargetBone(
      frShoulder,
      retargetScratch.quats[JOINT_FR_SHOULDER],
      limbG,
      airBlend * 0.14 + superHoverBlend * 0.025
    );
    applyWorldDeltaToRetargetBone(
      frArm,
      retargetScratch.quats[JOINT_FR_ARM],
      limbG,
      prepArmBias + airBlend * 0.22 + superHoverBlend * 0.055 + hWaveR + swipeWave
    );
    applyWorldDeltaToRetargetBone(
      frForeArm,
      retargetScratch.quats[JOINT_FR_FOREARM],
      limbG * 0.92,
      prepForeArmBias - airBlend * 0.26 - superHoverBlend * 0.10 - hWaveR * 0.6
    );
    applyWorldDeltaToRetargetBone(
      frHand,
      retargetScratch.quats[JOINT_FR_HAND],
      pawG,
      -airBlend * 0.14 - superHoverBlend * 0.045 + hWaveR * 0.32
    );

    // 2. Patas Traseiras (HL / HR) dirigidas pelos FBX retargetados
    if (rigMap.hipsAtFloor) {
      // Em caramelo_novo1 (tripoRoot no chão), compõe parte da inclinação da pelve na raiz da coxa
      _qCombinedA
        .copy(retargetScratch.quats[JOINT_HIPS])
        .slerp(retargetScratch.quats[JOINT_HL_UPLEG], 0.0);
      _qCombinedB
        .identity()
        .slerp(retargetScratch.quats[JOINT_HIPS], 0.55)
        .multiply(retargetScratch.quats[JOINT_HL_UPLEG])
        .normalize();
      applyWorldDeltaToRetargetBone(
        hlUpLeg,
        _qCombinedB,
        limbG,
        prepHindUpBias - airBlend * 0.32 - superHoverBlend * 0.09 + hHindL
      );
      _qCombinedB
        .identity()
        .slerp(retargetScratch.quats[JOINT_HIPS], 0.55)
        .multiply(retargetScratch.quats[JOINT_HR_UPLEG])
        .normalize();
      applyWorldDeltaToRetargetBone(
        hrUpLeg,
        _qCombinedB,
        limbG,
        prepHindUpBias - airBlend * 0.28 - superHoverBlend * 0.07 + hHindR
      );
    } else {
      applyWorldDeltaToRetargetBone(
        hlUpLeg,
        retargetScratch.quats[JOINT_HL_UPLEG],
        limbG,
        prepHindUpBias - airBlend * 0.32 - superHoverBlend * 0.09 + hHindL
      );
      applyWorldDeltaToRetargetBone(
        hrUpLeg,
        retargetScratch.quats[JOINT_HR_UPLEG],
        limbG,
        prepHindUpBias - airBlend * 0.28 - superHoverBlend * 0.07 + hHindR
      );
    }

    applyWorldDeltaToRetargetBone(
      hlLeg,
      retargetScratch.quats[JOINT_HL_LEG],
      limbG * 0.92,
      prepHindLegBias + airBlend * 0.14 + superHoverBlend * 0.08 - hHindL * 0.52
    );
    applyWorldDeltaToRetargetBone(
      hlFoot,
      retargetScratch.quats[JOINT_HL_FOOT],
      pawG,
      -airBlend * 0.20 - superHoverBlend * 0.08
    );

    applyWorldDeltaToRetargetBone(
      hrLeg,
      retargetScratch.quats[JOINT_HR_LEG],
      limbG * 0.92,
      prepHindLegBias + airBlend * 0.12 + superHoverBlend * 0.065 - hHindR * 0.52
    );
    applyWorldDeltaToRetargetBone(
      hrFoot,
      retargetScratch.quats[JOINT_HR_FOOT],
      pawG,
      -airBlend * 0.18 - superHoverBlend * 0.07
    );

    // 3. Uniforms apenas para malhas estáticas (sem esqueleto) + partículas da skin Fênix
    staticIdleUniforms.uIdleTime.value = idleClock;
    staticIdleUniforms.uIdleWeight.value = idleWeight;
    staticIdleUniforms.uRunPhase.value = twoPiU;
    staticIdleUniforms.uRunWeight.value = groundRunWeight;

    if (goldSparkleMeshes.length > 0) {
      for (let i = 0; i < goldSparkleMeshes.length; i++) {
        const gs = goldSparkleMeshes[i];
        const t = idleClock * gs.speed + gs.phase;
        const orbitAngle = gs.phase + idleClock * (gs.speed * 0.45);
        gs.mesh.position.set(
          Math.cos(orbitAngle) * gs.orbitRadius + Math.sin(t * 1.5) * 0.025,
          gs.basePos.y + Math.sin(t * 1.8) * 0.065,
          Math.sin(orbitAngle) * gs.orbitRadius + Math.cos(t * 1.5) * 0.025
        );
        gs.mesh.rotation.x = t * gs.rotSpeed;
        gs.mesh.rotation.y = t * gs.rotSpeed * 1.2;
        const pulse = 0.55 + Math.abs(Math.sin(t * 2.2)) * 0.75;
        gs.mesh.scale.setScalar(pulse);
      }
    }

    const idleBreath = Math.sin(idleClock * 2.4) * 0.018 * idleWeight;
    const idleHeadLookYaw = isSuperSpec
      ? (Math.sin(idleClock * 0.88) * 0.34 + Math.sin(idleClock * 0.39) * 0.12) * idleWeight
      : (Math.sin(idleClock * 1.15) * 0.22 + Math.sin(idleClock * 0.48) * 0.10) * idleWeight;
    const idleHeadTiltNod = isSuperSpec
      ? (Math.sin(idleClock * 1.65) * 0.048 + Math.cos(idleClock * 0.92) * 0.024) * idleWeight
      : (Math.sin(idleClock * 1.95) * 0.056 + Math.cos(idleClock * 3.4) * 0.02) * idleWeight;

    // Piscar natural dos olhos a cada ~3.4 segundos (compatível com os olhos 3D / headRig)
    const blinkCycle = idleClock % 3.4;
    const isBlinking = blinkCycle > 3.22 && blinkCycle < 3.36;
    if (isDiaboSpec) {
      const blinkScaleY = isBlinking ? 0.12 : 1.0;
      rightEyeMesh.scale.y = blinkScaleY;
      leftEyeMesh.scale.y = blinkScaleY;
    }

    // 4. Pelve, Coluna e Peito retargetados com preservação exata de altura do tronco!
    if (rigMap.hipsAtFloor) {
      // caramelo_novo1: combina pelve + spineLower em tripoSpine_0 e spineMid + chest em tripoHead_0
      _qCombinedA
        .copy(retargetScratch.quats[JOINT_HIPS])
        .multiply(retargetScratch.quats[JOINT_SPINE_LOWER])
        .normalize();
      _qCombinedB
        .copy(retargetScratch.quats[JOINT_SPINE_MID])
        .multiply(retargetScratch.quats[JOINT_CHEST])
        .normalize();
      applyWorldDeltaToRetargetBone(
        rigMap.spine,
        _qCombinedA,
        spineG * 0.72,
        idleBreath - smoothBitePrep * 0.06 + landingDip * 0.16
      );
      applyWorldDeltaToRetargetBone(
        rigMap.chest,
        _qCombinedB,
        spineG * 0.82,
        -smoothBitePrep * 0.04
      );
    } else if (rigMap.spineMid) {
      // caramelo_super (Mixamo 3 vértebras: Spine -> Spine1 -> Spine2)
      applyWorldDeltaToRetargetBone(
        rigMap.hips,
        retargetScratch.quats[JOINT_HIPS],
        spineG,
        smoothBitePrep * 0.05 - landingDip * 0.16
      );
      applyWorldDeltaToRetargetBone(
        rigMap.spine,
        retargetScratch.quats[JOINT_SPINE_LOWER],
        spineG,
        idleBreath - smoothBitePrep * 0.05 + landingDip * 0.18
      );
      applyWorldDeltaToRetargetBone(
        rigMap.spineMid,
        retargetScratch.quats[JOINT_SPINE_MID],
        spineG,
        idleBreath * 0.5
      );
      applyWorldDeltaToRetargetBone(
        rigMap.chest,
        retargetScratch.quats[JOINT_CHEST],
        spineG,
        -smoothBitePrep * 0.04 - superHoverBlend * 0.03
      );
    } else {
      // 8 GLBs padrão e caramelo_novo2 (2 vértebras: Spine=spineLower, Chest=spineMid*chest — preserva altura do peito!)
      applyWorldDeltaToRetargetBone(
        rigMap.hips,
        retargetScratch.quats[JOINT_HIPS],
        spineG,
        smoothBitePrep * 0.05 - landingDip * 0.16
      );
      applyWorldDeltaToRetargetBone(
        rigMap.spine,
        retargetScratch.quats[JOINT_SPINE_LOWER],
        spineG,
        idleBreath - smoothBitePrep * 0.05 + landingDip * 0.18
      );
      _qCombinedB
        .copy(retargetScratch.quats[JOINT_SPINE_MID])
        .multiply(retargetScratch.quats[JOINT_CHEST])
        .normalize();
      applyWorldDeltaToRetargetBone(
        rigMap.chest,
        _qCombinedB,
        spineG,
        idleBreath * 0.45 - smoothBitePrep * 0.04
      );
    }

    // 5. Pescoço e Cabeça (contra-estabilização nativa do FBX + olhar de curva, garagem e ataques!)
    const turnLookYaw = THREE.MathUtils.clamp(-steerLean * 0.14, -0.22, 0.22) + idleHeadLookYaw;
    const chompSnap =
      chompNorm > 0 ? Math.sin(chompNorm * Math.PI * 4.0) * 0.34 * chompNorm : 0;
    const prepHeadReach = smoothBitePrep * 0.18;
    const attackHeadYaw =
      chompNorm > 0
        ? activeAttackVariant === 'spin_whip'
          ? Math.sin(chompProgress * Math.PI * 2.0) * 0.36
          : activeAttackVariant === 'alpha_pounce'
          ? Math.sin(chompProgress * Math.PI * 4.0) * 0.18
          : Math.sin(chompNorm * Math.PI * 6.0) * 0.14 * chompNorm
        : 0;

    if (rigMap.neck && rigMap.head) {
      applyWorldDeltaToRetargetBone(
        rigMap.neck,
        retargetScratch.quats[JOINT_NECK],
        spineG,
        idleHeadTiltNod * 0.55 + prepHeadReach * 0.75 + chompSnap * 0.62,
        turnLookYaw * 0.42 + attackHeadYaw * 0.55
      );
      applyWorldDeltaToRetargetBone(
        rigMap.head,
        retargetScratch.quats[JOINT_HEAD],
        spineG,
        idleHeadTiltNod * 0.55 + prepHeadReach * 0.85 + chompSnap * 1.12 + (isBlinking ? 0.016 * idleWeight : 0),
        turnLookYaw * 0.62 + attackHeadYaw
      );
    } else if (rigMap.head) {
      // Osso único pescoço+cabeça (caramelo_novo1 bone_3): compõe neck * head para manter o olhar sempre nivelado!
      _qCombinedA
        .copy(retargetScratch.quats[JOINT_NECK])
        .multiply(retargetScratch.quats[JOINT_HEAD])
        .normalize();
      applyWorldDeltaToRetargetBone(
        rigMap.head,
        _qCombinedA,
        spineG,
        idleHeadTiltNod + prepHeadReach + chompSnap,
        turnLookYaw + attackHeadYaw
      );
    }

    // 6. Cauda fluida na corrida e no idle:
    // Em repouso (GLBs padrão e novo2), a cauda já aponta para baixo e sofre a inclinação +X da pelve (Hips)
    // durante o galope — sem compensação, ela caía reta entre as pernas traseiras.
    // Aqui contra-estabilizamos o pitch do Hips e levantamos a cauda para trás com onda aerodinâmica natural!
    const tailAttackWhip =
      chompNorm > 0 && activeAttackVariant === 'spin_whip'
        ? Math.sin(chompProgress * Math.PI * 3.0) * 0.50
        : 0;
    const hq = retargetScratch.quats[JOINT_HIPS];
    const hipsPitchX = Math.atan2(
      2 * (hq.w * hq.x + hq.y * hq.z),
      1 - 2 * (hq.x * hq.x + hq.y * hq.y)
    );
    const tailHipsCounterPitch = !rigMap.hipsAtFloor ? -hipsPitchX * rigMap.spineGain * 0.88 * moveBlend : 0;
    const tailBaseRunLift =
      rigMap.family === 'tripo_novo1'
        ? -0.20 * moveBlend
        : rigMap.family === 'tripo_novo2'
        ? -0.72 * moveBlend
        : -0.62 * moveBlend;
    const tailTipRunLift =
      rigMap.family === 'tripo_novo1'
        ? -0.14 * moveBlend
        : rigMap.family === 'tripo_novo2'
        ? -0.44 * moveBlend
        : -0.34 * moveBlend;
    const tailRunPitchWave0 = Math.sin(twoPiU - 0.85) * 0.18 * runBlend + Math.sin(walkCycleU * Math.PI * 2 - 0.6) * 0.08 * walkBlend * (1 - runBlend);
    const tailRunPitchWave1 = Math.sin(twoPiU - 1.65) * 0.24 * runBlend + Math.sin(walkCycleU * Math.PI * 2 - 1.3) * 0.11 * walkBlend * (1 - runBlend);
    const tailRunWag0 =
      (Math.sin(twoPiU * 1.0) * 0.15 + Math.sin(twoPiU * 2.0 - 0.4) * 0.05) * runBlend +
      Math.sin(walkCycleU * Math.PI * 2) * 0.18 * walkBlend * (1 - runBlend);
    const tailRunWag1 =
      (Math.sin(twoPiU * 1.0 - 0.72) * 0.22 + Math.sin(twoPiU * 2.0 - 1.1) * 0.07) * runBlend +
      Math.sin(walkCycleU * Math.PI * 2 - 0.65) * 0.24 * walkBlend * (1 - runBlend);

    const extraTailWag0 =
      tailRunWag0 +
      (Math.sin(idleClock * 4.6) * 0.16 + Math.sin(idleClock * 2.3) * 0.05) * idleWeight +
      Math.sin(idleClock * 16.0) * 0.08 * smoothBitePrep +
      tailAttackWhip;
    const extraTailWag1 =
      tailRunWag1 +
      (Math.sin(idleClock * 4.6 - 0.55) * 0.18 + Math.sin(idleClock * 2.3 - 0.5) * 0.05) * idleWeight +
      Math.sin(idleClock * 16.0 - 0.5) * 0.08 * smoothBitePrep +
      tailAttackWhip * 0.9;

    // Durante corrida, aplica retarget suavizado da cauda + contra-pitch do quadril + onda aerodinâmica fluida!
    const tailClipGain = THREE.MathUtils.lerp(0.85, 0.22, moveBlend);
    applyWorldDeltaToRetargetBone(
      tailRig,
      retargetScratch.quats[JOINT_TAIL0],
      tailClipGain,
      tailHipsCounterPitch + tailBaseRunLift + tailRunPitchWave0 - smoothBitePrep * 0.10 + chompNorm * 0.14,
      extraTailWag0
    );
    applyWorldDeltaToRetargetBone(
      tail1Rig,
      retargetScratch.quats[JOINT_TAIL1],
      tailClipGain,
      tailTipRunLift + tailRunPitchWave1,
      extraTailWag1
    );

    // 7. Oscilação vertical real da pelve vinda do FBX + compressão elástica + levitação do Super Caramelo
    const clipRootBounceY =
      retargetScratch.rootY * targetHeight * rigMap.rootYScale * (1.0 - airBlend * 0.78) * locomotionFade;
    const clipRootSurgeZ =
      retargetScratch.rootZ * targetHeight * 0.42 * runBlend * (1.0 - airBlend) * locomotionFade;
    const prepCrouchOffset = -0.044 * smoothBitePrep;
    const landBodyDipY = -Math.max(0, landingDip) * 0.15;
    const attackHopY =
      !isSuperSpec && chompNorm > 0
        ? activeAttackVariant === 'alpha_pounce'
          ? Math.sin(chompProgress * Math.PI) * 0.12
          : Math.sin(chompProgress * Math.PI) * 0.05
        : 0;
    orientationPivot.position.y =
      basePivotY + clipRootBounceY + prepCrouchOffset + landBodyDipY + attackHopY + superHoverY;
    orientationPivot.position.z = clipRootSurgeZ;

    // 7B. Pose Expressiva de Sentar Triste no Chão (quando o Motoboy foge na cutscene de derrota!)
    if (sadSitFactor > 0.005) {
      const sadPose = applySadSittingPose(rigMap, sadSitFactor, idleClock);
      orientationPivot.position.y = basePivotY + (sadPose.rootYDropNorm - 0.024 * sadSitFactor) * targetHeight;
      orientationPivot.position.z = 0;
    }

    // 4. Inclinação orgânica ao trocar entre as 3 faixas, preparação de bote, pulo, rasteira, DENTES SE FECHANDO e DERROTA CÔMICA!
    if (biteChompTimer > 0 && !isSuperSpec) {
      biteTeethVfxGroup.visible = true;
      const p = chompProgress;
      // Abre amplamente na antecipação e fecha com estalo firme ("NHAC!") duas vezes!
      const snapFreq = activeAttackVariant === 'alpha_pounce' ? 3.5 : 2.5;
      const snapWave = Math.abs(Math.cos(p * Math.PI * snapFreq));
      const jawOpenAngle = snapWave * 0.66 * (1.0 - p * 0.32);
      upperJawPivot.position.y = 0.04 + jawOpenAngle * 0.12;
      upperJawPivot.rotation.x = -jawOpenAngle;
      lowerJawPivot.position.y = -0.04 - jawOpenAngle * 0.12;
      lowerJawPivot.rotation.x = jawOpenAngle;

      const variantBoost =
        activeAttackVariant === 'alpha_pounce'
          ? 1.36
          : activeAttackVariant === 'spin_whip'
          ? 1.24
          : 1.18;
      const popScale = p < 0.14 ? p / 0.14 : p > 0.82 ? Math.max(0.01, (1.0 - p) / 0.18) : 1.08;
      biteTeethVfxGroup.scale.setScalar(popScale * variantBoost);
      biteTeethVfxGroup.rotation.z =
        activeAttackVariant === 'spin_whip' ? Math.sin(p * Math.PI * 2.0) * 0.28 : 0;
      const isClampedShut = jawOpenAngle < 0.16;
      snapFlashStar.visible = isClampedShut;
      if (isClampedShut) {
        snapFlashStar.rotation.z += clampedDt * 22.0;
        snapFlashStar.scale.setScalar((0.98 + Math.sin(p * 32.0) * 0.38) * (variantBoost * 0.9));
      }
    } else {
      biteTeethVfxGroup.visible = false;
      biteTeethVfxGroup.rotation.z = 0;
    }

    const spinWhipYaw =
      chompNorm > 0 && activeAttackVariant === 'spin_whip'
        ? Math.sin(chompProgress * Math.PI * 2.0) * 0.42
        : 0;
    const spinWhipRoll =
      chompNorm > 0 && activeAttackVariant === 'spin_whip'
        ? Math.sin(chompProgress * Math.PI * 2.0) * 0.18
        : 0;

    const targetRoll =
      sadSitFactor > 0.01
        ? 0
        : defeatPoseFactor > 0.01
          ? THREE.MathUtils.lerp(-steerLean * 0.19, Math.PI * 0.82, defeatPoseFactor)
          : -steerLean * 0.12 + spinWhipRoll;
    const targetYaw =
      sadSitFactor > 0.01
        ? 0
        : defeatPoseFactor > 0.01
          ? Math.sin(idleClock * 6.0) * 0.18 * defeatPoseFactor
          : -steerLean * 0.09 + spinWhipYaw;
    const targetPitch =
      sadSitFactor > 0.01
        ? 0
        : defeatPoseFactor > 0.01
          ? 0.14 * defeatPoseFactor
          : chompNorm > 0
            ? 0.15 * chompNorm
            : jumpY > 0.06
              ? THREE.MathUtils.clamp(0.22 - jumpY * 0.11, -0.16, 0.26)
              : isRolling
                ? -0.12
                : -0.055 * smoothBitePrep;

    if (defeatPoseFactor > 0.01 && sadSitFactor <= 0.01) {
      // Item 7: Derrota cômica própria do Caramelo (vira de barriga/lado com as patinhas pedalando no ar!)
      const paddle = Math.sin(idleClock * 18.0) * 0.42 * defeatPoseFactor;
      applySagittalBonePose(flArm, 0.35 + paddle);
      applySagittalBonePose(frArm, 0.35 - paddle);
      applySagittalBonePose(hlUpLeg, -0.35 - paddle);
      applySagittalBonePose(hrUpLeg, -0.35 + paddle);
      orientationPivot.position.y = basePivotY + 0.18 * defeatPoseFactor;
    }

    const smoothK = 1 - Math.exp(-10.5 * clampedDt);
    visualHolder.rotation.z = THREE.MathUtils.lerp(visualHolder.rotation.z, targetRoll, smoothK);
    visualHolder.rotation.y = THREE.MathUtils.lerp(visualHolder.rotation.y, targetYaw, smoothK);
    visualHolder.rotation.x = THREE.MathUtils.lerp(visualHolder.rotation.x, targetPitch, smoothK);

    // Curva elástica cartoon quando coleta Osso Branco: infla rápido nos primeiros 25% e desinfla macio até 0!
    let puffEnv = 0;
    if (bonePuffTimer > 0) {
      const p = 1.0 - bonePuffTimer / 0.78;
      const swell = p < 0.22 ? p / 0.22 : Math.pow(1.0 - (p - 0.22) / 0.78, 1.45);
      const wobble = 1.0 + Math.sin(p * Math.PI * 5.0) * 0.12 * (1.0 - p);
      puffEnv = swell * wobble;
    }

    const targetScaleY = (isRolling ? 0.62 : 1.0) * (1.0 + puffEnv * 0.28);
    const targetScaleXZ = (isRolling ? 1.14 : 1.0) * (1.0 + puffEnv * 0.42);
    visualHolder.scale.y = THREE.MathUtils.lerp(visualHolder.scale.y, targetScaleY, smoothK);
    visualHolder.scale.x = THREE.MathUtils.lerp(visualHolder.scale.x, targetScaleXZ, smoothK);
    visualHolder.scale.z = visualHolder.scale.x;

    // 5. Contato Realista de Solo: garante que as patas encostem firmemente no asfalto na corrida, idle e ao sentar triste!
    if (
      pawSensors.length > 0 &&
      jumpY <= 0.02 &&
      superHoverY <= 0.004 &&
      superHoverBlend <= 0.05 &&
      !isRolling &&
      defeatPoseFactor <= 0.01
    ) {
      orientationPivot.updateMatrixWorld(true);
      let minPawMargin = Infinity;
      for (let i = 0; i < pawSensors.length; i++) {
        const s = pawSensors[i];
        _pawWorldVec.setFromMatrixPosition(s.node.matrixWorld);
        visualHolder.worldToLocal(_pawWorldVec);
        const margin = _pawWorldVec.y - s.restY;
        if (margin < minPawMargin) {
          minPawMargin = margin;
        }
      }
      if (sadSitFactor > 0.05) {
        // Ao sentar no chão, assenta suavemente as patas e o corpo direto no asfalto (zero flutuar e zero afundar!)
        if (minPawMargin < 0) {
          orientationPivot.position.y += Math.min(0.22, -minPawMargin);
        } else if (minPawMargin > 0.004) {
          orientationPivot.position.y -= Math.min(0.16, minPawMargin * 0.92);
        }
      } else if (minPawMargin < 0) {
        orientationPivot.position.y += Math.min(0.14, -minPawMargin);
      } else if (minPawMargin < 0.075 && attackHopY <= 0.01) {
        // Assenta a pata mais baixa diretamente no solo durante a fase de apoio e impulsão
        orientationPivot.position.y -= Math.min(0.055, minPawMargin * 0.92);
      }
    }

    // 5A. Lágrimas cartoon sutis deslizando perto do focinho quando o Caramelo está sentado triste
    if (sadSitFactor > 0.42) {
      sadTearVfxGroup.visible = true;
      const tearAlpha = THREE.MathUtils.smoothstep(sadSitFactor, 0.42, 0.85);
      tearMat.opacity = 0.88 * tearAlpha;
      tearSpecMat.opacity = 0.95 * tearAlpha;
      tearOutlineMat.opacity = 0.82 * tearAlpha;

      const tScale = targetHeight / 0.72;
      if (headRig?.bone) {
        headRig.bone.updateWorldMatrix(true, false);
        _tempTearPos.setFromMatrixPosition(headRig.bone.matrixWorld);
        visualHolder.worldToLocal(_tempTearPos);
      } else {
        _tempTearPos.set(0, 0.48 * tScale, -0.28 * tScale);
      }
      const dropCycleL = (idleClock * 0.72) % 1.0;
      const dropCycleR = (idleClock * 0.72 + 0.48) % 1.0;
      const fallL = dropCycleL * dropCycleL * 0.11 * tScale;
      const fallR = dropCycleR * dropCycleR * 0.11 * tScale;
      const sL = Math.sin(dropCycleL * Math.PI) * tearAlpha;
      const sR = Math.sin(dropCycleR * Math.PI) * tearAlpha;

      sadLeftTear.position.set(
        _tempTearPos.x - 0.048 * tScale,
        _tempTearPos.y + 0.036 * tScale - fallL,
        _tempTearPos.z - 0.032 * tScale
      );
      sadLeftTear.scale.setScalar(Math.max(0.01, sL));

      sadRightTear.position.set(
        _tempTearPos.x + 0.048 * tScale,
        _tempTearPos.y + 0.036 * tScale - fallR,
        _tempTearPos.z - 0.032 * tScale
      );
      sadRightTear.scale.setScalar(Math.max(0.01, sR));
    } else {
      sadTearVfxGroup.visible = false;
    }

    // 5B. Atualiza os FX do Caramelo Diabo DEPOIS das rotações dos ossos e ajuste de solo (garante chamas milimétricas em Idle e Corrida!)
    if (isDiaboSpec) {
      if (headRig && headRig.bone) {
        headRig.bone.updateWorldMatrix(true, false);
        _tempEyePos.copy(rightEyeHeadLocal).applyMatrix4(headRig.bone.matrixWorld);
        visualHolder.worldToLocal(_tempEyePos);
        rightEyeFlare.position.copy(_tempEyePos);
        rightEyeMesh.position.copy(_tempEyePos);

        _tempEyePos.copy(leftEyeHeadLocal).applyMatrix4(headRig.bone.matrixWorld);
        visualHolder.worldToLocal(_tempEyePos);
        leftEyeFlare.position.copy(_tempEyePos);
        leftEyeMesh.position.copy(_tempEyePos);

        const eyeFlicker = 1.0 + Math.sin(idleClock * 22.0) * 0.14 + Math.cos(idleClock * 37.0) * 0.08;
        const flareScaleX = 0.34 * eyeFlicker;
        const flareScaleY = 0.17 * eyeFlicker;
        rightEyeFlare.scale.set(flareScaleX, flareScaleY, 1.0);
        leftEyeFlare.scale.set(flareScaleX, flareScaleY, 1.0);
      }

      const speedTrailBlend = THREE.MathUtils.clamp((activeSpeed - 0.25) / 10.0, 0, 1);

      // Sistema Unificado em InstancedMesh (1 draw call!) para brasas das asas / partículas pretas da Brasa Negra
      if (diaboEmberInstanced) {
        const wingFlap = diaboWingUniforms.uWingFlapAngle.value;
        for (let wep = 0; wep < diaboWingEmbers.length; wep++) {
          const wEmber = diaboWingEmbers[wep];
          wEmber.life += clampedDt;
          if (wEmber.life >= wEmber.maxLife) {
            wEmber.life = 0;
            respawnDiaboEmber(wEmber, wingFlap, activeSpeed, speedTrailBlend);
          } else {
            wEmber.pos.x += wEmber.vel.x * clampedDt;
            wEmber.pos.y += wEmber.vel.y * clampedDt;
            wEmber.pos.z += wEmber.vel.z * clampedDt;
            wEmber.vel.y += 0.35 * clampedDt;
          }

          const wLifeNorm = wEmber.life / wEmber.maxLife;
          const ws = Math.max(0.001, wEmber.baseScale * (1.0 - wLifeNorm));
          _diaboEmberDummy.position.copy(wEmber.pos);
          _diaboEmberDummy.scale.setScalar(ws);
          _diaboEmberDummy.rotation.set(idleClock * 7 + wep, idleClock * 5, wep);
          _diaboEmberDummy.updateMatrix();
          diaboEmberInstanced.setMatrixAt(wep, _diaboEmberDummy.matrix);
        }
        diaboEmberInstanced.instanceMatrix.needsUpdate = true;
      }
    }

    // 6. Item 2: Movimentação Orgânica, Livre e Independente dos Drones do Cachorrinho (Zero GC)
    // Circulam ao redor do personagem com variações reais de altura, distância, inclinação e correções de trajetória!
    if (cyberDrones.length > 0) {
      for (let i = 0; i < cyberDrones.length; i++) {
        const d = cyberDrones[i];
        d.orbitAngle = (d.orbitAngle + clampedDt * d.orbitSpeed) % (Math.PI * 2);
        d.wanderTimer -= clampedDt;
        if (d.wanderTimer <= 0) {
          // Pequenas correções autônomas de trajetória a cada 0.65..1.45s (dessincronizadas entre os drones)
          d.wanderTimer = 0.65 + Math.random() * 0.8;
          d.wanderX = (Math.random() - 0.5) * 0.28;
          d.wanderY = (Math.random() - 0.5) * 0.18;
          d.wanderZ = (Math.random() - 0.5) * 0.26;
        }

        const tA = idleClock * d.freqA + d.phase;
        const tB = idleClock * d.freqB + d.phase * 1.7;
        const tC = idleClock * d.freqC + i * 2.4;

        // Órbita elíptica suave circulando pelas laterais/arredores do cachorro, mantendo zona de exclusão central
        let desiredX =
          d.baseX * 0.55 +
          Math.cos(d.orbitAngle) * d.radiusX +
          Math.sin(tA) * 0.16 +
          d.wanderX -
          steerLean * 0.12;
        let desiredZ =
          d.baseZ * 0.5 +
          Math.sin(d.orbitAngle) * d.radiusZ +
          Math.cos(tB) * 0.14 +
          d.wanderZ;
        // Garante que nunca fiquem diretamente em cima da cabeça/dorso do cachorro
        const radialDist = Math.hypot(desiredX, desiredZ);
        const minSafeDist = 0.42;
        if (radialDist < minSafeDist) {
          const pushSign = i === 0 ? -1 : 1;
          const ang = radialDist > 0.01 ? Math.atan2(desiredZ, desiredX) : pushSign * 0.4;
          desiredX = Math.cos(ang) * minSafeDist;
          desiredZ = Math.sin(ang) * minSafeDist;
        }

        const desiredY =
          d.baseY +
          Math.sin(tA * 1.15) * 0.11 +
          Math.cos(tC) * 0.065 +
          d.wanderY +
          jumpY * 0.72;

        // Física de mola-amortecedor independente por drone para curvas orgânicas e desaceleração natural
        const stiffness = 11.5 + i * 2.2;
        const damping = 4.6 + i * 0.5;
        const ax = (desiredX - d.curX) * stiffness - d.vx * damping;
        const ay = (desiredY - d.curY) * stiffness - d.vy * damping;
        const az = (desiredZ - d.curZ) * stiffness - d.vz * damping;

        d.vx += ax * clampedDt;
        d.vy += ay * clampedDt;
        d.vz += az * clampedDt;

        d.curX += d.vx * clampedDt;
        d.curY += d.vy * clampedDt;
        d.curZ += d.vz * clampedDt;

        d.group.position.set(d.curX, d.curY, d.curZ);

        // Inclinação física reagindo à velocidade/aceleração do próprio drone + varredura do olhar
        const targetBankRoll = THREE.MathUtils.clamp(-d.vx * 0.48 - ax * 0.04, -0.45, 0.45);
        const targetPitchTilt = THREE.MathUtils.clamp(
          (isRunning ? -0.12 : -0.02) + d.vz * 0.35 + az * 0.03,
          -0.42,
          0.32
        );
        const targetScanYaw = THREE.MathUtils.clamp(
          -d.vx * 0.42 + Math.sin(tC * 0.85) * 0.26 - steerLean * 0.15,
          -0.65,
          0.65
        );

        const rotLerp = Math.min(1, clampedDt * 9.5);
        d.group.rotation.z = THREE.MathUtils.lerp(d.group.rotation.z, targetBankRoll, rotLerp);
        d.group.rotation.x = THREE.MathUtils.lerp(d.group.rotation.x, targetPitchTilt, rotLerp);
        d.group.rotation.y = THREE.MathUtils.lerp(d.group.rotation.y, targetScanYaw, rotLerp);

        const haloPulse = 0.86 + Math.sin(idleClock * (6.8 + i * 1.4) + d.phase) * 0.16;
        d.eyeHalo.scale.setScalar(haloPulse);

        const rotorSpeed = 36.0 + Math.hypot(d.vx, d.vy, d.vz) * 14.0;
        for (let r = 0; r < d.rotors.length; r++) {
          d.rotors[r].rotation.y = (d.rotors[r].rotation.y + clampedDt * rotorSpeed) % (Math.PI * 2);
        }
      }
    }

    // 7. Animação da Baforada de Fogo Cinematográfica (Ancorada na Boca do HeadRig + Shader Turbulento + Fagulhas Velozes)!
    if (fireBreathPhase !== 'idle') {
      fireBreathVfxGroup.visible = true;
      fireJetUniforms.uTime.value = idleClock;
      if (headRig && headRig.bone) {
        headRig.bone.updateWorldMatrix(true, false);
        _muzzleLeftPos.copy(leftEyeHeadLocal).applyMatrix4(headRig.bone.matrixWorld);
        _muzzleRightPos.copy(rightEyeHeadLocal).applyMatrix4(headRig.bone.matrixWorld);
        visualHolder.worldToLocal(_muzzleLeftPos);
        visualHolder.worldToLocal(_muzzleRightPos);
        fireBreathVfxGroup.position.set(
          (_muzzleLeftPos.x + _muzzleRightPos.x) * 0.5,
          (_muzzleLeftPos.y + _muzzleRightPos.y) * 0.5 - 0.055,
          Math.min(_muzzleLeftPos.z, _muzzleRightPos.z) - 0.14
        );
      }
      const p = fireBreathProgress;
      const flicker = 1.0 + Math.sin(idleClock * 42.0) * 0.14 + Math.cos(idleClock * 29.0) * 0.08;
      if (fireBreathPhase === 'charge') {
        fireChargeOrb.visible = true;
        fireBlastStream.visible = false;
        fireJetUniforms.uIntensity.value = p;
        const orbScale = Math.max(0.18, p * 1.52 * flicker);
        fireChargeOrb.scale.setScalar(orbScale);
        fireChargeOrb.rotation.z = idleClock * 18.0;
        fireChargeOrb.rotation.y = idleClock * 13.0;

        lowerJawPivot.rotation.x = THREE.MathUtils.lerp(0, -0.34, p);
        upperJawPivot.rotation.x = THREE.MathUtils.lerp(0, 0.14, p);
      } else if (fireBreathPhase === 'blast') {
        fireChargeOrb.visible = true;
        fireChargeOrb.scale.setScalar(1.36 * flicker);
        fireChargeOrb.rotation.z = idleClock * 26.0;
        fireBlastStream.visible = true;
        fireJetUniforms.uIntensity.value = 1.0;

        // Tremor orgânico de recuo na mandíbula aberta cuspindo fogo
        const jawShake = Math.sin(idleClock * 48.0) * 0.07;
        lowerJawPivot.rotation.x = -0.58 + jawShake;
        upperJawPivot.rotation.x = 0.22 - jawShake * 0.5;

        const extendCurve = 1.0 - Math.pow(Math.max(0, 1.0 - p * 3.8), 2.2);
        let aimScaleZ = (0.38 + extendCurve * 0.92) * flicker;
        if (fireBreathHasTarget) {
          _fireTargetLocal.copy(fireBreathTargetWorld);
          visualHolder.worldToLocal(_fireTargetLocal);
          _fireAimDir.subVectors(_fireTargetLocal, fireBreathVfxGroup.position);
          const aimDist = Math.max(0.85, _fireAimDir.length());
          _fireAimDir.normalize();
          fireBlastStream.quaternion.setFromUnitVectors(_fireForwardNegZ, _fireAimDir);
          aimScaleZ = THREE.MathUtils.clamp((aimDist / 6.2) * (0.45 + extendCurve * 0.62), 0.34, 1.38) * flicker;
        } else {
          fireBlastStream.quaternion.identity();
        }
        const widthXY = (0.98 + Math.sin(idleClock * 34.0) * 0.16) * (0.45 + extendCurve * 0.55);
        fireBlastStream.scale.set(widthXY, widthXY, aimScaleZ);

        // Anéis de choque / plasma avançando pelo feixe
        for (let r = 0; r < fireShockRings.length; r++) {
          const fRing = fireShockRings[r];
          const ringCycle = (idleClock * 6.4 + r * 0.19) % 1.0;
          fRing.position.z = -0.35 - ringCycle * 6.5;
          fRing.scale.setScalar((0.36 + ringCycle * 1.55) * flicker);
          fRing.rotation.z = idleClock * 10.0 + r * 1.25;
        }

        // Volutas incandescentes e fumaça quente dentro da rajada
        for (let pIdx = 0; pIdx < firePuffMeshes.length; pIdx++) {
          const puff = firePuffMeshes[pIdx];
          const cycle = (idleClock * (4.1 + (pIdx % 5) * 0.72) + pIdx * 0.17) % 1.0;
          const distZ = -0.25 - cycle * 6.9;
          const swirlX = Math.sin(cycle * 14.0 + pIdx * 1.6) * (0.08 + cycle * 0.72);
          const swirlY = Math.cos(cycle * 12.0 + pIdx * 1.4) * (0.06 + cycle * 0.45) + cycle * 0.42;
          puff.position.set(swirlX, swirlY, distZ);
          puff.rotation.set(idleClock * 11, idleClock * 15, cycle * 7);
          const env = cycle < 0.18 ? cycle / 0.18 : 1.0 - (cycle - 0.18) / 0.82;
          puff.scale.setScalar(Math.max(0.06, env * (0.95 + cycle * 0.75) * flicker));
        }

        // Fagulhas incandescentes alongadas em alta velocidade (motion streaks!)
        for (let e = 0; e < fireEmberMeshes.length; e++) {
          const emb = fireEmberMeshes[e];
          const cycle = (idleClock * (4.8 + (e % 4) * 0.9) + e * 0.21) % 1.0;
          const distZ = -0.32 - cycle * 7.2;
          const swirlAng = cycle * 11.0 + e * 1.65;
          const radius = (0.14 + cycle * 1.18) * (e % 2 === 0 ? 1 : -1);
          emb.position.set(
            Math.cos(swirlAng) * radius,
            Math.sin(swirlAng) * Math.abs(radius) + cycle * 0.56,
            distZ
          );
          emb.rotation.set(0.12 * Math.sin(swirlAng), 0.14 * Math.cos(swirlAng), idleClock * 14);
          const sBase = Math.max(0.14, (1.0 - cycle * 0.75) * 1.25);
          emb.scale.set(sBase * 0.62, sBase * 0.62, sBase * 3.1);
        }
      } else if (fireBreathPhase === 'dissipate') {
        fireChargeOrb.visible = false;
        fireBlastStream.visible = true;
        const fade = Math.max(0.01, 1.0 - p);
        fireJetUniforms.uIntensity.value = fade;
        let dissipateScaleZ = (0.72 + p * 0.35) * fade;
        if (fireBreathHasTarget) {
          _fireTargetLocal.copy(fireBreathTargetWorld);
          visualHolder.worldToLocal(_fireTargetLocal);
          _fireAimDir.subVectors(_fireTargetLocal, fireBreathVfxGroup.position);
          const aimDist = Math.max(0.85, _fireAimDir.length());
          _fireAimDir.normalize();
          fireBlastStream.quaternion.setFromUnitVectors(_fireForwardNegZ, _fireAimDir);
          dissipateScaleZ = THREE.MathUtils.clamp(aimDist / 6.2, 0.36, 1.32) * fade;
        } else {
          fireBlastStream.quaternion.identity();
        }
        fireBlastStream.scale.set(fade * 1.05, fade * 1.05, dissipateScaleZ);

        lowerJawPivot.rotation.x = THREE.MathUtils.lerp(-0.58, 0, p);
        upperJawPivot.rotation.x = THREE.MathUtils.lerp(0.22, 0, p);
      }
    } else {
      fireBreathVfxGroup.visible = false;
    }

    // 8. Animação da Visão Laser Vermelha Cartoon (com brilho suave + impacto no alvo/chão) do Super Caramelo!
    if (eyeLaserPhase !== 'idle') {
      eyeLaserVfxGroup.visible = true;
      root.updateWorldMatrix(true, false);
      headRig?.bone?.updateWorldMatrix(true, false);
      const p = eyeLaserProgress;
      const pScale = targetHeight / 0.72;
      const flicker = 1.0 + Math.sin(idleClock * 46.0) * 0.10 + Math.cos(idleClock * 31.0) * 0.06;

      if (headRig?.bone) {
        _laserLeftEyeTmp.copy(superLeftEyeHeadLocal).applyMatrix4(headRig.bone.matrixWorld);
        root.worldToLocal(_laserLeftEyeTmp);
        _laserRightEyeTmp.copy(superRightEyeHeadLocal).applyMatrix4(headRig.bone.matrixWorld);
        root.worldToLocal(_laserRightEyeTmp);
        _laserHeadTmp.setFromMatrixPosition(headRig.bone.matrixWorld);
        root.worldToLocal(_laserHeadTmp);
      } else {
        _laserHeadTmp.set(0, 0.54 * pScale, -0.32 * pScale);
        _laserLeftEyeTmp.set(
          _laserHeadTmp.x - 0.046 * pScale,
          _laserHeadTmp.y + 0.044 * pScale,
          _laserHeadTmp.z - 0.095 * pScale
        );
        _laserRightEyeTmp.set(
          _laserHeadTmp.x + 0.046 * pScale,
          _laserHeadTmp.y + 0.044 * pScale,
          _laserHeadTmp.z - 0.095 * pScale
        );
      }

      _laserMidEyeTmp.addVectors(_laserLeftEyeTmp, _laserRightEyeTmp).multiplyScalar(0.5);
      superLeftEyeOrb.position.copy(_laserLeftEyeTmp);
      superRightEyeOrb.position.copy(_laserRightEyeTmp);
      superLeftEyeFlare.position.copy(_laserLeftEyeTmp);
      superRightEyeFlare.position.copy(_laserRightEyeTmp);

      if (eyeLaserHasExplicitTarget) {
        _laserTargetLocalTmp.copy(eyeLaserTargetWorld);
        root.worldToLocal(_laserTargetLocalTmp);
      } else {
        _laserTargetLocalTmp.set(0, 0.04, -5.2);
      }

      if (eyeLaserPhase === 'charge') {
        superLeftBeamGroup.visible = false;
        superRightBeamGroup.visible = false;
        superLaserImpactGroup.visible = false;
        for (let brIdx = 0; brIdx < superBeamPulseRings.length; brIdx++) {
          superBeamPulseRings[brIdx].visible = false;
        }

        // Partículas de energia convergindo para os olhos durante a carga!
        for (let cpIdx = 0; cpIdx < superChargeParticles.length; cpIdx++) {
          const cp = superChargeParticles[cpIdx];
          cp.visible = true;
          const eyeOrigin = cpIdx % 2 === 0 ? _laserLeftEyeTmp : _laserRightEyeTmp;
          const cpProg = (p * 1.65 + cpIdx * 0.145) % 1.0;
          const radius = (1.0 - cpProg) * 0.24 * pScale;
          const angle = cpIdx * 1.18 + idleClock * 11.0;
          cp.position.set(
            eyeOrigin.x + Math.cos(angle) * radius,
            eyeOrigin.y + Math.sin(angle * 1.2) * radius * 0.85,
            eyeOrigin.z - Math.sin(angle) * radius * 0.65 - (1.0 - cpProg) * 0.06 * pScale
          );
          const cpScale = (0.45 + Math.sin(cpProg * Math.PI) * 0.85) * (1.0 - cpProg * 0.35) * pScale;
          cp.scale.setScalar(Math.max(0.08, cpScale));
        }

        const eyeGrow = 0.35 + p * 1.15 * flicker;
        superLeftEyeOrb.scale.setScalar(eyeGrow);
        superRightEyeOrb.scale.setScalar(eyeGrow);
        superLeftEyeFlare.scale.set(0.24 + p * 0.42, 0.12 + p * 0.18, 1);
        superRightEyeFlare.scale.set(0.24 + p * 0.42, 0.12 + p * 0.18, 1);
        superLaserFlareMat.opacity = 0.35 + p * 0.65;
        superLaserEyeOrbMat.opacity = 0.45 + p * 0.55;
      } else {
        for (let cpIdx = 0; cpIdx < superChargeParticles.length; cpIdx++) {
          superChargeParticles[cpIdx].visible = false;
        }

        const isDissipate = eyeLaserPhase === 'dissipate';
        const fade = isDissipate ? Math.max(0.01, 1.0 - p) : Math.min(1.0, 0.45 + p * 5.0);
        const beamPulse = (0.94 + Math.sin(idleClock * 52.0) * 0.14) * fade * pScale;

        superLeftEyeOrb.scale.setScalar((1.35 * flicker) * fade);
        superRightEyeOrb.scale.setScalar((1.35 * flicker) * fade);
        superLeftEyeFlare.scale.set(0.56 * fade, 0.24 * fade, 1);
        superRightEyeFlare.scale.set(0.56 * fade, 0.24 * fade, 1);
        superLaserFlareMat.opacity = 0.92 * fade;
        superLaserEyeOrbMat.opacity = 0.98 * fade;
        superLaserCoreMat.opacity = 0.98 * fade;
        superLaserMidMat.opacity = 0.92 * fade;
        superLaserGlowMat.opacity = 0.34 * fade;
        superLaserScorchRingMat.opacity = 0.80 * fade;

        // Mira feixe esquerdo no alvo + anéis de pulso viajando pelo feixe
        superLeftBeamGroup.visible = true;
        _laserDirTmp.subVectors(_laserTargetLocalTmp, _laserLeftEyeTmp);
        const distL = Math.max(0.2, _laserDirTmp.length());
        _laserDirTmp.normalize();
        superLeftBeamGroup.position.copy(_laserLeftEyeTmp);
        superLeftBeamGroup.quaternion.setFromUnitVectors(_laserForwardZ, _laserDirTmp);
        superLeftBeamGroup.scale.set(beamPulse, beamPulse, distL);

        for (let brIdx = 0; brIdx < superBeamPulseRings.length; brIdx += 2) {
          const ring = superBeamPulseRings[brIdx];
          const pulseT = (idleClock * (isDissipate ? 2.5 : 4.2) + brIdx * 0.25) % 1.0;
          ring.visible = fade > 0.08;
          ring.position.lerpVectors(_laserLeftEyeTmp, _laserTargetLocalTmp, pulseT);
          ring.quaternion.copy(superLeftBeamGroup.quaternion);
          const ringScale = (0.72 + Math.sin(pulseT * Math.PI) * 0.48) * fade * pScale;
          ring.scale.setScalar(ringScale);
        }

        // Mira feixe direito no alvo + anéis de pulso viajando pelo feixe
        superRightBeamGroup.visible = true;
        _laserDirTmp.subVectors(_laserTargetLocalTmp, _laserRightEyeTmp);
        const distR = Math.max(0.2, _laserDirTmp.length());
        _laserDirTmp.normalize();
        superRightBeamGroup.position.copy(_laserRightEyeTmp);
        superRightBeamGroup.quaternion.setFromUnitVectors(_laserForwardZ, _laserDirTmp);
        superRightBeamGroup.scale.set(beamPulse, beamPulse, distR);

        for (let brIdx = 1; brIdx < superBeamPulseRings.length; brIdx += 2) {
          const ring = superBeamPulseRings[brIdx];
          const pulseT = (idleClock * (isDissipate ? 2.5 : 4.2) + brIdx * 0.25) % 1.0;
          ring.visible = fade > 0.08;
          ring.position.lerpVectors(_laserRightEyeTmp, _laserTargetLocalTmp, pulseT);
          ring.quaternion.copy(superRightBeamGroup.quaternion);
          const ringScale = (0.72 + Math.sin(pulseT * Math.PI) * 0.48) * fade * pScale;
          ring.scale.setScalar(ringScale);
        }

        // Marca de impacto + faíscas cartoon: plano no asfalto quando erra ou perpendicular ao feixe no Motoboy!
        superLaserImpactGroup.visible = true;
        superLaserImpactGroup.position.copy(_laserTargetLocalTmp);
        const isGroundImpact = _laserTargetLocalTmp.y <= 0.28 * pScale;
        if (isGroundImpact) {
          superLaserImpactGroup.quaternion.identity();
          superScorchDisc.visible = true;
          superScorchDisc.scale.setScalar((0.78 + Math.min(1, p * 2.5) * 0.55) * fade);
        } else {
          _laserDirTmp.subVectors(_laserMidEyeTmp, _laserTargetLocalTmp).normalize();
          superLaserImpactGroup.quaternion.setFromUnitVectors(_laserUpY, _laserDirTmp);
          superScorchDisc.visible = false;
        }

        const impactPulse = (0.85 + Math.sin(idleClock * 38.0) * 0.22) * fade;
        superImpactCore.scale.set(
          5.8 * impactPulse,
          3.4 * impactPulse,
          5.8 * impactPulse
        );
        superImpactHalo.scale.setScalar((isGroundImpact ? 1.15 : 0.95) * impactPulse);
        superImpactRingInner.scale.setScalar((isGroundImpact ? 0.68 : 0.58) * impactPulse);
        superImpactHalo.rotation.set(0, idleClock * 7.5, 0);
        superImpactRingInner.rotation.set(0, -idleClock * 11.0, 0);

        for (let spIdx = 0; spIdx < superLaserSparks.length; spIdx++) {
          const sp = superLaserSparks[spIdx];
          const cycle = (idleClock * (4.6 + (spIdx % 4) * 0.6) + spIdx * 0.17) % 1.0;
          const ang = spIdx * 0.6283 + idleClock * 3.2;
          const rad = (0.14 + cycle * 0.72) * pScale;
          sp.position.set(
            Math.cos(ang) * rad,
            (isGroundImpact ? 0.04 : -0.04) + Math.sin(cycle * Math.PI) * 0.56 * pScale,
            Math.sin(ang) * rad
          );
          sp.rotation.set(idleClock * 14, idleClock * 18, cycle * 8);
          sp.scale.setScalar(Math.max(0.05, (1.0 - cycle * 0.75) * fade * 1.1));
        }
      }
    } else {
      eyeLaserVfxGroup.visible = false;
    }

    // =========================================================================
    // SIMULAÇÃO FÍSICA DE TECIDO DA CAPA (VERLET CLOTH SIMULATION EM TEMPO REAL)
    // Conforme solicitado: capa com física de pano, caimento elegante no dorso
    // na Garagem, esvoaçando com vento na corrida e colisão para não atravessar o cão!
    // =========================================================================
    if (isSuperSpec && superCapeGeo && superCapeNodes.length > 0) {
      const capeScale = targetHeight / 0.72;
      visualHolder.updateWorldMatrix(true, false);
      superSpine2Rig?.bone?.updateWorldMatrix(true, false);
      neckRig?.bone?.updateWorldMatrix(true, false);
      spine1Rig?.bone?.updateWorldMatrix(true, false);
      hipsRig?.bone?.updateWorldMatrix(true, false);
      spineRig?.bone?.updateWorldMatrix(true, false);

      // 1. Âncora anatômica real na cernelha/ombros entre Spine2 e Neck (acima da malha dorsal!) + orientação da gola
      if (superSpine2Rig?.bone && neckRig?.bone) {
        superSpine2Rig.bone.getWorldPosition(_capeSpine2World);
        neckRig.bone.getWorldPosition(_capeNeckWorld);
        visualHolder.worldToLocal(_capeSpine2World);
        visualHolder.worldToLocal(_capeNeckWorld);

        _capeAnchorLocal.lerpVectors(_capeSpine2World, _capeNeckWorld, 0.44);
        _capeAnchorLocal.y = Math.max(
          _capeSpine2World.y + 0.192 * capeScale,
          _capeAnchorLocal.y + 0.162 * capeScale
        );
        _capeAnchorLocal.z -= 0.008 * capeScale;

        _capeFwdTmp.subVectors(_capeNeckWorld, _capeSpine2World);
        if (_capeFwdTmp.lengthSq() > 1e-6) {
          _capeFwdTmp.normalize();
        } else {
          _capeFwdTmp.set(0, 0, -1);
        }
        _capeRightTmp.crossVectors(_capeFwdTmp, _laserUpY);
        if (_capeRightTmp.lengthSq() > 1e-6) {
          _capeRightTmp.normalize();
        } else {
          _capeRightTmp.set(1, 0, 0);
        }

        if (superCollarGroup) {
          superCollarGroup.position.lerpVectors(_capeSpine2World, _capeNeckWorld, 0.62);
          superCollarGroup.position.y += 0.036 * capeScale;
          superCollarGroup.rotation.set(
            Math.asin(THREE.MathUtils.clamp(_capeFwdTmp.y, -0.55, 0.55)) * 0.72,
            Math.atan2(-_capeFwdTmp.x, -_capeFwdTmp.z) * 0.7,
            0
          );
        }
      } else if (spine1Rig?.bone) {
        spine1Rig.bone.getWorldPosition(_capeSpine2World);
        visualHolder.worldToLocal(_capeSpine2World);
        _capeAnchorLocal.copy(_capeSpine2World);
        _capeAnchorLocal.y += 0.185 * capeScale;
        _capeAnchorLocal.z -= 0.11 * capeScale;
        _capeFwdTmp.set(0, 0, -1);
        _capeRightTmp.set(1, 0, 0);
        if (superCollarGroup) {
          superCollarGroup.position.copy(_capeAnchorLocal);
          superCollarGroup.position.y -= 0.095 * capeScale;
          superCollarGroup.rotation.set(0, 0, 0);
        }
      } else {
        _capeAnchorLocal.set(0, 0.58 * capeScale, -0.205 * capeScale);
        _capeSpine2World.set(0, 0.386 * capeScale, -0.156 * capeScale);
        _capeNeckWorld.set(0, 0.48 * capeScale, -0.275 * capeScale);
        _capeFwdTmp.set(0, 0, -1);
        _capeRightTmp.set(1, 0, 0);
        if (superCollarGroup) {
          superCollarGroup.position.set(0, 0.46 * capeScale, -0.225 * capeScale);
          superCollarGroup.rotation.set(0, 0, 0);
        }
      }

      // Captura posições anatômicas completas (ombros, tórax, cintura, quadril e cauda) para colisão 100% colada ao corpo
      if (spine1Rig?.bone) {
        spine1Rig.bone.getWorldPosition(_capeSpine1Local);
        visualHolder.worldToLocal(_capeSpine1Local);
      } else {
        _capeSpine1Local.set(0, _capeSpine2World.y, _capeSpine2World.z + 0.11 * capeScale);
      }
      if (hipsRig?.bone) {
        hipsRig.bone.getWorldPosition(_capeHipsLocal);
        visualHolder.worldToLocal(_capeHipsLocal);
      } else {
        _capeHipsLocal.set(0, _capeSpine2World.y + 0.04 * capeScale, _capeSpine2World.z + 0.28 * capeScale);
      }
      if (spineRig?.bone) {
        spineRig.bone.getWorldPosition(_capeSpine0Local);
        visualHolder.worldToLocal(_capeSpine0Local);
      } else {
        _capeSpine0Local.lerpVectors(_capeSpine1Local, _capeHipsLocal, 0.45);
      }
      _capeTailBaseLocal.set(
        _capeHipsLocal.x,
        _capeHipsLocal.y - 0.068 * capeScale,
        _capeHipsLocal.z + 0.255 * capeScale
      );

      // Atualiza os nós fixados na gola/ombros (r = 0) arqueados sobre a parte externa da escápula
      const collarSpan = 0.305 * capeScale;
      for (let c = 0; c < CAPE_COLS; c++) {
        const node = superCapeNodes[c];
        const u = node.relCollarU;
        const uOffset = (u - 0.5) * collarSpan;
        const sideNorm = Math.abs(u - 0.5) * 2.0;
        const wrapBack = Math.pow(sideNorm, 1.25) * 0.048 * capeScale;
        const shoulderDrop = Math.pow(sideNorm, 1.45) * 0.038 * capeScale;

        const archX = _capeAnchorLocal.x + _capeRightTmp.x * uOffset - _capeFwdTmp.x * wrapBack;
        const archY = _capeAnchorLocal.y + _capeRightTmp.y * uOffset - _capeFwdTmp.y * wrapBack - shoulderDrop;
        const archZ = _capeAnchorLocal.z + _capeRightTmp.z * uOffset - _capeFwdTmp.z * wrapBack;

        node.x = archX;
        node.y = archY;
        node.z = archZ;
        node.ox = archX;
        node.oy = archY;
        node.oz = archZ;
      }

      // 2. Integração Verlet fluida com ondulação aerodinâmica acentuada para a capa do Super Caramelo
      const isRunning = activeSpeed > 0.25;
      const subDt = Math.min(0.033, Math.max(0.004, clampedDt));
      const step60 = subDt * 60.0;
      const stepFactor = subDt * subDt * 3600.0;
      const damping = Math.pow(isRunning ? 0.955 : 0.935, step60);

      visualHolder.getWorldQuaternion(_capeInvHolderQuat).invert();
      _capeWorldDown.set(0, -1, 0).applyQuaternion(_capeInvHolderQuat).normalize();
      const gravMag = (isRunning ? 5.6 : 7.4) * subDt * subDt * capeScale;
      const gx = _capeWorldDown.x * gravMag;
      const gy = _capeWorldDown.y * gravMag;
      const gz = _capeWorldDown.z * gravMag;

      const currentVertY = jumpY + superHoverY + (orientationPivot.position.y - basePivotY);
      const capeVertVel = THREE.MathUtils.clamp(
        (currentVertY - prevCapeVerticalY) / Math.max(0.008, clampedDt),
        -14.0,
        14.0
      );
      prevCapeVerticalY = currentVertY;

      const speedFactor = isRunning ? THREE.MathUtils.clamp(activeSpeed / 10.2, 0.28, 2.55) : 0.0;
      const windGust = isRunning ? 1.0 + Math.sin(idleClock * 5.6) * 0.24 : 1.0;
      const windDragZ = isRunning
        ? (0.009 + speedFactor * 0.017) * windGust * capeScale * stepFactor
        : (0.0014 + superHoverBlend * 0.0015) * capeScale * stepFactor;
      const aeroLiftY = isRunning
        ? (0.0038 + speedFactor * 0.0125) * capeScale * stepFactor
        : (0.0005 + superHoverBlend * 0.0018) * capeScale * stepFactor;
      const verticalAirLift = THREE.MathUtils.clamp(-capeVertVel * 0.0018, -0.008, 0.014) * capeScale * stepFactor;
      const flapFreq = isRunning ? 15.5 + speedFactor * 3.8 : 2.3;
      const steerPushX = isRunning ? -steerLean * 0.018 * capeScale * stepFactor : 0;

      for (let i = CAPE_COLS; i < superCapeNodes.length; i++) {
        const node = superCapeNodes[i];
        const r = Math.floor(i / CAPE_COLS);
        const c = i % CAPE_COLS;
        const rowNorm = r / (CAPE_ROWS - 1);
        const flexCurve = Math.pow(rowNorm, 1.32);
        const colNorm = CAPE_COLS > 1 ? c / (CAPE_COLS - 1) - 0.5 : 0;
        const edgeBoost = 1.0 + Math.abs(colNorm) * 0.72;

        const vx = (node.x - node.ox) * damping;
        const vy = (node.y - node.oy) * damping;
        const vz = (node.z - node.oz) * damping;

        node.ox = node.x;
        node.oy = node.y;
        node.oz = node.z;

        let fz = windDragZ * (0.28 + rowNorm * 0.72);
        let fy = (aeroLiftY + verticalAirLift) * (0.45 + flexCurve * 0.55);
        let fx = steerPushX * rowNorm;

        // Ondulação dupla de tecido viajando do colarinho até a ponta da capa
        const primaryWave = Math.sin(idleClock * flapFreq - r * 0.92 + c * 0.56);
        const secondaryRipple = Math.sin(idleClock * (flapFreq * 1.72) - r * 1.48 + c * 1.05);
        const crossWave = Math.cos(idleClock * (flapFreq * 0.76) - r * 1.08 + c * 0.44);
        fy += (primaryWave * (isRunning ? 0.0098 : 0.0014) + secondaryRipple * (isRunning ? 0.0044 : 0.0005)) *
          capeScale *
          stepFactor *
          flexCurve *
          edgeBoost;
        fx += crossWave * (isRunning ? 0.0074 : 0.0011) * capeScale * stepFactor * flexCurve * edgeBoost;
        fz += Math.cos(idleClock * (flapFreq * 0.85) - r * 0.85) * (isRunning ? 0.0038 : 0.0004) *
          capeScale *
          stepFactor *
          flexCurve;

        if (isRunning) {
          fx += Math.sin(twoPiU * 2.0) * 0.0048 * capeScale * stepFactor * flexCurve;
          fy += Math.cos(twoPiU * 2.0 + r * 0.4) * 0.0036 * capeScale * stepFactor * flexCurve;
        }

        node.x += vx + gx + fx;
        node.y += vy + gy + fy;
        node.z += vz + gz + fz;
      }

      // Helper inline sem alocação para empurrar nó para fora de elipsoide anatômico com normalização real
      const pushEllipsoid = (
        n: CapeNode,
        cx: number,
        cy: number,
        cz: number,
        rx: number,
        ry: number,
        rz: number
      ): boolean => {
        const ex = (n.x - cx) / rx;
        const ey = (n.y - cy) / ry;
        const ez = (n.z - cz) / rz;
        const d2 = ex * ex + ey * ey + ez * ez;
        if (d2 >= 1.0) return false;

        if (d2 <= 1e-8) {
          n.x = cx;
          n.y = cy + ry;
          n.z = cz;
          return true;
        }

        let ux = ex;
        let uy = ey;
        let uz = ez;
        // Viés dorsal suave mantendo o manto apoiado por cima da coluna/ombros em vez de escorregar para dentro
        if (uy >= -0.32 && Math.abs(ux) < 0.9) {
          uy = Math.max(uy + 0.16, 0.22);
        }
        const invL = 1.0 / (Math.hypot(ux, uy, uz) || 1.0);
        n.x = cx + ux * invL * rx;
        n.y = cy + uy * invL * ry;
        n.z = cz + uz * invL * rz;
        return true;
      };

      const hasNeckCol = Boolean(superSpine2Rig?.bone && neckRig?.bone);
      const neckCx = hasNeckCol ? (_capeSpine2World.x + _capeNeckWorld.x) * 0.5 : _capeSpine2World.x;
      const neckCy = (hasNeckCol ? (_capeSpine2World.y + _capeNeckWorld.y) * 0.5 : _capeSpine2World.y + 0.08 * capeScale) + 0.022 * capeScale;
      const neckCz = (hasNeckCol ? (_capeSpine2World.z + _capeNeckWorld.z) * 0.5 : _capeSpine2World.z - 0.095 * capeScale);
      const spine2Cy = _capeSpine2World.y + 0.032 * capeScale;
      const spine1Cy = _capeSpine1Local.y + 0.012 * capeScale;
      const spine0Cy = _capeSpine0Local.y - 0.016 * capeScale;
      const hipsCy = _capeHipsLocal.y - 0.026 * capeScale;
      const spineMinZ = _capeSpine2World.z - 0.07 * capeScale;
      const spineMaxZ = _capeHipsLocal.z + 0.18 * capeScale;
      const spineMinY = _capeHipsLocal.y - 0.09 * capeScale;

      const applySuperBodyCollision = (dampImpact: boolean) => {
        for (let i = CAPE_COLS; i < superCapeNodes.length; i++) {
          const n = superCapeNodes[i];
          let hit = false;
          // 1. Pescoço / base da gola
          if (pushEllipsoid(n, neckCx, neckCy, neckCz, 0.155 * capeScale, 0.145 * capeScale, 0.135 * capeScale)) {
            hit = true;
          }
          // 2. Cernelha e escápulas (Spine2 — picos reais Y=0.558, X=±0.173)
          if (
            pushEllipsoid(
              n,
              _capeSpine2World.x,
              spine2Cy,
              _capeSpine2World.z - 0.024 * capeScale,
              0.205 * capeScale,
              0.174 * capeScale,
              0.165 * capeScale
            )
          ) {
            hit = true;
          }
          // 3. Tórax médio (Spine1)
          if (
            pushEllipsoid(
              n,
              _capeSpine1Local.x,
              spine1Cy,
              _capeSpine1Local.z,
              0.182 * capeScale,
              0.138 * capeScale,
              0.155 * capeScale
            )
          ) {
            hit = true;
          }
          // 4. Cintura / lombar (Spine)
          if (
            pushEllipsoid(
              n,
              _capeSpine0Local.x,
              spine0Cy,
              _capeSpine0Local.z,
              0.168 * capeScale,
              0.128 * capeScale,
              0.148 * capeScale
            )
          ) {
            hit = true;
          }
          // 5. Quadril e coxas traseiras (Hips — X=±0.214 nas coxas)
          if (
            pushEllipsoid(
              n,
              _capeHipsLocal.x,
              hipsCy,
              _capeHipsLocal.z + 0.045 * capeScale,
              0.236 * capeScale,
              0.126 * capeScale,
              0.188 * capeScale
            )
          ) {
            hit = true;
          }
          // 6. Garupa posterior e cauda rígida
          if (
            pushEllipsoid(
              n,
              _capeTailBaseLocal.x,
              _capeTailBaseLocal.y,
              _capeTailBaseLocal.z,
              0.148 * capeScale,
              0.112 * capeScale,
              0.182 * capeScale
            )
          ) {
            hit = true;
          }
          // Trava de segurança do teto dorsal central (impede qualquer vértice de afundar entre as vértebras)
          if (
            n.z >= spineMinZ &&
            n.z <= spineMaxZ &&
            Math.abs(n.x) < 0.145 * capeScale &&
            n.y > spineMinY
          ) {
            const spineT = THREE.MathUtils.clamp(
              (n.z - spineMinZ) / Math.max(0.05, spineMaxZ - spineMinZ),
              0,
              1
            );
            const roofY = THREE.MathUtils.lerp(
              _capeSpine2World.y + 0.186 * capeScale,
              _capeHipsLocal.y + 0.088 * capeScale,
              spineT
            );
            if (n.y < roofY) {
              n.y = roofY;
              hit = true;
            }
          }
          if (n.y < 0.028 * capeScale) {
            n.y = 0.028 * capeScale;
            hit = true;
          }
          if (dampImpact && hit) {
            n.ox = THREE.MathUtils.lerp(n.ox, n.x, 0.55);
            n.oy = THREE.MathUtils.lerp(n.oy, n.y, 0.55);
            n.oz = THREE.MathUtils.lerp(n.oz, n.z, 0.55);
          }
        }
      };

      // 3 & 4. Relaxamento flexível de tecido + colisão multi-zona com o corpo e chão
      const constraintIters = isRunning ? 3 : 4;
      const constraintStiff = isRunning ? 0.84 : 0.94;
      for (let it = 0; it < constraintIters; it++) {
        for (let j = 0; j < superCapeConstraints.length; j++) {
          const cons = superCapeConstraints[j];
          const n1 = superCapeNodes[cons.i1];
          const n2 = superCapeNodes[cons.i2];

          const dx = n2.x - n1.x;
          const dy = n2.y - n1.y;
          const dz = n2.z - n1.z;
          const d = Math.hypot(dx, dy, dz) || 0.0001;
          const diff = ((d - cons.restDist) / d) * constraintStiff;

          if (!n1.pinned && !n2.pinned) {
            const h = diff * 0.5;
            n1.x += dx * h;
            n1.y += dy * h;
            n1.z += dz * h;
            n2.x -= dx * h;
            n2.y -= dy * h;
            n2.z -= dz * h;
          } else if (!n1.pinned) {
            n1.x += dx * diff;
            n1.y += dy * diff;
            n1.z += dz * diff;
          } else if (!n2.pinned) {
            n2.x -= dx * diff;
            n2.y -= dy * diff;
            n2.z -= dz * diff;
          }
        }

        if (it >= 2) {
          applySuperBodyCollision(false);
        }
      }
      applySuperBodyCollision(true);

      // 5. Atualiza o BufferAttribute dos vértices e recalcula normais
      const posAttr = superCapeGeo.attributes.position as THREE.BufferAttribute;
      const posArr = posAttr.array as Float32Array;
      for (let i = 0; i < superCapeNodes.length; i++) {
        const n = superCapeNodes[i];
        posArr[i * 3] = n.x;
        posArr[i * 3 + 1] = n.y;
        posArr[i * 3 + 2] = n.z;
      }
      posAttr.needsUpdate = true;
      superCapeGeo.computeVertexNormals();
    }
  };

  const triggerLandingDip = (strength = 1) => {
    landingDipVel = THREE.MathUtils.clamp(
      Math.max(landingDipVel, 0.14 + THREE.MathUtils.clamp(strength, 0, 1.5) * 0.24),
      0.14,
      0.45
    );
  };

  const dispose = () => {
    for (const g of droneGeometriesToDispose) {
      g.dispose();
    }
    for (const m of materialsToDispose) {
      m.dispose();
    }
    root.clear();
  };

  // Garante postura Idle, apoio no chão e FX (olhos e brasas das asas do Diabo) alinhados desde o frame 0!
  update(0.016, 0);

  return {
    spec,
    root,
    mixer: null,
    triggerBonePuff,
    triggerBiteChomp,
    setBitePrepFactor,
    setFireBreathState,
    setEyeLaserState,
    setDefeatPose,
    setSadSitPose,
    setMudLevel,
    triggerLandingDip,
    update,
    dispose,
  };
}
