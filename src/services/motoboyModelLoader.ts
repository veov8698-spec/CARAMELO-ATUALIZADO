import * as THREE from 'three';
import { FBXLoader } from 'three/examples/jsm/loaders/FBXLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import {
  isMeshSimplifierReady,
  simplifyIndexedAttributesInPlace,
} from '../game/meshSimplifier';

export type MotoboyCharacterId =
  | 'motoboy_1'
  | 'motoboy_2'
  | 'motoboy_3'
  | 'motoboy_4'
  | 'motoboy_5'
  | 'motoboy_6'
  | 'motoboy_7';

export interface MotoboySpec {
  id: MotoboyCharacterId;
  name: string;
  nickname: string;
  badge: string;
  fbxPath: string;
  price: number;
  rarity: 'Comum' | 'Especial' | 'Lendária' | 'Mítica';
  primaryColor: string;
  accentColor: string;
  riderTintHex: number;
  grauBonusPct: number;
  agilityPct: number;
  stylePct: number;
  description: string;
}

export const MOTOBOYS_CATALOG: MotoboySpec[] = [
  {
    id: 'motoboy_1',
    name: 'Piloto Clássico',
    nickname: 'Cria da Entrega',
    badge: 'CLÁSSICO',
    fbxPath: '/assets/motoboys/motoboy_breathing.fbx',
    price: 0,
    rarity: 'Comum',
    primaryColor: '#2563eb',
    accentColor: '#60a5fa',
    riderTintHex: 0xffffff,
    grauBonusPct: 90,
    agilityPct: 94,
    stylePct: 91,
    description: 'Postura firme e ágil para cortar o trânsito pesado da Vila Tropical.',
  },
  {
    id: 'motoboy_2',
    name: 'Piloto Alto Astral',
    nickname: 'Rei do Grau',
    badge: 'ALTO ASTRAL',
    fbxPath: '/assets/motoboys/motoboy_happy.fbx',
    price: 45000,
    rarity: 'Especial',
    primaryColor: '#f59e0b',
    accentColor: '#fde047',
    riderTintHex: 0xffffff,
    grauBonusPct: 98,
    agilityPct: 92,
    stylePct: 96,
    description: 'Puxa grau sorrindo na avenida enquanto coleta todas as notas da pista.',
  },
  {
    id: 'motoboy_3',
    name: 'Piloto Tático',
    nickname: 'Mestre do Corredor',
    badge: 'TÁTICO',
    fbxPath: '/assets/motoboys/motoboy_holding.fbx',
    price: 85000,
    rarity: 'Especial',
    primaryColor: '#10b981',
    accentColor: '#34d399',
    riderTintHex: 0xffffff,
    grauBonusPct: 93,
    agilityPct: 97,
    stylePct: 92,
    description: 'Reflexo cirúrgico nas curvas fechadas e desvios de última hora.',
  },
  {
    id: 'motoboy_4',
    name: 'Mandrake RJ',
    nickname: 'Mandrake do Grau',
    badge: 'MANDRAKE RJ',
    fbxPath: '/assets/motoboys/motoboy_warrior.fbx',
    price: 155000,
    rarity: 'Lendária',
    primaryColor: '#ef4444',
    accentColor: '#f87171',
    riderTintHex: 0xffffff,
    grauBonusPct: 96,
    agilityPct: 95,
    stylePct: 98,
    description: 'Cria do Rio no estilo mandrake acelerando forte com muita marra na pista!',
  },
  {
    id: 'motoboy_5',
    name: 'ET DA QUEBRADA',
    nickname: 'ET da Quebrada',
    badge: 'ET DA QUEBRADA',
    fbxPath: '/assets/motoboys/motoboy_alien.fbx',
    price: 220000,
    rarity: 'Mítica',
    primaryColor: '#10b981',
    accentColor: '#fde047',
    riderTintHex: 0xffffff,
    grauBonusPct: 99,
    agilityPct: 96,
    stylePct: 100,
    description: 'ET da quebrada pilotando no grau com mini OVNI escoltando pela rua!',
  },
  {
    id: 'motoboy_6',
    name: 'Pilota da Quebrada',
    nickname: 'Braba do Grau',
    badge: 'PILOTA',
    fbxPath: '/assets/motoboys/motoboy_mulher.fbx',
    price: 125000,
    rarity: 'Lendária',
    primaryColor: '#ec4899',
    accentColor: '#fde047',
    riderTintHex: 0xffffff,
    grauBonusPct: 95,
    agilityPct: 97,
    stylePct: 99,
    description: 'Pilota estilosa e destemida dominando as ruas com curvas precisas e muito estilo!',
  },
  {
    id: 'motoboy_7',
    name: 'Gatolino',
    nickname: 'Gatolino do Grau',
    badge: 'GATOLINO',
    fbxPath: '/assets/motoboys/motoboy_cauda.fbx',
    price: 0,
    rarity: 'Mítica',
    primaryColor: '#f97316',
    accentColor: '#fde047',
    riderTintHex: 0xffffff,
    grauBonusPct: 99,
    agilityPct: 98,
    stylePct: 100,
    description: 'Gatolino estiloso com cauda articulada que balança ao vento e contorna o banco na moto!',
  },
];

const SAVED_MOTOBOY_KEY = 'caramelo_equipped_motoboy_v1';
const UNLOCKED_MOTOBOYS_KEY = 'caramelo_unlocked_motoboys_v1';

export function getMotoboySpecById(id?: string): MotoboySpec {
  return MOTOBOYS_CATALOG.find((m) => m.id === id) || MOTOBOYS_CATALOG[0];
}

export function getSavedMotoboyId(): MotoboyCharacterId {
  try {
    const v = localStorage.getItem(SAVED_MOTOBOY_KEY);
    if (
      v === 'motoboy_1' ||
      v === 'motoboy_2' ||
      v === 'motoboy_3' ||
      v === 'motoboy_4' ||
      v === 'motoboy_5' ||
      v === 'motoboy_6' ||
      v === 'motoboy_7'
    ) {
      return v;
    }
  } catch {}
  return 'motoboy_1';
}

export function saveMotoboyId(id: MotoboyCharacterId): void {
  try {
    localStorage.setItem(SAVED_MOTOBOY_KEY, id);
  } catch {}
}

export function getUnlockedMotoboyIds(): MotoboyCharacterId[] {
  try {
    const raw = localStorage.getItem(UNLOCKED_MOTOBOYS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return Array.from(new Set(['motoboy_1', ...parsed])) as MotoboyCharacterId[];
      }
    }
  } catch {}
  return ['motoboy_1'];
}

export function saveUnlockedMotoboyIds(ids: MotoboyCharacterId[]): void {
  try {
    localStorage.setItem(
      UNLOCKED_MOTOBOYS_KEY,
      JSON.stringify(Array.from(new Set(['motoboy_1', ...ids])))
    );
  } catch {}
}

export type MotoboyCutscenePosePhase =
  | 'idle'
  | 'falling'
  | 'portal_leap'
  | 'landing_crouch'
  | 'getting_up'
  | 'turn_to_beach'
  | 'walking';

export interface MotoboyInstance {
  id: MotoboyCharacterId;
  root: THREE.Group;
  mixer: THREE.AnimationMixer | null;
  setFocusState: (isSelected: boolean, dt: number) => void;
  setCutsceneCinematicPose: (
    phase: MotoboyCutscenePosePhase,
    progress01: number,
    walkClock: number
  ) => void;
  update: (dt: number) => void;
  dispose: () => void;
}

export interface MotoErgonomics {
  seatPos: { x: number; y: number; z: number };
  footPegPos: { x: number; y: number; z: number };
  tankHalfWidth: number;
  rearAxleDist: number;
}

export const DEFAULT_MOTO_ERGONOMICS: MotoErgonomics = {
  seatPos: { x: 0, y: 0.82, z: 0.085 },
  footPegPos: { x: 0.225, y: 0.375, z: 0.05 },
  tankHalfWidth: 0.2,
  rearAxleDist: 0.69,
};

export interface SeatedRiderMotionState {
  throttleDelta?: number;
  speed?: number;
  leftFootPegWorld?: THREE.Vector3;
  rightFootPegWorld?: THREE.Vector3;
}

export interface SeatedMotoboyRiderInstance {
  id: MotoboyCharacterId;
  root: THREE.Group;
  setDamageFlash: (intensity: number) => void;
  setThermalVision: (intensity: number) => void;
  setBurning: (intensity: number) => void;
  triggerBiteSquash: (strength?: number) => void;
  triggerCashColorFlash: (hexColor: number, intensity?: number) => void;
  setPizzaAiming: (active: boolean, side?: -1 | 1) => void;
  triggerPizzaThrow: (side: -1 | 1) => void;
  setKnockoutBackFall: (factor01: number) => void;
  update: (
    dt: number,
    steerLean: number,
    pitchAngle: number,
    leftGripWorld?: THREE.Vector3,
    rightGripWorld?: THREE.Vector3,
    motionState?: SeatedRiderMotionState
  ) => void;
  dispose: () => void;
}

// Objetos scratch pré-alocados para IK Analítico 2-Ossos em Espaço de Mundo (Zero GC por frame!)
const _ikSPos = new THREE.Vector3();
const _ikEPos = new THREE.Vector3();
const _ikWPos = new THREE.Vector3();
const _ikFPos = new THREE.Vector3();
const _ikToTarget = new THREE.Vector3();
const _ikCurSeg = new THREE.Vector3();
const _ikDesSeg = new THREE.Vector3();
const _ikUDir = new THREE.Vector3();
const _ikVDir = new THREE.Vector3();
const _ikPoleWorld = new THREE.Vector3();
const _ikElbowTarget = new THREE.Vector3();
const _ikGripDirWorld = new THREE.Vector3();
const _ikQParent = new THREE.Quaternion();
const _ikQBone = new THREE.Quaternion();
const _ikQDelta = new THREE.Quaternion();
const _ikRootWorldQuat = new THREE.Quaternion();
const _ikLeftAnkleWorld = new THREE.Vector3();
const _ikRightAnkleWorld = new THREE.Vector3();
const _ikBikeUpWorld = new THREE.Vector3();
const _ikBikeFwdWorld = new THREE.Vector3();
const _ikIdxPos = new THREE.Vector3();
const _ikPkyPos = new THREE.Vector3();
const _ikDesFwd = new THREE.Vector3();
const _ikDesDorsum = new THREE.Vector3();
const _ikDesSpan = new THREE.Vector3();
const _ikCurSpan = new THREE.Vector3();
const _ikCrossTemp = new THREE.Vector3();
const _ikForearmAxis = new THREE.Vector3();
const _palmWristWorld = new THREE.Vector3();
const _palmFingerWorld = new THREE.Vector3();
const _palmUpWorld = new THREE.Vector3();
const _pizzaRightDir = new THREE.Vector3();
const _pizzaFwdDir = new THREE.Vector3();
const _pizzaBasisMat = new THREE.Matrix4();
const _pizzaQuatTemp = new THREE.Quaternion();
const _tmpAxis = new THREE.Vector3();
const _focusedColor = new THREE.Color(0xffffff);
const _defocusedColor = new THREE.Color(0xa68a79);

let cachedBrazilianLidTexture: THREE.Texture | null = null;

export function getBrazilianPizzaBoxLidTexture(): THREE.Texture {
  if (cachedBrazilianLidTexture) return cachedBrazilianLidTexture;
  const loader = new THREE.TextureLoader();
  const tex = loader.load('/images/ui/pizza_box_lid_brazilian.jpg');
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  cachedBrazilianLidTexture = tex;
  return tex;
}

interface LimbIKPoleConfig {
  poleX: number;
  poleY: number;
  poleZ: number;
  endDirX: number;
  endDirY: number;
  endDirZ: number;
  maxReachScale?: number;
}

function updateChainJointMatrixWorld(joint: THREE.Object3D | null): void {
  if (!joint) return;
  joint.updateMatrix();
  if (joint.parent) {
    joint.matrixWorld.multiplyMatrices(joint.parent.matrixWorld, joint.matrix);
  } else {
    joint.matrixWorld.copy(joint.matrix);
  }
}

function updateLimbChainMatricesWorld(
  rootJoint: THREE.Object3D,
  midJoint: THREE.Object3D,
  endJoint: THREE.Object3D,
  endTip: THREE.Object3D | null,
): void {
  const stack: THREE.Object3D[] = [];
  const collectBetween = (start: THREE.Object3D, stopExclusive: THREE.Object3D | null) => {
    stack.length = 0;
    let cur: THREE.Object3D | null = start;
    while (cur && cur !== stopExclusive) {
      stack.push(cur);
      cur = cur.parent;
    }
    for (let i = stack.length - 1; i >= 0; i--) {
      updateChainJointMatrixWorld(stack[i]);
    }
  };
  collectBetween(rootJoint, rootJoint.parent);
  collectBetween(midJoint, rootJoint);
  collectBetween(endJoint, midJoint);
  if (endTip) {
    collectBetween(endTip, endJoint);
  }
}

function solveTwoBoneLimbIK(
  rootJoint: THREE.Object3D | null,
  midJoint: THREE.Object3D | null,
  endJoint: THREE.Object3D | null,
  endTip: THREE.Object3D | null,
  targetWorld: THREE.Vector3,
  riderRootWorldQuat: THREE.Quaternion,
  pole: LimbIKPoleConfig
): void {
  if (!rootJoint || !midJoint || !endJoint) return;

  updateLimbChainMatricesWorld(rootJoint, midJoint, endJoint, endTip);
  _ikSPos.setFromMatrixPosition(rootJoint.matrixWorld);
  _ikEPos.setFromMatrixPosition(midJoint.matrixWorld);
  _ikWPos.setFromMatrixPosition(endJoint.matrixWorld);

  const l1 = _ikSPos.distanceTo(_ikEPos);
  const l2 = _ikEPos.distanceTo(_ikWPos);
  if (l1 < 0.005 || l2 < 0.005) return;

  _ikToTarget.subVectors(targetWorld, _ikSPos);
  const rawDist = _ikToTarget.length();
  if (rawDist < 0.001) return;

  const minReach = Math.abs(l1 - l2) + 0.012;
  const maxReach = (l1 + l2) * (pole.maxReachScale ?? 0.992);
  const d = THREE.MathUtils.clamp(rawDist, minReach, maxReach);

  // Lei dos cossenos para flexão anatômica natural (cotovelo ou joelho)
  const cosAlpha = THREE.MathUtils.clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1);
  const sinAlpha = Math.sqrt(Math.max(0, 1 - cosAlpha * cosAlpha));

  _ikUDir.copy(_ikToTarget).divideScalar(rawDist);

  _ikPoleWorld
    .set(pole.poleX, pole.poleY, pole.poleZ)
    .applyQuaternion(riderRootWorldQuat)
    .normalize();

  _ikVDir.copy(_ikPoleWorld).addScaledVector(_ikUDir, -_ikPoleWorld.dot(_ikUDir));
  if (_ikVDir.lengthSq() < 1e-5) {
    _ikVDir
      .set(Math.sign(pole.poleX) || 1, Math.sign(pole.poleY) || -1, Math.sign(pole.poleZ))
      .applyQuaternion(riderRootWorldQuat);
    _ikVDir.addScaledVector(_ikUDir, -_ikVDir.dot(_ikUDir));
  }
  _ikVDir.normalize();

  _ikElbowTarget
    .copy(_ikSPos)
    .addScaledVector(_ikUDir, l1 * cosAlpha)
    .addScaledVector(_ikVDir, l1 * sinAlpha);

  // 1. Rotaciona junta proximal (ombro ou quadril) na direção do polo calculado
  _ikCurSeg.subVectors(_ikEPos, _ikSPos);
  _ikDesSeg.subVectors(_ikElbowTarget, _ikSPos);
  if (_ikCurSeg.lengthSq() > 1e-6 && _ikDesSeg.lengthSq() > 1e-6 && rootJoint.parent) {
    _ikCurSeg.normalize();
    _ikDesSeg.normalize();
    _ikQDelta.setFromUnitVectors(_ikCurSeg, _ikDesSeg);
    rootJoint.parent.getWorldQuaternion(_ikQParent);
    rootJoint.getWorldQuaternion(_ikQBone);
    _ikQBone.premultiply(_ikQDelta);
    rootJoint.quaternion.copy(_ikQParent.invert()).multiply(_ikQBone);
    updateLimbChainMatricesWorld(rootJoint, midJoint, endJoint, endTip);
  }

  // 2. Rotaciona junta medial (cotovelo ou joelho) travando punho/tornozelo exatamente no alvo
  _ikEPos.setFromMatrixPosition(midJoint.matrixWorld);
  _ikWPos.setFromMatrixPosition(endJoint.matrixWorld);
  _ikCurSeg.subVectors(_ikWPos, _ikEPos);
  _ikDesSeg.subVectors(targetWorld, _ikEPos);
  if (_ikCurSeg.lengthSq() > 1e-6 && _ikDesSeg.lengthSq() > 1e-6 && midJoint.parent) {
    _ikCurSeg.normalize();
    _ikDesSeg.normalize();
    _ikQDelta.setFromUnitVectors(_ikCurSeg, _ikDesSeg);
    midJoint.parent.getWorldQuaternion(_ikQParent);
    midJoint.getWorldQuaternion(_ikQBone);
    _ikQBone.premultiply(_ikQDelta);
    midJoint.quaternion.copy(_ikQParent.invert()).multiply(_ikQBone);
    updateLimbChainMatricesWorld(rootJoint, midJoint, endJoint, endTip);
  }

  // 3. Alinha mão (manopla) ou pé (pedaleira) sem torção antinatural
  if (endTip && endJoint.parent) {
    _ikWPos.setFromMatrixPosition(endJoint.matrixWorld);
    _ikFPos.setFromMatrixPosition(endTip.matrixWorld);
    _ikCurSeg.subVectors(_ikFPos, _ikWPos);
    if (_ikCurSeg.lengthSq() > 1e-6) {
      _ikCurSeg.normalize();
      _ikGripDirWorld
        .set(pole.endDirX, pole.endDirY, pole.endDirZ)
        .applyQuaternion(riderRootWorldQuat)
        .normalize();
      _ikQDelta.setFromUnitVectors(_ikCurSeg, _ikGripDirWorld);
      endJoint.parent.getWorldQuaternion(_ikQParent);
      endJoint.getWorldQuaternion(_ikQBone);
      _ikQBone.premultiply(_ikQDelta);
      endJoint.quaternion.copy(_ikQParent.invert()).multiply(_ikQBone);
      updateChainJointMatrixWorld(endJoint);
      updateChainJointMatrixWorld(endTip);
    }
  }
}

function rotateJointWorldVectorAlign(
  joint: THREE.Object3D,
  axisWorld: THREE.Vector3,
  angleRad: number
): void {
  if (!joint.parent || Math.abs(angleRad) < 1e-4) return;
  joint.parent.getWorldQuaternion(_ikQParent);
  joint.getWorldQuaternion(_ikQBone);
  _ikQDelta.setFromAxisAngle(axisWorld, angleRad);
  _ikQBone.premultiply(_ikQDelta);
  joint.quaternion.copy(_ikQParent.invert()).multiply(_ikQBone);
}

function solveTwoBoneArmIK(
  shoulder: THREE.Object3D | null,
  elbow: THREE.Object3D | null,
  wrist: THREE.Object3D | null,
  fingerBase: THREE.Object3D | null,
  knuckleIndex: THREE.Object3D | null,
  knucklePinky: THREE.Object3D | null,
  targetWorld: THREE.Vector3,
  riderRootWorldQuat: THREE.Quaternion,
  isLeft: boolean,
  palmUpBlend = 0
): void {
  const palmU = THREE.MathUtils.clamp(palmUpBlend, 0, 1);
  const sideSign = isLeft ? -1 : 1;

  // Pole e direção da mão ajustam organicamente: guidão (palma p/ baixo) -> bandeja/pizza (palma p/ cima via supinação)
  const poleX = THREE.MathUtils.lerp(sideSign * 0.62, sideSign * 0.34, palmU);
  const poleY = THREE.MathUtils.lerp(-0.78, -0.94, palmU);
  const poleZ = THREE.MathUtils.lerp(0.42, 0.28, palmU);

  const fwdX = THREE.MathUtils.lerp(sideSign * 0.05, sideSign * 0.20, palmU);
  const fwdY = THREE.MathUtils.lerp(-0.30, 0.06, palmU);
  const fwdZ = THREE.MathUtils.lerp(-0.95, -0.98, palmU);

  solveTwoBoneLimbIK(shoulder, elbow, wrist, fingerBase, targetWorld, riderRootWorldQuat, {
    poleX,
    poleY,
    poleZ,
    endDirX: fwdX,
    endDirY: fwdY,
    endDirZ: fwdZ,
    maxReachScale: 0.965,
  });

  if (!elbow || !wrist || !fingerBase || !knuckleIndex || !knucklePinky) return;

  // Alinhamento anatômico de torção (pronação/supinação) dividido entre antebraço e punho!
  updateChainJointMatrixWorld(elbow);
  updateChainJointMatrixWorld(wrist);
  updateChainJointMatrixWorld(fingerBase);
  updateChainJointMatrixWorld(knuckleIndex);
  updateChainJointMatrixWorld(knucklePinky);

  _ikDesFwd.set(fwdX, fwdY, fwdZ).applyQuaternion(riderRootWorldQuat).normalize();
  const supTheta = Math.PI * palmU;
  _ikDesDorsum
    .set(
      sideSign * (Math.sin(supTheta) * 0.96 + 0.12 * Math.cos(supTheta)),
      Math.cos(supTheta),
      -0.08 * Math.cos(supTheta)
    )
    .applyQuaternion(riderRootWorldQuat)
    .normalize();

  // Mão Esquerda: Index -> Pinky = dorsum x fwd; Mão Direita: Index -> Pinky = fwd x dorsum
  if (isLeft) {
    _ikDesSpan.crossVectors(_ikDesDorsum, _ikDesFwd);
  } else {
    _ikDesSpan.crossVectors(_ikDesFwd, _ikDesDorsum);
  }
  _ikDesSpan.addScaledVector(_ikDesFwd, -_ikDesSpan.dot(_ikDesFwd));
  if (_ikDesSpan.lengthSq() < 1e-6) return;
  _ikDesSpan.normalize();

  _ikIdxPos.setFromMatrixPosition(knuckleIndex.matrixWorld);
  _ikPkyPos.setFromMatrixPosition(knucklePinky.matrixWorld);
  _ikCurSpan.subVectors(_ikPkyPos, _ikIdxPos);
  _ikCurSpan.addScaledVector(_ikDesFwd, -_ikCurSpan.dot(_ikDesFwd));
  if (_ikCurSpan.lengthSq() < 1e-6) return;
  _ikCurSpan.normalize();

  _ikCrossTemp.crossVectors(_ikCurSpan, _ikDesSpan);
  const fullTwist = Math.atan2(_ikCrossTemp.dot(_ikDesFwd), _ikCurSpan.dot(_ikDesSpan));

  // Distribui ~55% do roll ao longo do antebraço sem deslocar o punho no mundo
  if (Math.abs(fullTwist) > 1e-3 && elbow.parent) {
    _ikEPos.setFromMatrixPosition(elbow.matrixWorld);
    _ikWPos.setFromMatrixPosition(wrist.matrixWorld);
    _ikForearmAxis.subVectors(_ikWPos, _ikEPos);
    if (_ikForearmAxis.lengthSq() > 1e-6) {
      _ikForearmAxis.normalize();
      const axisAgree = _ikForearmAxis.dot(_ikDesFwd) >= 0 ? 1 : -1;
      rotateJointWorldVectorAlign(elbow, _ikForearmAxis, fullTwist * 0.55 * axisAgree);
      updateLimbChainMatricesWorld(shoulder || elbow, elbow, wrist, fingerBase);
      updateChainJointMatrixWorld(knuckleIndex);
      updateChainJointMatrixWorld(knucklePinky);

      // Re-alinha o eixo dos dedos com _ikDesFwd após rotacionar o antebraço
      _ikWPos.setFromMatrixPosition(wrist.matrixWorld);
      _ikFPos.setFromMatrixPosition(fingerBase.matrixWorld);
      _ikCurSeg.subVectors(_ikFPos, _ikWPos);
      if (_ikCurSeg.lengthSq() > 1e-6 && wrist.parent) {
        _ikCurSeg.normalize();
        _ikQDelta.setFromUnitVectors(_ikCurSeg, _ikDesFwd);
        wrist.parent.getWorldQuaternion(_ikQParent);
        wrist.getWorldQuaternion(_ikQBone);
        _ikQBone.premultiply(_ikQDelta);
        wrist.quaternion.copy(_ikQParent.invert()).multiply(_ikQBone);
        updateChainJointMatrixWorld(wrist);
        updateChainJointMatrixWorld(fingerBase);
        updateChainJointMatrixWorld(knuckleIndex);
        updateChainJointMatrixWorld(knucklePinky);
      }
    }
  }

  // Aplica apenas o ajuste fino restante no punho para cravar palma / dorso da mão sem torcer
  _ikIdxPos.setFromMatrixPosition(knuckleIndex.matrixWorld);
  _ikPkyPos.setFromMatrixPosition(knucklePinky.matrixWorld);
  _ikCurSpan.subVectors(_ikPkyPos, _ikIdxPos);
  _ikCurSpan.addScaledVector(_ikDesFwd, -_ikCurSpan.dot(_ikDesFwd));
  if (_ikCurSpan.lengthSq() > 1e-6 && wrist.parent) {
    _ikCurSpan.normalize();
    _ikCrossTemp.crossVectors(_ikCurSpan, _ikDesSpan);
    const remTwist = Math.atan2(_ikCrossTemp.dot(_ikDesFwd), _ikCurSpan.dot(_ikDesSpan));
    if (Math.abs(remTwist) > 1e-4) {
      rotateJointWorldVectorAlign(wrist, _ikDesFwd, remTwist);
      updateChainJointMatrixWorld(wrist);
      updateChainJointMatrixWorld(fingerBase);
      updateChainJointMatrixWorld(knuckleIndex);
      updateChainJointMatrixWorld(knucklePinky);
    }
  }
}

function applySeatPoseBoneTwist(
  bone: THREE.Object3D | null,
  seatRestQuat: THREE.Quaternion | null,
  rootWorldQuat: THREE.Quaternion,
  pitchX: number,
  yawY: number,
  rollZ: number
): void {
  if (!bone || !seatRestQuat || !bone.parent) return;
  bone.quaternion.copy(seatRestQuat);
  updateChainJointMatrixWorld(bone);
  if (Math.abs(pitchX) < 1e-4 && Math.abs(yawY) < 1e-4 && Math.abs(rollZ) < 1e-4) {
    return;
  }

  bone.parent.getWorldQuaternion(_ikQParent);
  const rotateAxis = (ax: number, ay: number, az: number, angle: number) => {
    if (Math.abs(angle) < 1e-4) return;
    _tmpAxis.set(ax, ay, az).applyQuaternion(rootWorldQuat).normalize();
    _ikQDelta.setFromAxisAngle(_tmpAxis, angle);
    bone.getWorldQuaternion(_ikQBone);
    _ikQBone.premultiply(_ikQDelta);
    bone.quaternion.copy(_ikQParent).invert().multiply(_ikQBone);
    updateChainJointMatrixWorld(bone);
  };

  rotateAxis(0, 1, 0, yawY);
  rotateAxis(1, 0, 0, pitchX);
  rotateAxis(0, 0, 1, rollZ);
}

function rotateBoneAroundWorldAxis(
  rootObj: THREE.Object3D,
  boneName: string,
  wx: number,
  wy: number,
  wz: number,
  angleRad: number
): THREE.Object3D | null {
  const bone = rootObj.getObjectByName(boneName);
  if (!bone || !bone.parent) return null;
  bone.parent.updateMatrixWorld(true);
  bone.parent.getWorldQuaternion(_ikQParent);
  bone.getWorldQuaternion(_ikQBone);
  _tmpAxis.set(wx, wy, wz).normalize();
  _ikQDelta.setFromAxisAngle(_tmpAxis, angleRad);
  _ikQBone.premultiply(_ikQDelta);
  bone.quaternion.copy(_ikQParent.invert()).multiply(_ikQBone);
  updateChainJointMatrixWorld(bone);
  return bone;
}

const CUTSCENE_TRACKED_BONE_KEYS = [
  'Hips',
  'Spine',
  'Spine1',
  'Spine2',
  'Neck',
  'Head',
  'LeftArm',
  'LeftForeArm',
  'RightArm',
  'RightForeArm',
  'LeftUpLeg',
  'LeftLeg',
  'LeftFoot',
  'RightUpLeg',
  'RightLeg',
  'RightFoot',
] as const;

type CutsceneTrackedBoneKey = (typeof CUTSCENE_TRACKED_BONE_KEYS)[number];

function createMotoboyCutscenePoseController(
  wrapperRoot: THREE.Group,
  modelPivot: THREE.Object3D,
  modelGroup: THREE.Object3D,
  mixer: THREE.AnimationMixer | null,
  tailRig: Array<{ bone: THREE.Bone; restQuat: THREE.Quaternion }>,
) {
  let restCaptured = false;
  let manualPoseActive = false;
  const basePivotY = modelPivot.position.y;
  const bones = new Map<CutsceneTrackedBoneKey, THREE.Object3D>();
  const restQuats = new Map<CutsceneTrackedBoneKey, THREE.Quaternion>();

  const captureRestPose = () => {
    if (restCaptured) return;
    if (mixer) {
      mixer.update(0.016);
    }
    wrapperRoot.updateMatrixWorld(true);
    for (const key of CUTSCENE_TRACKED_BONE_KEYS) {
      const b = modelGroup.getObjectByName(`mixamorig${key}`) || modelGroup.getObjectByName(key);
      if (b) {
        bones.set(key, b);
        restQuats.set(key, b.quaternion.clone());
      }
    }
    restCaptured = true;
  };

  const rotateCharAxis = (key: CutsceneTrackedBoneKey, cx: number, cy: number, cz: number, angleRad: number) => {
    if (Math.abs(angleRad) < 1e-4) return;
    const bone = bones.get(key);
    if (!bone || !bone.parent) return;
    wrapperRoot.getWorldQuaternion(_ikRootWorldQuat);
    _tmpAxis.set(cx, cy, cz).normalize().applyQuaternion(_ikRootWorldQuat);
    bone.parent.updateMatrixWorld(true);
    bone.parent.getWorldQuaternion(_ikQParent);
    bone.getWorldQuaternion(_ikQBone);
    _ikQDelta.setFromAxisAngle(_tmpAxis, angleRad);
    _ikQBone.premultiply(_ikQDelta);
    bone.quaternion.copy(_ikQParent.invert()).multiply(_ikQBone);
    bone.updateMatrixWorld(true);
  };

  const setPose = (phase: MotoboyCutscenePosePhase, progress01: number, walkClock: number) => {
    const p = THREE.MathUtils.clamp(progress01, 0, 1);
    if (phase === 'idle') {
      if (manualPoseActive) {
        modelPivot.position.y = basePivotY;
        for (const [key, q] of restQuats) {
          const b = bones.get(key);
          if (b) b.quaternion.copy(q);
        }
        manualPoseActive = false;
      }
      return;
    }

    captureRestPose();
    manualPoseActive = true;

    // Restaura pose neutra ereta antes de compor em ordem hierárquica top-down
    for (const [key, q] of restQuats) {
      const b = bones.get(key);
      if (b) b.quaternion.copy(q);
    }
    modelPivot.position.y = basePivotY;
    wrapperRoot.updateMatrixWorld(true);

    let yOffset = 0;
    let hipsPitch = 0;
    let hipsYaw = 0;
    let spinePitch = 0;
    let spineYaw = 0;
    let spine1Pitch = 0;
    let headPitch = 0;
    let headYaw = 0;
    let lArmX = 0;
    let lArmZ = 0;
    let lForeArmX = 0;
    let rArmX = 0;
    let rArmZ = 0;
    let rForeArmX = 0;
    let lUpLegX = 0;
    let lUpLegZ = 0;
    let lLegX = 0;
    let lFootX = 0;
    let rUpLegX = 0;
    let rUpLegZ = 0;
    let rLegX = 0;
    let rFootX = 0;

    if (phase === 'portal_leap') {
      // Salto heróico diagonal para cima em câmera lenta: tronco inclinado na trajetória, joelho esquerdo elevado e braços dinâmicos
      const wind = Math.sin(walkClock * 6.5);
      const soar = Math.sin(p * Math.PI * 0.5);
      yOffset = 0.08 * soar;
      hipsPitch = -0.34 - soar * 0.14;
      hipsYaw = 0.14;
      spinePitch = -0.18;
      spine1Pitch = -0.12;
      headPitch = 0.34 + wind * 0.04;
      headYaw = -0.12;
      lArmX = -1.62 + wind * 0.07;
      lArmZ = 0.38;
      lForeArmX = -0.45;
      rArmX = 0.72 - wind * 0.07;
      rArmZ = -0.58;
      rForeArmX = -0.62;
      lUpLegX = -1.12 + wind * 0.05;
      lUpLegZ = 0.14;
      lLegX = 1.48;
      lFootX = 0.25;
      rUpLegX = 0.56 - wind * 0.04;
      rUpLegZ = -0.12;
      rLegX = 0.42;
      rFootX = 0.45;
    } else if (phase === 'falling') {
      const wind = Math.sin(walkClock * 11.5);
      hipsPitch = -0.14;
      spinePitch = -0.06;
      headPitch = 0.22;
      lArmX = -0.48 + wind * 0.08;
      lArmZ = 0.92;
      lForeArmX = -0.72;
      rArmX = -0.42 - wind * 0.08;
      rArmZ = -0.92;
      rForeArmX = -0.72;
      lUpLegX = -0.46 + wind * 0.05;
      lUpLegZ = 0.14;
      lLegX = 0.78;
      lFootX = 0.28;
      rUpLegX = -0.34 - wind * 0.05;
      rUpLegZ = -0.14;
      rLegX = 0.62;
      rFootX = 0.28;
    } else if (phase === 'landing_crouch') {
      const squash = Math.sin(p * Math.PI * 0.5);
      yOffset = -0.34 * squash;
      hipsPitch = 0.12 * squash;
      spinePitch = 0.34 * squash;
      spine1Pitch = 0.26 * squash;
      headPitch = -0.36 * squash;
      lArmX = THREE.MathUtils.lerp(-0.45, 0.42, squash);
      lArmZ = THREE.MathUtils.lerp(0.88, 0.34, squash);
      lForeArmX = -0.82;
      rArmX = THREE.MathUtils.lerp(-0.4, 0.42, squash);
      rArmZ = THREE.MathUtils.lerp(-0.88, -0.34, squash);
      rForeArmX = -0.82;
      lUpLegX = THREE.MathUtils.lerp(-0.44, -1.04, squash);
      lUpLegZ = 0.16;
      lLegX = THREE.MathUtils.lerp(0.75, 1.44, squash);
      lFootX = THREE.MathUtils.lerp(0.22, -0.36, squash);
      rUpLegX = THREE.MathUtils.lerp(-0.34, -0.98, squash);
      rUpLegZ = -0.16;
      rLegX = THREE.MathUtils.lerp(0.62, 1.38, squash);
      rFootX = THREE.MathUtils.lerp(0.22, -0.36, squash);
    } else if (phase === 'getting_up') {
      const stand = 1 - Math.pow(1 - p, 2);
      const rem = 1 - stand;
      yOffset = -0.34 * rem;
      hipsPitch = 0.12 * rem;
      spinePitch = 0.34 * rem + 0.04 * stand;
      spine1Pitch = 0.26 * rem;
      headPitch = -0.36 * rem;
      lArmX = 0.42 * rem;
      lArmZ = THREE.MathUtils.lerp(0.34, 0.14, stand);
      lForeArmX = THREE.MathUtils.lerp(-0.82, -0.18, stand);
      rArmX = 0.42 * rem;
      rArmZ = THREE.MathUtils.lerp(-0.34, -0.14, stand);
      rForeArmX = THREE.MathUtils.lerp(-0.82, -0.18, stand);
      lUpLegX = -1.04 * rem;
      lUpLegZ = 0.16 * rem;
      lLegX = 1.44 * rem + 0.05 * stand;
      lFootX = -0.36 * rem;
      rUpLegX = -0.98 * rem;
      rUpLegZ = -0.16 * rem;
      rLegX = 1.38 * rem + 0.05 * stand;
      rFootX = -0.36 * rem;
    } else if (phase === 'turn_to_beach') {
      const step = Math.sin(p * Math.PI);
      yOffset = 0.025 * step;
      hipsYaw = 0.12 * step;
      spineYaw = -0.08 * step;
      headYaw = -0.18 * (1 - p);
      lArmX = 0.14 * step;
      lArmZ = 0.14;
      lForeArmX = -0.22;
      rArmX = -0.14 * step;
      rArmZ = -0.14;
      rForeArmX = -0.22;
      lUpLegX = -0.22 * step;
      lLegX = 0.38 * step;
      rUpLegX = 0.14 * step;
      rLegX = 0.12 * step;
    } else if (phase === 'walking') {
      const g = walkClock * 4.9;
      const sg = Math.sin(g);
      const cg = Math.cos(g);
      yOffset = Math.abs(sg) * 0.032;
      hipsYaw = sg * 0.07;
      spinePitch = 0.075;
      spineYaw = -sg * 0.06;
      headPitch = -0.05 + Math.sin(walkClock * 1.4) * 0.035;
      lArmX = sg * 0.34;
      lArmZ = 0.15;
      lForeArmX = -0.30 - Math.max(0, -sg) * 0.25;
      rArmX = -sg * 0.34;
      rArmZ = -0.15;
      rForeArmX = -0.30 - Math.max(0, sg) * 0.25;
      lUpLegX = -sg * 0.44 - 0.06;
      lLegX = Math.max(0.06, cg * 0.56 + 0.26);
      lFootX = sg * 0.18 - 0.05;
      rUpLegX = sg * 0.44 - 0.06;
      rLegX = Math.max(0.06, -cg * 0.56 + 0.26);
      rFootX = -sg * 0.18 - 0.05;
    }

    modelPivot.position.y = basePivotY + yOffset;
    wrapperRoot.updateMatrixWorld(true);

    // Aplica em ordem top-down no espaço do personagem (+Z frente, +Y cima, +X esquerda)
    rotateCharAxis('Hips', 1, 0, 0, hipsPitch);
    rotateCharAxis('Hips', 0, 1, 0, hipsYaw);
    rotateCharAxis('Spine', 1, 0, 0, spinePitch);
    rotateCharAxis('Spine', 0, 1, 0, spineYaw);
    rotateCharAxis('Spine1', 1, 0, 0, spine1Pitch);
    rotateCharAxis('Head', 1, 0, 0, headPitch);
    rotateCharAxis('Head', 0, 1, 0, headYaw);

    rotateCharAxis('LeftArm', 1, 0, 0, lArmX);
    rotateCharAxis('LeftArm', 0, 0, 1, lArmZ);
    rotateCharAxis('LeftForeArm', 1, 0, 0, lForeArmX);
    rotateCharAxis('RightArm', 1, 0, 0, rArmX);
    rotateCharAxis('RightArm', 0, 0, 1, rArmZ);
    rotateCharAxis('RightForeArm', 1, 0, 0, rForeArmX);

    rotateCharAxis('LeftUpLeg', 1, 0, 0, lUpLegX);
    rotateCharAxis('LeftUpLeg', 0, 0, 1, lUpLegZ);
    rotateCharAxis('LeftLeg', 1, 0, 0, lLegX);
    rotateCharAxis('LeftFoot', 1, 0, 0, lFootX);

    rotateCharAxis('RightUpLeg', 1, 0, 0, rUpLegX);
    rotateCharAxis('RightUpLeg', 0, 0, 1, rUpLegZ);
    rotateCharAxis('RightLeg', 1, 0, 0, rLegX);
    rotateCharAxis('RightFoot', 1, 0, 0, rFootX);

    // Cauda do Gatolino balançando livremente na chegada à praia
    if (tailRig.length > 0) {
      const tailRate = phase === 'falling' ? 12.0 : 5.0;
      const tailAmp = phase === 'falling' ? 0.22 : 0.14;
      for (let ti = 0; ti < tailRig.length; ti++) {
        const entry = tailRig[ti];
        const waveY = Math.sin(walkClock * tailRate - ti * 0.72) * tailAmp;
        const waveX = Math.cos(walkClock * (tailRate * 0.7) - ti * 0.5) * (tailAmp * 0.45);
        _tailEulerTemp.set(waveX, waveY, 0, 'XYZ');
        _tailQuatTemp.setFromEuler(_tailEulerTemp);
        entry.bone.quaternion.copy(entry.restQuat).multiply(_tailQuatTemp);
      }
    }
  };

  return {
    isManualActive: () => manualPoseActive,
    setPose,
  };
}

const fbxCache = new Map<string, THREE.Group>();
const fbxLoadingPromises = new Map<string, Promise<THREE.Group>>();
let sharedMotoboyGradientMap: THREE.DataTexture | null = null;

function getMotoboyCartoonGradientMap(): THREE.DataTexture {
  if (sharedMotoboyGradientMap) return sharedMotoboyGradientMap;

  const steps = [156, 208, 242, 255];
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
  sharedMotoboyGradientMap = tex;
  return tex;
}

async function waitForGroupTexturesDecoded(group: THREE.Group): Promise<void> {
  const seen = new Set<THREE.Texture>();
  const waitList: Promise<void>[] = [];

  const collectTex = (tex: THREE.Texture | null | undefined, isColorMap: boolean) => {
    if (!tex || seen.has(tex)) return;
    seen.add(tex);
    if (isColorMap) {
      tex.colorSpace = THREE.SRGBColorSpace;
    }

    const img = tex.image as
      | (HTMLImageElement & { complete?: boolean; naturalWidth?: number; decode?: () => Promise<void> })
      | undefined;

    if (img && typeof HTMLImageElement !== 'undefined' && img instanceof HTMLImageElement) {
      const done =
        img.complete && (img.naturalWidth ?? 0) > 0
          ? Promise.resolve()
          : new Promise<void>((res) => {
              const finish = () => {
                img.removeEventListener('load', finish);
                img.removeEventListener('error', finish);
                res();
              };
              img.addEventListener('load', finish, { once: true });
              img.addEventListener('error', finish, { once: true });
              window.setTimeout(finish, 2000);
            });

      waitList.push(
        done
          .then(() => (typeof img.decode === 'function' ? img.decode().catch(() => {}) : undefined))
          .then(() => {
            tex.needsUpdate = true;
          })
      );
    } else if (tex.image) {
      tex.needsUpdate = true;
    }
  };

  group.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (!mesh.isMesh || !mesh.material) return;
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    for (const m of mats) {
      const std = m as THREE.MeshStandardMaterial & THREE.MeshPhongMaterial;
      collectTex(std.map, true);
      collectTex(std.emissiveMap, true);
      collectTex(std.normalMap, false);
    }
  });

  if (waitList.length > 0) {
    await Promise.all(waitList);
  }
}

const TRIPO_TAIL_BONE_NAMES = ['TripoTail0', 'TripoTail1', 'TripoTail2', 'TripoTail3'] as const;
const TRIPO_TAIL_WORLD_ANCHORS: ReadonlyArray<[number, number, number]> = [
  [-0.032, 0.335, 0.0],
  [-0.125, 0.295, -0.045],
  [-0.175, 0.24, -0.145],
  [-0.132, 0.195, -0.245],
];
const _tailEulerTemp = new THREE.Euler(0, 0, 0, 'XYZ');
const _tailQuatTemp = new THREE.Quaternion();

function getTripoTailRig(modelGroup: THREE.Object3D): Array<{ bone: THREE.Bone; restQuat: THREE.Quaternion }> {
  const rig: Array<{ bone: THREE.Bone; restQuat: THREE.Quaternion }> = [];
  for (const name of TRIPO_TAIL_BONE_NAMES) {
    const obj = modelGroup.getObjectByName(name);
    if (obj && (obj as THREE.Bone).isBone) {
      const bone = obj as THREE.Bone;
      rig.push({ bone, restQuat: bone.quaternion.clone() });
    }
  }
  return rig;
}

/**
 * Analisa o rig do modelo com cauda (Tripo Mixamo sem ossos na cauda), isola por BFS geodésica
 * apenas os vértices traseiros da cauda sem tocar nas pernas/tronco, cria 4 ossos encadeados
 * (TripoTail0..3) em mixamorigHips e atualiza o Skeleton + pesos antes de gerar os contornos.
 */
function injectProceduralTailBonesIfNeeded(modelGroup: THREE.Group, fbxPath: string): void {
  if (!fbxPath.includes('motoboy_cauda')) return;
  if (modelGroup.getObjectByName(TRIPO_TAIL_BONE_NAMES[0])) return;

  const hipsObj = modelGroup.getObjectByName('mixamorigHips');
  if (!hipsObj || !(hipsObj as THREE.Bone).isBone) return;
  const hipsBone = hipsObj as THREE.Bone;

  let targetSkinnedMesh: THREE.SkinnedMesh | null = null;
  modelGroup.traverse((node) => {
    if (!targetSkinnedMesh && (node as THREE.SkinnedMesh).isSkinnedMesh) {
      targetSkinnedMesh = node as THREE.SkinnedMesh;
    }
  });
  if (!targetSkinnedMesh) return;
  const skMesh = targetSkinnedMesh as THREE.SkinnedMesh;
  const geo = skMesh.geometry;
  const posAttr = geo.attributes.position as THREE.BufferAttribute | undefined;
  const skinIdxAttr = geo.attributes.skinIndex as THREE.BufferAttribute | undefined;
  const skinWgtAttr = geo.attributes.skinWeight as THREE.BufferAttribute | undefined;
  if (!posAttr || !skinIdxAttr || !skinWgtAttr || !skMesh.skeleton) return;

  modelGroup.updateMatrixWorld(true);

  const vertCount = posAttr.count;
  const vertWorld = new Array<THREE.Vector3>(vertCount);
  const weldedBuckets = new Map<string, number[]>();
  const tmpV = new THREE.Vector3();

  for (let i = 0; i < vertCount; i++) {
    tmpV.fromBufferAttribute(posAttr, i).applyMatrix4(skMesh.matrixWorld);
    const p = tmpV.clone();
    vertWorld[i] = p;
    const key = `${Math.round(p.x * 1e4)},${Math.round(p.y * 1e4)},${Math.round(p.z * 1e4)}`;
    let bucket = weldedBuckets.get(key);
    if (!bucket) {
      bucket = [];
      weldedBuckets.set(key, bucket);
    }
    bucket.push(i);
  }

  const indexAttr = geo.index;
  const adj: number[][] = Array.from({ length: vertCount }, () => []);
  const triCount = indexAttr ? Math.floor(indexAttr.count / 3) : Math.floor(vertCount / 3);
  for (let t = 0; t < triCount; t++) {
    const i0 = indexAttr ? indexAttr.getX(t * 3) : t * 3;
    const i1 = indexAttr ? indexAttr.getX(t * 3 + 1) : t * 3 + 1;
    const i2 = indexAttr ? indexAttr.getX(t * 3 + 2) : t * 3 + 2;
    adj[i0].push(i1, i2);
    adj[i1].push(i0, i2);
    adj[i2].push(i0, i1);
  }

  // Flood-fill a partir dos vértices distais puros da cauda (x < -0.08, y <= 0.415) parando exatamente na costura do quadril
  const isTailVert = new Uint8Array(vertCount);
  const queue: number[] = [];
  for (let i = 0; i < vertCount; i++) {
    if (vertWorld[i].x < -0.08 && vertWorld[i].y <= 0.415) {
      isTailVert[i] = 1;
      queue.push(i);
    }
  }
  for (let q = 0; q < queue.length; q++) {
    const cur = queue[q];
    const cw = vertWorld[cur];
    const key = `${Math.round(cw.x * 1e4)},${Math.round(cw.y * 1e4)},${Math.round(cw.z * 1e4)}`;
    const samePos = weldedBuckets.get(key);
    if (!samePos) continue;
    for (let s = 0; s < samePos.length; s++) {
      const si = samePos[s];
      if (!isTailVert[si]) {
        isTailVert[si] = 1;
        queue.push(si);
      }
      const nbs: number[] = adj[si];
      for (let n = 0; n < nbs.length; n++) {
        const nb = nbs[n];
        if (!isTailVert[nb] && vertWorld[nb].x <= -0.022 && vertWorld[nb].y <= 0.415) {
          isTailVert[nb] = 1;
          queue.push(nb);
        }
      }
    }
  }
  if (queue.length < 40) return;

  // Distância geodésica em saltos desde a raiz (x >= -0.035) para pesar fielmente a cauda mesmo na curva em S
  const hopDist = new Int32Array(vertCount).fill(-1);
  const hopQueue: number[] = [];
  for (let q = 0; q < queue.length; q++) {
    const idx = queue[q];
    if (vertWorld[idx].x >= -0.035) {
      hopDist[idx] = 0;
      hopQueue.push(idx);
    }
  }
  let maxHop = 1;
  for (let q = 0; q < hopQueue.length; q++) {
    const u = hopQueue[q];
    const nextHop = hopDist[u] + 1;
    const uw = vertWorld[u];
    const key = `${Math.round(uw.x * 1e4)},${Math.round(uw.y * 1e4)},${Math.round(uw.z * 1e4)}`;
    const samePos = weldedBuckets.get(key);
    if (!samePos) continue;
    for (let s = 0; s < samePos.length; s++) {
      const si = samePos[s];
      if (hopDist[si] === -1) {
        hopDist[si] = hopDist[u];
        hopQueue.push(si);
      }
      const nbs: number[] = adj[si];
      for (let n = 0; n < nbs.length; n++) {
        const nb = nbs[n];
        if (isTailVert[nb] && hopDist[nb] === -1) {
          hopDist[nb] = nextHop;
          if (nextHop > maxHop) maxHop = nextHop;
          hopQueue.push(nb);
        }
      }
    }
  }

  // Cria a cadeia de 4 ossos TripoTail0..3 sob mixamorigHips exatamente ao longo da linha central geodésica
  const oldBones = skMesh.skeleton.bones;
  const oldInverses = skMesh.skeleton.boneInverses;
  const hipsBoneIndex = oldBones.indexOf(hipsBone);
  if (hipsBoneIndex < 0) return;

  const tailBones: THREE.Bone[] = [];
  let parentNode: THREE.Object3D = hipsBone;
  for (let k = 0; k < TRIPO_TAIL_BONE_NAMES.length; k++) {
    const bone = new THREE.Bone();
    bone.name = TRIPO_TAIL_BONE_NAMES[k];
    const [wx, wy, wz] = TRIPO_TAIL_WORLD_ANCHORS[k];
    const localPos = new THREE.Vector3(wx, wy, wz);
    parentNode.updateMatrixWorld(true);
    parentNode.worldToLocal(localPos);
    bone.position.copy(localPos);
    bone.quaternion.identity();
    bone.scale.setScalar(1);
    parentNode.add(bone);
    tailBones.push(bone);
    parentNode = bone;
  }

  modelGroup.updateMatrixWorld(true);

  const newBones = [...oldBones, ...tailBones];
  const newInverses = [
    ...oldInverses.map((m) => m.clone()),
    ...tailBones.map((b) => new THREE.Matrix4().copy(b.matrixWorld).invert()),
  ];
  const baseIdx = oldBones.length;

  // Pesagem suave entre [hips -> T0 -> T1 -> T2 -> T3] garantindo costura firme sem rasgar na cintura
  const segmentCenters = [0.06, 0.36, 0.68, 0.94];
  for (let q = 0; q < queue.length; q++) {
    const vIdx = queue[q];
    const h = hopDist[vIdx] >= 0 ? hopDist[vIdx] : maxHop;
    const t = THREE.MathUtils.clamp(h / maxHop, 0, 1);

    if (t < 0.14) {
      const u = THREE.MathUtils.smoothstep(t, 0, 0.14);
      skinIdxAttr.setXYZW(vIdx, hipsBoneIndex, baseIdx, 0, 0);
      skinWgtAttr.setXYZW(vIdx, 1 - u, u, 0, 0);
      continue;
    }

    let bA = 0;
    let bB = 1;
    let blend = 0;
    if (t <= segmentCenters[1]) {
      bA = 0;
      bB = 1;
      blend = THREE.MathUtils.smoothstep(t, segmentCenters[0], segmentCenters[1]);
    } else if (t <= segmentCenters[2]) {
      bA = 1;
      bB = 2;
      blend = THREE.MathUtils.smoothstep(t, segmentCenters[1], segmentCenters[2]);
    } else {
      bA = 2;
      bB = 3;
      blend = THREE.MathUtils.smoothstep(t, segmentCenters[2], segmentCenters[3]);
    }
    skinIdxAttr.setXYZW(vIdx, baseIdx + bA, baseIdx + bB, 0, 0);
    skinWgtAttr.setXYZW(vIdx, 1 - blend, blend, 0, 0);
  }
  skinIdxAttr.needsUpdate = true;
  skinWgtAttr.needsUpdate = true;

  const updatedSkeleton = new THREE.Skeleton(newBones, newInverses);
  skMesh.bind(updatedSkeleton, skMesh.bindMatrix.clone());
}

const motoboyOutlineGeoCache = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>();

function getSimplifiedMotoboyOutlineGeo(sourceGeo: THREE.BufferGeometry): THREE.BufferGeometry {
  const cached = motoboyOutlineGeoCache.get(sourceGeo);
  if (cached) return cached;

  const idx = sourceGeo.getIndex();
  if (!idx || !isMeshSimplifierReady() || idx.count / 3 <= 12000) {
    return sourceGeo;
  }

  const shallow = sourceGeo.clone();
  const simplified = simplifyIndexedAttributesInPlace(shallow, {
    targetRatio: 0.65,
    minTriangles: 8000,
    maxError: 0.004,
    lockBorder: true,
    permissive: false,
  });
  const result = simplified ? shallow : sourceGeo;
  if (!simplified) shallow.dispose();
  motoboyOutlineGeoCache.set(sourceGeo, result);
  return result;
}

const yieldMainThreadFrame = (): Promise<void> =>
  new Promise<void>((resolve) => {
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(() => resolve());
    } else {
      setTimeout(resolve, 0);
    }
  });

function loadMotoboyFbx(fbxPath: string): Promise<THREE.Group> {
  const cached = fbxCache.get(fbxPath);
  if (cached) return Promise.resolve(cached);
  const inflight = fbxLoadingPromises.get(fbxPath);
  if (inflight) return inflight;

  const promise = new Promise<THREE.Group>((resolve, reject) => {
    let parsedGroup: THREE.Group | null = null;
    let managerDone = false;
    let settled = false;

    const finalize = async () => {
      if (!parsedGroup || settled) return;
      settled = true;
      await yieldMainThreadFrame();
      injectProceduralTailBonesIfNeeded(parsedGroup, fbxPath);
      await waitForGroupTexturesDecoded(parsedGroup);
      // Preserva a topologia e costuras UV originais do personagem herói sem deformar rostos/jaquetas.
      fbxCache.set(fbxPath, parsedGroup);
      fbxLoadingPromises.delete(fbxPath);
      resolve(parsedGroup);
    };

    const manager = new THREE.LoadingManager();
    manager.onLoad = () => {
      managerDone = true;
      void finalize();
    };

    const loader = new FBXLoader(manager);
    loader.load(
      fbxPath,
      (group: THREE.Group) => {
        parsedGroup = group;
        // Se todas as texturas já estiverem em cache ou embarcadas síncronas, garante resolução rápida.
        if (managerDone) {
          void finalize();
        } else {
          window.setTimeout(() => void finalize(), 350);
        }
      },
      undefined,
      (err: unknown) => {
        console.error(`[motoboyModelLoader] Erro ao carregar FBX ${fbxPath}:`, err);
        fbxLoadingPromises.delete(fbxPath);
        reject(err);
      }
    );
  });

  fbxLoadingPromises.set(fbxPath, promise);
  return promise;
}

interface SharedMixamoIdleSource {
  refFbx: THREE.Group;
  rawClip: THREE.AnimationClip;
}

let sharedMixamoIdleSourcePromise: Promise<SharedMixamoIdleSource | null> | null = null;
const retargetedIdleClipCache = new Map<string, THREE.AnimationClip>();

function loadSharedMixamoIdleSource(): Promise<SharedMixamoIdleSource | null> {
  if (sharedMixamoIdleSourcePromise) return sharedMixamoIdleSourcePromise;
  sharedMixamoIdleSourcePromise = loadMotoboyFbx('/assets/motoboys/motoboy_breathing.fbx')
    .then((refFbx) => {
      const src = refFbx.animations?.[0];
      if (!src) return null;
      return { refFbx, rawClip: src };
    })
    .catch((err) => {
      console.warn('[motoboyModelLoader] Aviso ao carregar animação Idle compartilhada:', err);
      return null;
    });
  return sharedMixamoIdleSourcePromise;
}

/**
 * Retargeting hierárquico exato em espaço de mundo a partir do rig referência (motoboy_breathing.fbx)
 * para modelos FBX sem clip embutido (ex: Alien, Pilota, Gatolino).
 * Corrige torções nos ombros/clavículas (como RightShoulder 117° no Gatolino) que afundavam o peitoral!
 */
async function loadRetargetedMixamoIdleClip(
  targetBindGroup: THREE.Object3D,
  cacheKey?: string
): Promise<THREE.AnimationClip | null> {
  if (cacheKey) {
    const cached = retargetedIdleClipCache.get(cacheKey);
    if (cached) return cached;
  }

  const srcBundle = await loadSharedMixamoIdleSource();
  if (!srcBundle) return null;

  const { refFbx, rawClip } = srcBundle;
  refFbx.updateMatrixWorld(true);
  targetBindGroup.updateMatrixWorld(true);

  const srcLS = new THREE.Vector3();
  const srcRS = new THREE.Vector3();
  const dstLS = new THREE.Vector3();
  const dstRS = new THREE.Vector3();
  refFbx.getObjectByName('mixamorigLeftShoulder')?.getWorldPosition(srcLS);
  refFbx.getObjectByName('mixamorigRightShoulder')?.getWorldPosition(srcRS);
  targetBindGroup.getObjectByName('mixamorigLeftShoulder')?.getWorldPosition(dstLS);
  targetBindGroup.getObjectByName('mixamorigRightShoulder')?.getWorldPosition(dstRS);

  const srcVec = srcRS.sub(srcLS).setY(0);
  const dstVec = dstRS.sub(dstLS).setY(0);
  const alignQ = new THREE.Quaternion();
  if (srcVec.lengthSq() > 1e-6 && dstVec.lengthSq() > 1e-6) {
    alignQ.setFromUnitVectors(dstVec.normalize(), srcVec.normalize());
  }

  const srcBones = new Map<string, THREE.Object3D>();
  refFbx.traverse((o) => {
    if ((o as THREE.Bone).isBone && o.name) srcBones.set(o.name, o);
  });
  const dstBones = new Map<string, THREE.Object3D>();
  targetBindGroup.traverse((o) => {
    if ((o as THREE.Bone).isBone && o.name) dstBones.set(o.name, o);
  });

  const retargetedTracks: THREE.KeyframeTrack[] = [];
  const qTmp = new THREE.Quaternion();
  const wSrcB = new THREE.Quaternion();
  const wSrcP = new THREE.Quaternion();
  const wDstB = new THREE.Quaternion();
  const wDstP = new THREE.Quaternion();
  const wDstAlignedB = new THREE.Quaternion();
  const wDstAlignedP = new THREE.Quaternion();
  const cParent = new THREE.Quaternion();
  const cBoneInv = new THREE.Quaternion();
  const qOut = new THREE.Quaternion();

  for (const track of rawClip.tracks) {
    if (!track.name.endsWith('.quaternion') || track.name === 'Armature.quaternion') continue;
    const boneName = track.name.slice(0, -'.quaternion'.length);
    const sBone = srcBones.get(boneName);
    const dBone = dstBones.get(boneName);
    if (!sBone || !dBone || !sBone.parent || !dBone.parent) continue;

    sBone.getWorldQuaternion(wSrcB);
    sBone.parent.getWorldQuaternion(wSrcP);
    dBone.getWorldQuaternion(wDstB);
    dBone.parent.getWorldQuaternion(wDstP);

    wDstAlignedB.copy(alignQ).multiply(wDstB);
    if (boneName === 'mixamorigHips') {
      wDstAlignedP.copy(wDstP);
    } else {
      wDstAlignedP.copy(alignQ).multiply(wDstP);
    }

    cParent.copy(wDstAlignedP).invert().multiply(wSrcP);
    cBoneInv.copy(wSrcB).invert().multiply(wDstAlignedB);

    const outValues = new Float32Array(track.values.length);
    for (let k = 0; k < track.values.length; k += 4) {
      qTmp.set(track.values[k], track.values[k + 1], track.values[k + 2], track.values[k + 3]);
      qOut.copy(cParent).multiply(qTmp).multiply(cBoneInv).normalize();
      outValues[k] = qOut.x;
      outValues[k + 1] = qOut.y;
      outValues[k + 2] = qOut.z;
      outValues[k + 3] = qOut.w;
    }

    retargetedTracks.push(new THREE.QuaternionKeyframeTrack(track.name, track.times, outValues));
  }

  const clip = new THREE.AnimationClip(
    `MotoboyRetargetedIdle_${cacheKey || 'default'}`,
    rawClip.duration,
    retargetedTracks
  );
  if (cacheKey) {
    retargetedIdleClipCache.set(cacheKey, clip);
  }
  return clip;
}

interface RiderShaderFxUniforms {
  uDamageFlash: { value: number };
  uThermalVision: { value: number };
  uThermalTime: { value: number };
  uCashFlashIntensity: { value: number };
  uCashFlashColor: { value: THREE.Color };
  uBurnIntensity: { value: number };
}

interface GeomLegNormBounds {
  minY: number;
  spanY: number;
  centerX: number;
  halfSpanX: number;
}

function computeGeomLegBounds(geo: THREE.BufferGeometry): GeomLegNormBounds {
  if (!geo.boundingBox) geo.computeBoundingBox();
  const bb = geo.boundingBox;
  if (!bb) {
    return { minY: 0, spanY: 1.75, centerX: 0, halfSpanX: 0.45 };
  }
  const minY = bb.min.y;
  const spanY = Math.max(0.01, bb.max.y - bb.min.y);
  const centerX = (bb.min.x + bb.max.x) * 0.5;
  const halfSpanX = Math.max(0.01, (bb.max.x - bb.min.x) * 0.5);
  return { minY, spanY, centerX, halfSpanX };
}

function createCartoonOutlineMaterial(
  localExtrusion: number,
  colorHex = 0x110c09,
  bounds?: GeomLegNormBounds,
  fxUniforms?: RiderShaderFxUniforms
): THREE.MeshBasicMaterial {
  const mat = new THREE.MeshBasicMaterial({
    color: colorHex,
    side: THREE.BackSide,
    transparent: Boolean(fxUniforms),
    opacity: 1.0,
    polygonOffset: true,
    polygonOffsetFactor: 1,
    polygonOffsetUnits: 1,
  });

  const extrudeVal = localExtrusion.toFixed(5);
  mat.customProgramCacheKey = () =>
    fxUniforms && bounds
      ? `motoboy_outline_fx_${extrudeVal}_${bounds.minY.toFixed(5)}_${bounds.spanY.toFixed(5)}_${bounds.centerX.toFixed(5)}_${bounds.halfSpanX.toFixed(5)}`
      : `motoboy_outline_plain_${extrudeVal}`;
  mat.onBeforeCompile = (shader) => {
    if (fxUniforms && bounds) {
      shader.uniforms.uDamageFlash = fxUniforms.uDamageFlash;
      shader.uniforms.uThermalVision = fxUniforms.uThermalVision;
      shader.uniforms.uThermalTime = fxUniforms.uThermalTime;
      shader.uniforms.uBurnIntensity = fxUniforms.uBurnIntensity;

      const minYStr = bounds.minY.toFixed(5);
      const spanYStr = bounds.spanY.toFixed(5);
      const cxStr = bounds.centerX.toFixed(5);
      const hsxStr = bounds.halfSpanX.toFixed(5);

      shader.vertexShader =
        `uniform float uThermalVision;\nvarying float vNormBindY;\nvarying float vNormAbsX;\n` +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
          #include <begin_vertex>
          vNormBindY = clamp((position.y - (${minYStr})) / (${spanYStr}), 0.0, 1.0);
          vNormAbsX = clamp(abs(position.x - (${cxStr})) / (${hsxStr}), 0.0, 2.0);
          vec3 safeN = length(normal) > 0.0001 ? normalize(normal) : vec3(0.0, 1.0, 0.0);
          float legBoost = (1.0 - smoothstep(0.45, 0.50, vNormBindY)) * uThermalVision * 0.45;
          transformed += safeN * (${extrudeVal} * (1.0 + legBoost));
          `
        );

      shader.fragmentShader =
        `uniform float uDamageFlash;\nuniform float uThermalVision;\nuniform float uThermalTime;\nuniform float uBurnIntensity;\nvarying float vNormBindY;\nvarying float vNormAbsX;\n` +
        shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
          if (uThermalVision > 0.001) {
            float legMask = (1.0 - smoothstep(0.45, 0.50, vNormBindY)) * (1.0 - smoothstep(0.22, 0.30, vNormAbsX));
            float pulse = 0.8 + 0.2 * sin(uThermalTime * 8.0);
            outgoingLight = mix(outgoingLight, vec3(1.0, 0.48, 0.04) * (1.45 * pulse), legMask * uThermalVision);
          }
          if (uBurnIntensity > 0.001) {
            float flicker = 0.65 + 0.35 * sin(uThermalTime * 28.0 + vNormBindY * 14.0);
            outgoingLight = mix(outgoingLight, vec3(1.0, 0.42, 0.04) * (1.35 * flicker), clamp(uBurnIntensity * 0.68, 0.0, 0.82));
          }
          if (uDamageFlash > 0.001) {
            outgoingLight = mix(outgoingLight, vec3(0.85, 0.02, 0.02), clamp(uDamageFlash, 0.0, 1.0));
          }
          #include <opaque_fragment>
          `
        );
    } else {
      shader.vertexShader = shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        vec3 safeN = length(normal) > 0.0001 ? normalize(normal) : vec3(0.0, 1.0, 0.0);
        transformed += safeN * ${extrudeVal};
        `
      );
    }
  };

  return mat;
}

function buildAlienCompanionUFO(
  gradientMap: THREE.DataTexture,
  disposableMaterials: THREE.Material[]
): {
  group: THREE.Group;
  update: (clock: number, dt: number, steerLean: number) => void;
} {
  const group = new THREE.Group();
  group.name = 'AlienCompanionUFO';

  const outlineMat = new THREE.MeshBasicMaterial({ color: 0x090d16, side: THREE.BackSide });
  const hullMat = new THREE.MeshToonMaterial({ color: 0x94a3b8, gradientMap });
  const rimMat = new THREE.MeshToonMaterial({ color: 0x10b981, gradientMap });
  const goldTrimMat = new THREE.MeshToonMaterial({ color: 0xfacc15, gradientMap });
  const domeMat = new THREE.MeshToonMaterial({
    color: 0x38bdf8,
    gradientMap,
    transparent: true,
    opacity: 0.78,
  });
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0x34d399,
    transparent: true,
    opacity: 0.24,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  disposableMaterials.push(outlineMat, hullMat, rimMat, goldTrimMat, domeMat, beamMat);

  const saucerDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.155, 0.038, 20), hullMat);
  const saucerOutline = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 0.168, 0.05, 20),
    outlineMat
  );
  group.add(saucerDisc, saucerOutline);

  const rimTorus = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.016, 10, 24), rimMat);
  rimTorus.rotation.x = Math.PI / 2;
  const rimOut = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.023, 10, 24), outlineMat);
  rimOut.rotation.x = Math.PI / 2;
  group.add(rimTorus, rimOut);

  const underCap = new THREE.Mesh(new THREE.SphereGeometry(0.068, 14, 10), goldTrimMat);
  underCap.position.y = -0.016;
  underCap.scale.set(1, 0.45, 1);
  group.add(underCap);

  const glassDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.082, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
    domeMat
  );
  glassDome.position.y = 0.012;
  const domeOutline = new THREE.Mesh(
    new THREE.SphereGeometry(0.089, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
    outlineMat
  );
  domeOutline.position.y = 0.012;
  group.add(glassDome, domeOutline);

  // Pequena antena cartoon no topo da cúpula
  const antennaStem = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.007, 0.055, 8), hullMat);
  antennaStem.position.y = 0.105;
  const antennaOrbMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
  disposableMaterials.push(antennaOrbMat);
  const antennaOrb = new THREE.Mesh(new THREE.SphereGeometry(0.016, 10, 10), antennaOrbMat);
  antennaOrb.position.y = 0.136;
  const antennaOrbOut = new THREE.Mesh(new THREE.SphereGeometry(0.021, 10, 10), outlineMat);
  antennaOrbOut.position.y = 0.136;
  group.add(antennaStem, antennaOrb, antennaOrbOut);

  // Luzes coloridas giratórias ao redor do disco
  const lightMats: THREE.MeshBasicMaterial[] = [];
  const lightGeo = new THREE.SphereGeometry(0.013, 8, 8);
  for (let i = 0; i < 6; i++) {
    const lMat = new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xfef08a : 0x38bdf8 });
    disposableMaterials.push(lMat);
    lightMats.push(lMat);
    const ang = (i / 6) * Math.PI * 2;
    const bulb = new THREE.Mesh(lightGeo, lMat);
    bulb.position.set(Math.cos(ang) * 0.15, 0.002, Math.sin(ang) * 0.15);
    group.add(bulb);
  }

  // Mini anel de feixe abduzido discreto abaixo do disco
  const beamRing = new THREE.Mesh(new THREE.RingGeometry(0.035, 0.085, 18), beamMat);
  beamRing.rotation.x = -Math.PI / 2;
  beamRing.position.y = -0.055;
  group.add(beamRing);

  const update = (clock: number, dt: number, steerLean: number) => {
    // Trajetória livre em oito suave + oscilação vertical orgânica sem poluir a visão
    const fig8X = Math.sin(clock * 0.72) * 0.14 + Math.cos(clock * 1.31) * 0.05;
    const bobY = Math.sin(clock * 1.48) * 0.065 + Math.cos(clock * 0.85) * 0.025;
    const swayZ = Math.cos(clock * 0.64) * 0.11;

    group.position.set(-0.46 + fig8X - steerLean * 0.06, 1.54 + bobY, 0.14 + swayZ);
    group.rotation.y = (group.rotation.y + dt * 2.4) % (Math.PI * 2);
    group.rotation.z = -steerLean * 0.22 + Math.cos(clock * 1.15) * 0.12;
    group.rotation.x = Math.sin(clock * 0.95) * 0.1;

    const ringScale = 0.85 + Math.sin(clock * 3.2) * 0.18;
    beamRing.scale.setScalar(ringScale);
    beamMat.opacity = 0.16 + Math.sin(clock * 3.2) * 0.08;

    const activeIdx = Math.floor(clock * 3.5) % lightMats.length;
    for (let i = 0; i < lightMats.length; i++) {
      lightMats[i].color.setHex(
        i === activeIdx ? 0xffffff : i % 2 === 0 ? 0xfacc15 : 0x34d399
      );
    }
  };

  return { group, update };
}

function applyCartoonMaterialsAndOutline(
  modelGroup: THREE.Group,
  castShadow: boolean,
  receiveShadow: boolean,
  fxUniforms?: RiderShaderFxUniforms,
  _characterId?: MotoboyCharacterId
): {
  toonMaterials: THREE.MeshToonMaterial[];
  outlineMaterials: THREE.MeshBasicMaterial[];
  allDisposableMaterials: THREE.Material[];
} {
  const gradientMap = getMotoboyCartoonGradientMap();
  const toonMaterials: THREE.MeshToonMaterial[] = [];
  const outlineMaterials: THREE.MeshBasicMaterial[] = [];
  const allDisposableMaterials: THREE.Material[] = [];
  const skinnedMeshes: THREE.SkinnedMesh[] = [];
  const staticMeshes: THREE.Mesh[] = [];

  modelGroup.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      const mesh = child as THREE.Mesh;
      if (mesh.userData?.isCartoonOutline) return;

      mesh.castShadow = castShadow;
      mesh.receiveShadow = receiveShadow;
      mesh.frustumCulled = false;

      const origMat = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as
        | THREE.MeshStandardMaterial
        | THREE.MeshPhongMaterial
        | undefined;
      const texMap = origMat?.map || null;
      if (texMap) {
        texMap.colorSpace = THREE.SRGBColorSpace;
      }

      const toonMat = new THREE.MeshToonMaterial({
        map: texMap,
        color: 0xffffff,
        gradientMap,
        transparent: false,
        opacity: 1.0,
      });

      if (fxUniforms && mesh.geometry) {
        const bounds = computeGeomLegBounds(mesh.geometry);
        const minYStr = bounds.minY.toFixed(5);
        const spanYStr = bounds.spanY.toFixed(5);
        const cxStr = bounds.centerX.toFixed(5);
        const hsxStr = bounds.halfSpanX.toFixed(5);

        toonMat.customProgramCacheKey = () =>
          `motoboy_toon_fx_${minYStr}_${spanYStr}_${cxStr}_${hsxStr}`;
        toonMat.onBeforeCompile = (shader) => {
          shader.uniforms.uDamageFlash = fxUniforms.uDamageFlash;
          shader.uniforms.uThermalVision = fxUniforms.uThermalVision;
          shader.uniforms.uThermalTime = fxUniforms.uThermalTime;
          shader.uniforms.uCashFlashIntensity = fxUniforms.uCashFlashIntensity;
          shader.uniforms.uCashFlashColor = fxUniforms.uCashFlashColor;
          shader.uniforms.uBurnIntensity = fxUniforms.uBurnIntensity;

          shader.vertexShader =
            `varying float vNormBindY;\nvarying float vNormAbsX;\nvarying vec3 vBindRawPos;\n` +
            shader.vertexShader.replace(
              '#include <begin_vertex>',
              `
              #include <begin_vertex>
              vNormBindY = clamp((position.y - (${minYStr})) / (${spanYStr}), 0.0, 1.0);
              vNormAbsX = clamp(abs(position.x - (${cxStr})) / (${hsxStr}), 0.0, 2.0);
              vBindRawPos = position;
              `
            );

          shader.fragmentShader =
            `uniform float uDamageFlash;\nuniform float uThermalVision;\nuniform float uThermalTime;\nuniform float uCashFlashIntensity;\nuniform vec3 uCashFlashColor;\nuniform float uBurnIntensity;\nvarying float vNormBindY;\nvarying float vNormAbsX;\nvarying vec3 vBindRawPos;\n` +
            shader.fragmentShader.replace(
              '#include <opaque_fragment>',
              `
              if (uThermalVision > 0.001) {
                float legMaskY = 1.0 - smoothstep(0.45, 0.50, vNormBindY);
                float legMaskX = 1.0 - smoothstep(0.22, 0.30, vNormAbsX);
                float legMask = legMaskY * legMaskX;
                if (legMask > 0.001) {
                  float scanWave = 0.5 + 0.5 * sin(vNormBindY * 30.0 - uThermalTime * 10.0);
                  float pulse = 0.86 + 0.14 * sin(uThermalTime * 7.5);
                  float heatCore = clamp((1.0 - vNormAbsX * 2.4) * 0.65 + scanWave * 0.35, 0.0, 1.0);
                  vec3 coldOuter = vec3(0.88, 0.08, 0.02);
                  vec3 warmMid = vec3(1.0, 0.36, 0.0);
                  vec3 hotInner = vec3(1.0, 0.90, 0.22);
                  vec3 thermalCol = mix(coldOuter, warmMid, smoothstep(0.0, 0.55, heatCore));
                  thermalCol = mix(thermalCol, hotInner, smoothstep(0.55, 1.0, heatCore));
                  outgoingLight = mix(outgoingLight, thermalCol * (1.58 * pulse), legMask * uThermalVision);
                }
              }
              if (uBurnIntensity > 0.001) {
                float wave = 0.5 + 0.5 * sin(vNormBindY * 22.0 - uThermalTime * 24.0 + vBindRawPos.x * 18.0);
                float rimHot = clamp(wave * 0.72 + vNormBindY * 0.36, 0.0, 1.0);
                vec3 emberCol = mix(vec3(0.95, 0.14, 0.02), vec3(1.0, 0.74, 0.12), rimHot);
                outgoingLight = mix(outgoingLight, emberCol * 1.48, clamp(uBurnIntensity * (0.45 + 0.38 * wave), 0.0, 0.88));
              }
              if (uCashFlashIntensity > 0.001) {
                outgoingLight = mix(outgoingLight, uCashFlashColor * 1.55, clamp(uCashFlashIntensity, 0.0, 1.0));
              }
              if (uDamageFlash > 0.001) {
                outgoingLight = mix(outgoingLight, vec3(1.0, 0.07, 0.05) * 1.65, clamp(uDamageFlash, 0.0, 1.0));
              }
              #include <opaque_fragment>
              `
            );
        };
      }

      toonMaterials.push(toonMat);
      allDisposableMaterials.push(toonMat);
      mesh.material = toonMat;

      if ((mesh as THREE.SkinnedMesh).isSkinnedMesh) {
        skinnedMeshes.push(mesh as THREE.SkinnedMesh);
      } else {
        staticMeshes.push(mesh);
      }
    }
  });

  const computeLocalOutlineOffset = (geo: THREE.BufferGeometry): number => {
    if (!geo.boundingBox) geo.computeBoundingBox();
    const bb = geo.boundingBox;
    if (!bb) return 0.008;
    const span = Math.max(bb.max.x - bb.min.x, bb.max.y - bb.min.y, bb.max.z - bb.min.z);
    return span > 0.01 ? span * 0.0078 : 0.008;
  };

  for (const mesh of staticMeshes) {
    const bounds = fxUniforms ? computeGeomLegBounds(mesh.geometry) : undefined;
    const outMat = createCartoonOutlineMaterial(
      computeLocalOutlineOffset(mesh.geometry),
      0x110c09,
      bounds,
      fxUniforms
    );
    outlineMaterials.push(outMat);
    allDisposableMaterials.push(outMat);
    const outlineGeo = getSimplifiedMotoboyOutlineGeo(mesh.geometry);
    const outlineMesh = new THREE.Mesh(outlineGeo, outMat);
    outlineMesh.userData.isCartoonOutline = true;
    outlineMesh.frustumCulled = false;
    outlineMesh.castShadow = false;
    outlineMesh.receiveShadow = false;
    mesh.add(outlineMesh);
  }

  for (const skinnedMesh of skinnedMeshes) {
    try {
      const bounds = fxUniforms ? computeGeomLegBounds(skinnedMesh.geometry) : undefined;
      const outMat = createCartoonOutlineMaterial(
        computeLocalOutlineOffset(skinnedMesh.geometry),
        0x110c09,
        bounds,
        fxUniforms
      );
      outlineMaterials.push(outMat);
      allDisposableMaterials.push(outMat);

      const outlineGeo = getSimplifiedMotoboyOutlineGeo(skinnedMesh.geometry);
      const outlineSkinned = new THREE.SkinnedMesh(outlineGeo, outMat);
      outlineSkinned.userData.isCartoonOutline = true;
      outlineSkinned.position.copy(skinnedMesh.position);
      outlineSkinned.quaternion.copy(skinnedMesh.quaternion);
      outlineSkinned.scale.copy(skinnedMesh.scale);
      outlineSkinned.frustumCulled = false;
      outlineSkinned.castShadow = false;
      outlineSkinned.receiveShadow = false;
      outlineSkinned.bind(skinnedMesh.skeleton, skinnedMesh.bindMatrix.clone());

      if (skinnedMesh.parent) {
        skinnedMesh.parent.add(outlineSkinned);
      }
    } catch (e) {
      console.warn('[motoboyModelLoader] Aviso ao vincular contorno cartoon SkinnedMesh:', e);
    }
  }

  return { toonMaterials, outlineMaterials, allDisposableMaterials };
}

/**
 * Instancia o Piloto em Pé com sua animação de Idle nativa e visual Cartoon Cel-Shaded
 * (suporta efeito de foco nítido à frente vs desfocado suave ao fundo na Garagem!)
 */
export async function createMotoboyInstance(
  id: MotoboyCharacterId,
  options?: { targetHeight?: number }
): Promise<MotoboyInstance> {
  const spec = getMotoboySpecById(id);
  const baseFbx = await loadMotoboyFbx(spec.fbxPath);

  const motoboyGroup = SkeletonUtils.clone(baseFbx) as THREE.Group;
  motoboyGroup.name = `Motoboy_${id}`;

  const { toonMaterials, outlineMaterials, allDisposableMaterials } =
    applyCartoonMaterialsAndOutline(motoboyGroup, true, true, undefined, id);

  await yieldMainThreadFrame();

  const idleClip: THREE.AnimationClip | null =
    baseFbx.animations && baseFbx.animations.length > 0
      ? baseFbx.animations[0]
      : await loadRetargetedMixamoIdleClip(motoboyGroup, id);

  let mixer: THREE.AnimationMixer | null = null;
  if (idleClip) {
    mixer = new THREE.AnimationMixer(motoboyGroup);
    const action = mixer.clipAction(idleClip);
    action.play();
    mixer.update(0.05);
  }

  motoboyGroup.updateMatrixWorld(true);

  const targetHeight = options?.targetHeight ?? 1.68;
  const initialBox = new THREE.Box3().setFromObject(motoboyGroup);
  const currentHeight = initialBox.max.y - initialBox.min.y;
  if (currentHeight > 0.05 && Number.isFinite(currentHeight)) {
    motoboyGroup.scale.multiplyScalar(targetHeight / currentHeight);
  }

  motoboyGroup.updateMatrixWorld(true);
  const alignedBox = new THREE.Box3().setFromObject(motoboyGroup);
  if (Number.isFinite(alignedBox.min.y)) {
    motoboyGroup.position.y -= alignedBox.min.y;
  }
  motoboyGroup.updateMatrixWorld(true);
  const hipsNode =
    motoboyGroup.getObjectByName('mixamorigHips') ||
    motoboyGroup.getObjectByName('Hips');
  if (hipsNode) {
    const hipsWorldPos = new THREE.Vector3();
    hipsNode.getWorldPosition(hipsWorldPos);
    motoboyGroup.position.x -= hipsWorldPos.x;
    motoboyGroup.position.z -= hipsWorldPos.z;
    motoboyGroup.updateMatrixWorld(true);
  }

  const root = new THREE.Group();
  root.name = `MotoboyRoot_${id}`;
  root.add(motoboyGroup);

  const alienUfo =
    id === 'motoboy_5'
      ? buildAlienCompanionUFO(getMotoboyCartoonGradientMap(), allDisposableMaterials)
      : null;
  if (alienUfo) {
    alienUfo.group.position.set(-0.42, 1.56, 0.06);
    root.add(alienUfo.group);
  }

  const tailRig = getTripoTailRig(motoboyGroup);
  const cutscenePoseCtrl = createMotoboyCutscenePoseController(
    root,
    motoboyGroup,
    motoboyGroup,
    mixer,
    tailRig
  );
  let focusBlend = 1.0;
  let ufoClock = 0;
  let tailClock = 0;

  const setFocusState = (isSelected: boolean, dt: number) => {
    const target = isSelected ? 1.0 : 0.0;
    focusBlend = THREE.MathUtils.lerp(focusBlend, target, Math.min(1, 10 * dt));

    const bodyOpacity = THREE.MathUtils.lerp(0.38, 1.0, focusBlend);
    const outlineOpacity = THREE.MathUtils.lerp(0.14, 1.0, focusBlend);

    const isTranslucent = bodyOpacity < 0.995;
    for (let i = 0; i < toonMaterials.length; i++) {
      const m = toonMaterials[i];
      m.color.copy(_defocusedColor).lerp(_focusedColor, focusBlend);
      m.opacity = bodyOpacity;
      m.depthWrite = focusBlend > 0.85;
      if (m.transparent !== isTranslucent) {
        m.transparent = isTranslucent;
        m.needsUpdate = true;
      }
    }
    for (let i = 0; i < outlineMaterials.length; i++) {
      const om = outlineMaterials[i];
      om.opacity = outlineOpacity;
      if (om.transparent !== isTranslucent) {
        om.transparent = isTranslucent;
        om.needsUpdate = true;
      }
    }
  };

  const update = (dt: number) => {
    if (!cutscenePoseCtrl.isManualActive()) {
      if (mixer) {
        mixer.update(dt);
      }
      if (tailRig.length > 0) {
        tailClock = (tailClock + Math.min(0.05, Math.max(0, dt)) * 2.65) % 628.318;
        // Balanço fluido orgânico em onda viajante por TripoTail0..3 (em pé no idle)
        const swayAmpsY = [0.16, 0.24, 0.28, 0.22];
        const bobAmpsZ = [0.05, 0.08, 0.1, 0.09];
        for (let k = 0; k < tailRig.length; k++) {
          const phase = tailClock - k * 0.68;
          const yawSway =
            Math.sin(phase) * (swayAmpsY[k] ?? 0.2) +
            Math.sin(phase * 0.52 + 1.1) * 0.05;
          const pitchBob = Math.cos(phase * 1.15 - 0.35) * (bobAmpsZ[k] ?? 0.08);
          _tailEulerTemp.set(0, yawSway, pitchBob);
          _tailQuatTemp.setFromEuler(_tailEulerTemp);
          tailRig[k].bone.quaternion.copy(tailRig[k].restQuat).multiply(_tailQuatTemp);
        }
      }
    }
    if (alienUfo) {
      ufoClock = (ufoClock + dt) % 628.318;
      alienUfo.update(ufoClock, dt, 0);
    }
  };

  const dispose = () => {
    if (mixer) mixer.stopAllAction();
    if (alienUfo) {
      alienUfo.group.traverse((obj) => {
        const mesh = obj as THREE.Mesh;
        if (mesh.geometry && typeof mesh.geometry.dispose === 'function') {
          mesh.geometry.dispose();
        }
      });
    }
    for (const m of allDisposableMaterials) {
      m.dispose();
    }
    root.clear();
  };

  return {
    id,
    root,
    mixer,
    setFocusState,
    setCutsceneCinematicPose: cutscenePoseCtrl.setPose,
    update,
    dispose,
  };
}

/**
 * Cria o Piloto Motoboy Cartoon (1 único modelo FBX limpo, sem malhas duplicadas!)
 * perfeitamente sentado no banco da moto, abraçando o tanque com os joelhos, pés nas pedaleiras,
 * costas livres à frente do Caixote de Anúncio e as 2 mãos travadas nas 2 manoplas do guidão!
 */
export async function createSeatedMotoboyRider(
  id: MotoboyCharacterId,
  ergonomics: MotoErgonomics = DEFAULT_MOTO_ERGONOMICS
): Promise<SeatedMotoboyRiderInstance> {
  const baseSeatY = THREE.MathUtils.clamp(ergonomics.seatPos.y + 0.056, 0.78, 0.94);
  const baseSeatZ = THREE.MathUtils.clamp(ergonomics.seatPos.z, 0.02, 0.13);
  const tankHalfW = THREE.MathUtils.clamp(ergonomics.tankHalfWidth, 0.16, 0.26);
  const kneeSpreadX = THREE.MathUtils.clamp(0.46 + (tankHalfW - 0.17) * 4.2, 0.44, 0.85);
  const spec = getMotoboySpecById(id);
  const baseFbx = await loadMotoboyFbx(spec.fbxPath);
  const riderClone = SkeletonUtils.clone(baseFbx) as THREE.Group;
  riderClone.name = `SeatedMotoboyMesh_${id}`;

  // Captura bind-pose simétrica (T-pose) apenas dos ossos dos braços para impedir qualquer torção residual do idle no braço direito!
  const ARM_BIND_BONE_NAMES = [
    'mixamorigLeftShoulder',
    'mixamorigLeftArm',
    'mixamorigLeftForeArm',
    'mixamorigLeftHand',
    'mixamorigRightShoulder',
    'mixamorigRightArm',
    'mixamorigRightForeArm',
    'mixamorigRightHand',
  ] as const;
  const bindArmQuats = new Map<string, THREE.Quaternion>();
  {
    let firstSkinned: THREE.SkinnedMesh | null = null;
    riderClone.traverse((node) => {
      if (!firstSkinned && (node as THREE.SkinnedMesh).isSkinnedMesh && (node as THREE.SkinnedMesh).skeleton) {
        firstSkinned = node as THREE.SkinnedMesh;
      }
    });
    if (firstSkinned) {
      const savedBoneQuats = new Map<string, THREE.Quaternion>();
      riderClone.traverse((node) => {
        if ((node as THREE.Bone).isBone && node.name) {
          savedBoneQuats.set(node.name, node.quaternion.clone());
        }
      });
      (firstSkinned as THREE.SkinnedMesh).skeleton.pose();
      for (const bName of ARM_BIND_BONE_NAMES) {
        const b = riderClone.getObjectByName(bName);
        if (b) bindArmQuats.set(bName, b.quaternion.clone());
      }
      riderClone.traverse((node) => {
        if ((node as THREE.Bone).isBone && node.name) {
          const prev = savedBoneQuats.get(node.name);
          if (prev) node.quaternion.copy(prev);
        }
      });
      riderClone.updateMatrixWorld(true);
    }
  }

  // Modelos FBX sem clip nativo (novo Alien, Tigre da Cauda e nova Pilota) chegam com Hips virados para +X em T/A-pose:
  // aplica retargeting hierárquico em espaço mundial a partir do idle Mixamo para orientá-los em +Z sem distorcer ombros/peitoral!
  if (!baseFbx.animations || baseFbx.animations.length === 0) {
    const sharedIdleClip = await loadRetargetedMixamoIdleClip(riderClone, id);
    if (sharedIdleClip) {
      const tempMixer = new THREE.AnimationMixer(riderClone);
      const tempAction = tempMixer.clipAction(sharedIdleClip);
      tempAction.play();
      tempMixer.update(0.05);
      const poseQuats = new Map<string, THREE.Quaternion>();
      riderClone.traverse((node) => {
        if ((node as THREE.Bone).isBone && node.name) {
          poseQuats.set(node.name, node.quaternion.clone());
        }
      });
      tempMixer.uncacheClip(sharedIdleClip);
      tempMixer.uncacheRoot(riderClone);
      riderClone.traverse((node) => {
        if ((node as THREE.Bone).isBone && node.name) {
          const q = poseQuats.get(node.name);
          if (q) node.quaternion.copy(q);
        }
      });
      riderClone.updateMatrixWorld(true);
    }
  }

  const fxUniforms: RiderShaderFxUniforms = {
    uDamageFlash: { value: 0 },
    uThermalVision: { value: 0 },
    uThermalTime: { value: 0 },
    uCashFlashIntensity: { value: 0 },
    uCashFlashColor: { value: new THREE.Color(0x34d399) },
    uBurnIntensity: { value: 0 },
  };

  const { allDisposableMaterials } = applyCartoonMaterialsAndOutline(
    riderClone,
    true,
    false,
    fxUniforms,
    id
  );

  riderClone.updateMatrixWorld(true);
  const rawBox = new THREE.Box3().setFromObject(riderClone);
  const rawH = Math.max(0.2, rawBox.max.y - rawBox.min.y);
  // Escala humana ideal de pilotagem (~1.78m equivalente) para alcance natural dos braços no guidão
  const riderScale = 1.78 / rawH;

  // O modelo FBX olha para +Z; girando PI em Y, ele olha para -Z (frente da pista!)
  const riderPivot = new THREE.Group();
  riderPivot.rotation.y = Math.PI;
  riderPivot.scale.setScalar(riderScale);
  riderPivot.add(riderClone);

  const seatLeanPivot = new THREE.Group();
  seatLeanPivot.name = 'RiderSeatLeanPivot';
  seatLeanPivot.position.set(0, baseSeatY, baseSeatZ);
  seatLeanPivot.add(riderPivot);

  const root = new THREE.Group();
  root.name = `SeatedMotoboyRider_${id}`;
  root.add(seatLeanPivot);
  root.updateMatrixWorld(true);

  // 1. Postura anatômica sentada na moto em coordenadas de Mundo (determinística para todos os personagens Mixamo)
  // Tronco levemente inclinado à frente em posição natural de pilotagem + pescoço/cabeça erguidos para o horizonte (-Z)
  rotateBoneAroundWorldAxis(riderClone, 'mixamorigSpine', 1, 0, 0, -0.17);
  rotateBoneAroundWorldAxis(riderClone, 'mixamorigSpine1', 1, 0, 0, -0.15);
  rotateBoneAroundWorldAxis(riderClone, 'mixamorigSpine2', 1, 0, 0, -0.09);
  rotateBoneAroundWorldAxis(riderClone, 'mixamorigNeck', 1, 0, 0, 0.21);
  rotateBoneAroundWorldAxis(riderClone, 'mixamorigHead', 1, 0, 0, 0.18);

  // Pré-flexão anatômica das coxas abraçando o tanque (ajustada depois via IK de 2 ossos para as pedaleiras reais)
  rotateBoneAroundWorldAxis(riderClone, 'mixamorigLeftUpLeg', 1, 0, 0, 1.18);
  rotateBoneAroundWorldAxis(riderClone, 'mixamorigLeftUpLeg', 0, 0, 1, -0.22);
  rotateBoneAroundWorldAxis(riderClone, 'mixamorigLeftUpLeg', 0, 1, 0, -0.12);
  rotateBoneAroundWorldAxis(riderClone, 'mixamorigLeftLeg', 1, 0, 0, -1.52);
  rotateBoneAroundWorldAxis(riderClone, 'mixamorigLeftFoot', 1, 0, 0, 0.34);

  rotateBoneAroundWorldAxis(riderClone, 'mixamorigRightUpLeg', 1, 0, 0, 1.18);
  rotateBoneAroundWorldAxis(riderClone, 'mixamorigRightUpLeg', 0, 0, 1, 0.22);
  rotateBoneAroundWorldAxis(riderClone, 'mixamorigRightUpLeg', 0, 1, 0, 0.12);
  rotateBoneAroundWorldAxis(riderClone, 'mixamorigRightLeg', 1, 0, 0, -1.52);
  rotateBoneAroundWorldAxis(riderClone, 'mixamorigRightFoot', 1, 0, 0, 0.34);

  // Dedos das 2 mãos fechados envolvendo firmemente as manoplas do guidão
  const fingerNames = ['Index', 'Middle', 'Ring', 'Pinky'];
  for (const side of ['Left', 'Right'] as const) {
    for (const fn of fingerNames) {
      for (const seg of ['1', '2', '3']) {
        const fBone = riderClone.getObjectByName(`mixamorig${side}Hand${fn}${seg}`);
        if (fBone) {
          fBone.rotateZ(side === 'Left' ? -0.62 : 0.62);
        }
      }
    }
  }

  // 2. Crava o quadril (mixamorigHips) exatamente na base ergonômica do banco da moto selecionada,
  // evitando flutuar sobre o banco ou colidir com o caixote traseiro.
  root.updateMatrixWorld(true);
  const hipsNode = riderClone.getObjectByName('mixamorigHips');
  if (hipsNode) {
    const hipsWorld = new THREE.Vector3();
    hipsNode.getWorldPosition(hipsWorld);
    riderPivot.position.set(
      -hipsWorld.x,
      baseSeatY - hipsWorld.y,
      baseSeatZ - hipsWorld.z
    );
  }

  // 2B. Cauda articulada (motoboy_7) contornando o banco pela lateral esquerda (-X) e caindo fluida ao lado da moto!
  if (riderClone.getObjectByName(TRIPO_TAIL_BONE_NAMES[0])) {
    root.updateMatrixWorld(true);
    rotateBoneAroundWorldAxis(riderClone, 'TripoTail0', 0, 1, 0, -0.78);
    rotateBoneAroundWorldAxis(riderClone, 'TripoTail0', 0, 0, 1, 0.14);
    rotateBoneAroundWorldAxis(riderClone, 'TripoTail1', 0, 1, 0, 0.22);
    rotateBoneAroundWorldAxis(riderClone, 'TripoTail1', 0, 0, 1, 0.26);
    rotateBoneAroundWorldAxis(riderClone, 'TripoTail2', 0, 1, 0, 0.08);
    rotateBoneAroundWorldAxis(riderClone, 'TripoTail2', 0, 0, 1, 0.14);
    rotateBoneAroundWorldAxis(riderClone, 'TripoTail3', 0, 1, 0, -0.16);
    rotateBoneAroundWorldAxis(riderClone, 'TripoTail3', 0, 0, 1, 0.06);
    root.updateMatrixWorld(true);
  }
  const seatedTailRig = getTripoTailRig(riderClone);

  // Referências dos ossos dos 2 braços para travar ambos os punhos nas manoplas via IK Analítico sem torção!
  const shoulderL = riderClone.getObjectByName('mixamorigLeftArm') || null;
  const elbowL = riderClone.getObjectByName('mixamorigLeftForeArm') || null;
  const wristL = riderClone.getObjectByName('mixamorigLeftHand') || null;
  const fingerL = riderClone.getObjectByName('mixamorigLeftHandMiddle1') || null;
  const indexL = riderClone.getObjectByName('mixamorigLeftHandIndex1') || null;
  const pinkyL = riderClone.getObjectByName('mixamorigLeftHandPinky1') || null;

  const shoulderR = riderClone.getObjectByName('mixamorigRightArm') || null;
  const elbowR = riderClone.getObjectByName('mixamorigRightForeArm') || null;
  const wristR = riderClone.getObjectByName('mixamorigRightHand') || null;
  const fingerR = riderClone.getObjectByName('mixamorigRightHandMiddle1') || null;
  const indexR = riderClone.getObjectByName('mixamorigRightHandIndex1') || null;
  const pinkyR = riderClone.getObjectByName('mixamorigRightHandPinky1') || null;

  // Restaura ambos os braços para a T-pose neutra antes da postura inicial, garantindo zero torção assimétrica no braço direito!
  for (const [bName, qBind] of bindArmQuats) {
    const b = riderClone.getObjectByName(bName);
    if (b) b.quaternion.copy(qBind);
  }
  root.updateMatrixWorld(true);
  rotateBoneAroundWorldAxis(riderClone, 'mixamorigLeftArm', 0, 1, 0, -1.05);
  rotateBoneAroundWorldAxis(riderClone, 'mixamorigLeftArm', 1, 0, 0, -0.42);
  rotateBoneAroundWorldAxis(riderClone, 'mixamorigRightArm', 0, 1, 0, 1.05);
  rotateBoneAroundWorldAxis(riderClone, 'mixamorigRightArm', 1, 0, 0, -0.42);
  root.updateMatrixWorld(true);
  root.getWorldQuaternion(_ikRootWorldQuat);
  _ikToTarget.set(-0.32, baseSeatY + 0.30, baseSeatZ - 0.54);
  solveTwoBoneArmIK(shoulderL, elbowL, wristL, fingerL, indexL, pinkyL, _ikToTarget, _ikRootWorldQuat, true, 0);
  _ikToTarget.set(0.32, baseSeatY + 0.30, baseSeatZ - 0.54);
  solveTwoBoneArmIK(shoulderR, elbowR, wristR, fingerR, indexR, pinkyR, _ikToTarget, _ikRootWorldQuat, false, 0);

  const shoulderLSeatQuat = shoulderL ? shoulderL.quaternion.clone() : null;
  const elbowLSeatQuat = elbowL ? elbowL.quaternion.clone() : null;
  const wristLSeatQuat = wristL ? wristL.quaternion.clone() : null;
  const shoulderRSeatQuat = shoulderR ? shoulderR.quaternion.clone() : null;
  const elbowRSeatQuat = elbowR ? elbowR.quaternion.clone() : null;
  const wristRSeatQuat = wristR ? wristR.quaternion.clone() : null;

  const spineBone = riderClone.getObjectByName('mixamorigSpine') || null;
  const spine1Bone = riderClone.getObjectByName('mixamorigSpine1') || null;
  const spine2Bone = riderClone.getObjectByName('mixamorigSpine2') || null;
  const neckBone = riderClone.getObjectByName('mixamorigNeck') || null;
  const headBone = riderClone.getObjectByName('mixamorigHead') || null;
  const spineRestQuat = spineBone ? spineBone.quaternion.clone() : null;
  const spine1RestQuat = spine1Bone ? spine1Bone.quaternion.clone() : null;
  const spine2RestQuat = spine2Bone ? spine2Bone.quaternion.clone() : null;
  const neckRestQuat = neckBone ? neckBone.quaternion.clone() : null;
  const headRestQuat = headBone ? headBone.quaternion.clone() : null;

  const leftUpLeg = riderClone.getObjectByName('mixamorigLeftUpLeg') || null;
  const rightUpLeg = riderClone.getObjectByName('mixamorigRightUpLeg') || null;
  const leftLeg = riderClone.getObjectByName('mixamorigLeftLeg') || null;
  const rightLeg = riderClone.getObjectByName('mixamorigRightLeg') || null;
  const leftFoot = riderClone.getObjectByName('mixamorigLeftFoot') || null;
  const rightFoot = riderClone.getObjectByName('mixamorigRightFoot') || null;
  const leftToeBase = riderClone.getObjectByName('mixamorigLeftToeBase') || null;
  const rightToeBase = riderClone.getObjectByName('mixamorigRightToeBase') || null;

  // Pós-ajuste inicial das 2 pernas via IK direto sobre as pedaleiras da moto (garante encaixe imediato no 1º frame)
  root.updateMatrixWorld(true);
  root.getWorldQuaternion(_ikRootWorldQuat);
  _ikLeftAnkleWorld.set(
    -ergonomics.footPegPos.x,
    ergonomics.footPegPos.y + 0.056,
    ergonomics.footPegPos.z - 0.015
  );
  _ikRightAnkleWorld.set(
    ergonomics.footPegPos.x,
    ergonomics.footPegPos.y + 0.056,
    ergonomics.footPegPos.z - 0.015
  );
  solveTwoBoneLimbIK(leftUpLeg, leftLeg, leftFoot, leftToeBase, _ikLeftAnkleWorld, _ikRootWorldQuat, {
    poleX: -kneeSpreadX,
    poleY: 0.34,
    poleZ: -1.0,
    endDirX: -0.14,
    endDirY: -0.05,
    endDirZ: -0.98,
    maxReachScale: 0.96,
  });
  solveTwoBoneLimbIK(rightUpLeg, rightLeg, rightFoot, rightToeBase, _ikRightAnkleWorld, _ikRootWorldQuat, {
    poleX: kneeSpreadX,
    poleY: 0.34,
    poleZ: -1.0,
    endDirX: 0.14,
    endDirY: -0.05,
    endDirZ: -0.98,
    maxReachScale: 0.96,
  });

  const leftUpLegSeatQuat = leftUpLeg ? leftUpLeg.quaternion.clone() : null;
  const rightUpLegSeatQuat = rightUpLeg ? rightUpLeg.quaternion.clone() : null;
  const leftLegSeatQuat = leftLeg ? leftLeg.quaternion.clone() : null;
  const rightLegSeatQuat = rightLeg ? rightLeg.quaternion.clone() : null;
  const leftFootSeatQuat = leftFoot ? leftFoot.quaternion.clone() : null;
  const rightFootSeatQuat = rightFoot ? rightFoot.quaternion.clone() : null;

  const setDamageFlash = (intensity: number) => {
    fxUniforms.uDamageFlash.value = THREE.MathUtils.clamp(intensity, 0, 1);
  };

  const setThermalVision = (intensity: number) => {
    const v = THREE.MathUtils.clamp(intensity, 0, 1);
    fxUniforms.uThermalVision.value = v;
  };

  // Efeito Dinâmico de Queimadura (quando o Motoboy é atingido pela Baforada de Fogo do Caramelo Diabo)
  const riderBurnRig = new THREE.Group();
  riderBurnRig.name = 'RiderDynamicBurnVFX';
  riderBurnRig.visible = false;
  seatLeanPivot.add(riderBurnRig);

  const burnFlameUniforms = {
    uTime: { value: 0 },
    uIntensity: { value: 0 },
  };
  const burnFlameMat = new THREE.ShaderMaterial({
    uniforms: burnFlameUniforms,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexShader: `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 p = position;
        float h = clamp(uv.y, 0.0, 1.0);
        p.x += sin(uTime * 24.0 + h * 7.2 + p.z * 8.0) * 0.042 * h;
        p.z += cos(uTime * 19.0 + h * 6.4) * 0.036 * h + 0.14 * h * h;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      uniform float uIntensity;
      varying vec2 vUv;
      void main() {
        float y = clamp(vUv.y, 0.0, 1.0);
        float xc = abs(vUv.x - 0.5) * 2.0;
        float sway = sin(y * 12.0 - uTime * 26.0) * 0.26 * y;
        float shape = (1.0 - pow(y, 0.72)) * 0.96 + 0.12 * (1.0 - y);
        float d = abs(xc + sway) / max(0.11, shape);
        if (d > 1.0) discard;
        float core = smoothstep(0.62, 0.08, d) * (1.0 - smoothstep(0.22, 0.90, y));
        float mid = smoothstep(0.98, 0.30, d) * (1.0 - smoothstep(0.42, 1.0, y));
        vec3 col = mix(vec3(0.94, 0.12, 0.02), vec3(1.0, 0.54, 0.06), mid);
        col = mix(col, vec3(1.0, 0.96, 0.48), core);
        float alpha = smoothstep(1.0, 0.40, d) * (1.0 - smoothstep(0.66, 1.0, y)) * uIntensity * 0.95;
        gl_FragColor = vec4(col, alpha);
      }
    `,
  });
  const burnSparkMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0.95,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  allDisposableMaterials.push(burnFlameMat, burnSparkMat);

  const burnFlameGeo = new THREE.PlaneGeometry(0.32, 0.58, 2, 5);
  burnFlameGeo.translate(0, 0.24, 0);
  const burnSparkGeo = new THREE.OctahedronGeometry(0.032, 0);
  const burnFlameClusters: THREE.Group[] = [];
  const burnSparks: Array<{ mesh: THREE.Mesh; seed: number; offX: number; offY: number }> = [];
  {
    // 5 pontos principais no corpo/costas/ombros/capacete do piloto
    const flameAnchors: Array<{ x: number; y: number; z: number; scale: number }> = [
      { x: 0.0, y: 0.24, z: 0.14, scale: 1.05 }, // Costas/jaqueta
      { x: -0.18, y: 0.34, z: 0.04, scale: 0.85 }, // Ombro esquerdo
      { x: 0.18, y: 0.34, z: 0.04, scale: 0.85 }, // Ombro direito
      { x: 0.0, y: 0.06, z: 0.18, scale: 0.90 }, // Cintura/mochila/banco
      { x: 0.0, y: 0.62, z: -0.02, scale: 0.72 }, // Capacete / cabeça
    ];
    for (const anc of flameAnchors) {
      const fg = new THREE.Group();
      fg.position.set(anc.x, anc.y, anc.z);
      fg.scale.setScalar(anc.scale);
      for (let k = 0; k < 3; k++) {
        const p = new THREE.Mesh(burnFlameGeo, burnFlameMat);
        p.rotation.y = (k / 3) * Math.PI;
        fg.add(p);
      }
      riderBurnRig.add(fg);
      burnFlameClusters.push(fg);
    }
    for (let s = 0; s < 14; s++) {
      const sp = new THREE.Mesh(burnSparkGeo, burnSparkMat);
      riderBurnRig.add(sp);
      burnSparks.push({
        mesh: sp,
        seed: s * 0.23,
        offX: ((s % 5) - 2) * 0.11,
        offY: 0.10 + (s % 4) * 0.14,
      });
    }
    riderBurnRig.userData.disposableGeometries = [burnFlameGeo, burnSparkGeo];
  }
  const setBurning = (intensity: number) => {
    const b = THREE.MathUtils.clamp(intensity, 0, 1);
    fxUniforms.uBurnIntensity.value = b;
    burnFlameUniforms.uIntensity.value = b;
    riderBurnRig.visible = b > 0.02;
  };

  let smoothLean = 0;
  let leanVel = 0;
  let smoothThrottle = 0;
  let smoothPitch = 0;
  let rideBreathClock = 0;
  let squashTimer = 0;
  let squashStrength = 1.0;
  let pizzaAimingActive = false;
  let pizzaAimBlend = 0;
  let pizzaThrowTimer = 0;
  let pizzaThrowSide: -1 | 1 = 1;
  let knockoutFallFactor = 0;
  const _throwHandTargetWorld = new THREE.Vector3();
  const _pizzaLocalPos = new THREE.Vector3();
  const _knockoutLeftHandWorld = new THREE.Vector3();
  const _knockoutRightHandWorld = new THREE.Vector3();

  // Caixa de Pizza Cartoon Fechada na palma da mão do Motoboy com arte brasileira personalizada na tampa!
  const heldPizzaProp = new THREE.Group();
  heldPizzaProp.visible = false;
  {
    const outlineMat = new THREE.MeshBasicMaterial({ color: 0x1a0b04, side: THREE.BackSide });
    const boxBaseMat = new THREE.MeshStandardMaterial({ color: 0xc88a4b, roughness: 0.6 });
    const boxLidMat = new THREE.MeshStandardMaterial({ color: 0xd9a05b, roughness: 0.52 });
    const lidArtworkMat = new THREE.MeshBasicMaterial({
      map: getBrazilianPizzaBoxLidTexture(),
    });
    allDisposableMaterials.push(outlineMat, boxBaseMat, boxLidMat, lidArtworkMat);
    const heldPizzaGeos: THREE.BufferGeometry[] = [];

    // Base da caixa fechada de entrega (centro inferior em y=0 para apoiar direto na palma da mão)
    const baseGeo = new THREE.BoxGeometry(0.40, 0.044, 0.40);
    const baseMesh = new THREE.Mesh(baseGeo, boxBaseMat);
    baseMesh.position.y = 0.022;
    const baseOutGeo = new THREE.BoxGeometry(0.428, 0.068, 0.428);
    const baseOut = new THREE.Mesh(baseOutGeo, outlineMat);
    baseOut.position.y = 0.026;
    heldPizzaProp.add(baseMesh, baseOut);

    // Tampa superior encaixada fechando a caixa
    const lidGeo = new THREE.BoxGeometry(0.416, 0.018, 0.416);
    const lidMesh = new THREE.Mesh(lidGeo, boxLidMat);
    lidMesh.position.y = 0.048;
    heldPizzaProp.add(lidMesh);

    // Estampa completa da tampa CARAMELO PIZZA BRASILEIRA
    const lidArtGeo = new THREE.PlaneGeometry(0.392, 0.392);
    const lidArtMesh = new THREE.Mesh(lidArtGeo, lidArtworkMat);
    lidArtMesh.rotation.x = -Math.PI * 0.5;
    lidArtMesh.position.y = 0.0585;
    heldPizzaProp.add(lidArtMesh);

    heldPizzaGeos.push(baseGeo, baseOutGeo, lidGeo, lidArtGeo);
    heldPizzaProp.userData.disposableGeometries = heldPizzaGeos;
  }
  root.add(heldPizzaProp);

  // Efeito cômico HQ de mão arremessando pizza (burst estrelado + anel de impacto + riscos de velocidade!)
  const comicHandThrowRig = new THREE.Group();
  comicHandThrowRig.visible = false;
  const comicThrowGeos: THREE.BufferGeometry[] = [];
  const comicBurstStarMat = new THREE.MeshBasicMaterial({
    color: 0xfef08a,
    transparent: true,
    opacity: 0.95,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const comicBurstRingMat = new THREE.MeshBasicMaterial({
    color: 0xf97316,
    transparent: true,
    opacity: 0.88,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const comicSpeedLineMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0.92,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  allDisposableMaterials.push(comicBurstStarMat, comicBurstRingMat, comicSpeedLineMat);
  {
    const starShape = new THREE.Shape();
    const spikes = 10;
    for (let s = 0; s < spikes * 2; s++) {
      const ang = (s / (spikes * 2)) * Math.PI * 2;
      const rad = s % 2 === 0 ? 0.34 : 0.14;
      const sx = Math.cos(ang) * rad;
      const sy = Math.sin(ang) * rad;
      if (s === 0) starShape.moveTo(sx, sy);
      else starShape.lineTo(sx, sy);
    }
    starShape.closePath();
    const starGeo = new THREE.ShapeGeometry(starShape);
    const starMesh = new THREE.Mesh(starGeo, comicBurstStarMat);
    starMesh.name = 'ComicThrowStar';
    comicHandThrowRig.add(starMesh);

    const ringGeo = new THREE.RingGeometry(0.24, 0.36, 20);
    const ringMesh = new THREE.Mesh(ringGeo, comicBurstRingMat);
    ringMesh.name = 'ComicThrowRing';
    ringMesh.position.z = -0.02;
    comicHandThrowRig.add(ringMesh);

    const streakGeo = new THREE.PlaneGeometry(0.28, 0.045);
    for (let ln = 0; ln < 4; ln++) {
      const streak = new THREE.Mesh(streakGeo, comicSpeedLineMat);
      const a = (ln / 4) * Math.PI * 2 + 0.38;
      streak.position.set(Math.cos(a) * 0.28, Math.sin(a) * 0.24, 0.02);
      streak.rotation.z = a;
      comicHandThrowRig.add(streak);
    }
    comicThrowGeos.push(starGeo, ringGeo, streakGeo);
    comicHandThrowRig.userData.disposableGeometries = comicThrowGeos;
  }
  root.add(comicHandThrowRig);

  // Item 1: Pequeno Disco Voador (OVNI) Cartoon acompanhando o Motoboy Alienígena durante a gameplay!
  const alienUfo =
    id === 'motoboy_5'
      ? buildAlienCompanionUFO(getMotoboyCartoonGradientMap(), allDisposableMaterials)
      : null;
  if (alienUfo) {
    root.add(alienUfo.group);
  }

  const triggerBiteSquash = (strength = 1.0) => {
    squashStrength = THREE.MathUtils.clamp(strength, 0.35, 1.25);
    squashTimer = 0.78;
  };

  const triggerCashColorFlash = (hexColor: number, intensity = 0.92) => {
    fxUniforms.uCashFlashColor.value.setHex(hexColor);
    fxUniforms.uCashFlashIntensity.value = THREE.MathUtils.clamp(intensity, 0, 1);
  };

  const setPizzaAiming = (active: boolean, side?: -1 | 1) => {
    pizzaAimingActive = active;
    if (active && pizzaThrowTimer <= 0 && (side === -1 || side === 1)) {
      pizzaThrowSide = side;
    }
  };

  const triggerPizzaThrow = (side: -1 | 1) => {
    pizzaThrowSide = side;
    pizzaThrowTimer = 0.56;
    pizzaAimingActive = false;
  };

  const setKnockoutBackFall = (factor01: number) => {
    knockoutFallFactor = THREE.MathUtils.clamp(factor01, 0, 1);
    if (leftUpLeg && leftUpLegSeatQuat) {
      leftUpLeg.quaternion.copy(leftUpLegSeatQuat);
      if (knockoutFallFactor > 0.001) {
        leftUpLeg.rotateX(-1.12 * knockoutFallFactor);
        leftUpLeg.rotateZ(0.38 * knockoutFallFactor);
      }
    }
    if (rightUpLeg && rightUpLegSeatQuat) {
      rightUpLeg.quaternion.copy(rightUpLegSeatQuat);
      if (knockoutFallFactor > 0.001) {
        rightUpLeg.rotateX(-1.12 * knockoutFallFactor);
        rightUpLeg.rotateZ(-0.38 * knockoutFallFactor);
      }
    }
    if (leftLeg && leftLegSeatQuat) {
      leftLeg.quaternion.copy(leftLegSeatQuat);
      if (knockoutFallFactor > 0.001) {
        leftLeg.rotateX(1.38 * knockoutFallFactor);
      }
    }
    if (rightLeg && rightLegSeatQuat) {
      rightLeg.quaternion.copy(rightLegSeatQuat);
      if (knockoutFallFactor > 0.001) {
        rightLeg.rotateX(1.38 * knockoutFallFactor);
      }
    }
    if (leftFoot && leftFootSeatQuat && knockoutFallFactor <= 0.001) {
      leftFoot.quaternion.copy(leftFootSeatQuat);
    }
    if (rightFoot && rightFootSeatQuat && knockoutFallFactor <= 0.001) {
      rightFoot.quaternion.copy(rightFootSeatQuat);
    }
  };

  const update = (
    dt: number,
    steerLean: number,
    pitchAngle: number,
    leftGripWorld?: THREE.Vector3,
    rightGripWorld?: THREE.Vector3,
    motionState?: SeatedRiderMotionState
  ) => {
    const clampedDt = Math.min(0.05, Math.max(0, dt));
    rideBreathClock = (rideBreathClock + clampedDt * 3.4) % 628.318;
    if (fxUniforms.uThermalVision.value > 0.001 || fxUniforms.uBurnIntensity.value > 0.001) {
      fxUniforms.uThermalTime.value = (fxUniforms.uThermalTime.value + clampedDt) % 628.318;
    }
    if (riderBurnRig.visible) {
      burnFlameUniforms.uTime.value = fxUniforms.uThermalTime.value;
      const burnVal = fxUniforms.uBurnIntensity.value;
      const t = fxUniforms.uThermalTime.value;
      for (let c = 0; c < burnFlameClusters.length; c++) {
        const fg = burnFlameClusters[c];
        const flicker = 0.85 + Math.sin(t * 26.0 + c * 2.1) * 0.18;
        fg.rotation.x = 0.34 + Math.sin(t * 17.0 + c) * 0.08;
        fg.scale.y = (0.95 + burnVal * 0.35) * flicker;
      }
      for (let s = 0; s < burnSparks.length; s++) {
        const sp = burnSparks[s];
        const cyc = (t * 2.6 + sp.seed) % 1.0;
        sp.mesh.position.set(
          sp.offX + Math.sin(t * 14.0 + s) * 0.09,
          sp.offY + cyc * 0.62,
          0.08 + cyc * 0.72
        );
        sp.mesh.rotation.set(t * 9.0, t * 11.0, s);
        sp.mesh.scale.setScalar(Math.max(0.05, (1.0 - cyc) * (0.75 + burnVal * 0.65)));
      }
    }
    if (fxUniforms.uCashFlashIntensity.value > 0.001) {
      fxUniforms.uCashFlashIntensity.value = Math.max(
        0,
        fxUniforms.uCashFlashIntensity.value - clampedDt * 3.2
      );
    }
    if (squashTimer > 0) {
      squashTimer = Math.max(0, squashTimer - clampedDt);
    }
    if (pizzaThrowTimer > 0) {
      pizzaThrowTimer = Math.max(0, pizzaThrowTimer - clampedDt);
    }

    // Mola amortecida fluida nas curvas: acompanha livremente a inclinação da moto com naturalidade!
    const targetLean = THREE.MathUtils.clamp(steerLean, -1.35, 1.35);
    const springForce = (targetLean - smoothLean) * 165.0 - leanVel * 22.0;
    leanVel += springForce * clampedDt;
    smoothLean += leanVel * clampedDt;

    // Deformação cômica de achatamento ("pancake cartoon") ao receber mordida precisa no Modo Caramelo!
    let squashEnv = 0;
    let squashWobble = 0;
    if (squashTimer > 0) {
      const p = 1.0 - squashTimer / 0.78;
      const compression =
        p < 0.14 ? p / 0.14 : Math.pow(Math.max(0, 1.0 - (p - 0.14) / 0.86), 1.55);
      squashWobble = Math.sin(p * Math.PI * 6.5) * (1.0 - p) * squashStrength;
      squashEnv = compression * squashStrength;
    }

    const scaleSquashY = Math.max(0.46, 1.0 - squashEnv * 0.44 + squashWobble * 0.08);
    const scaleSquashXZ = 1.0 + squashEnv * 0.38 - squashWobble * 0.06;
    riderPivot.scale.set(
      riderScale * scaleSquashXZ,
      riderScale * scaleSquashY,
      riderScale * scaleSquashXZ
    );

    const absLean = Math.abs(smoothLean);
    const subtleBob = Math.sin(rideBreathClock) * 0.004;
    pizzaAimBlend = THREE.MathUtils.lerp(
      pizzaAimBlend,
      pizzaAimingActive && pizzaThrowTimer <= 0 ? 1.0 : 0.0,
      Math.min(1, clampedDt * 12.0)
    );
    const throwProgress = pizzaThrowTimer > 0 ? 1.0 - pizzaThrowTimer / 0.56 : 0;
    // Movimento natural em 3 fases: preparação (0..0.34), impulso/soltura (0.34..0.62) e retorno (0.62..1.0)
    const windupFactor =
      pizzaThrowTimer > 0
        ? throwProgress < 0.34
          ? Math.sin((throwProgress / 0.34) * (Math.PI * 0.5))
          : Math.max(0, 1.0 - (throwProgress - 0.34) / 0.18)
        : pizzaAimBlend;
    const impulseFactor =
      pizzaThrowTimer > 0 && throwProgress >= 0.28
        ? Math.sin(Math.min(1, (throwProgress - 0.28) / 0.56) * Math.PI)
        : 0;
    const throwArc = Math.max(windupFactor * 0.65, impulseFactor);
    // Item 4: Rotação natural do tronco (prepara girando o ombro para trás e lança girando o peito rumo à calçada!)
    const throwTorsoTwist =
      windupFactor * pizzaThrowSide * 0.24 - impulseFactor * pizzaThrowSide * 0.42;

    if (alienUfo) {
      alienUfo.update(rideBreathClock * 0.85, clampedDt, smoothLean);
    }

    if (knockoutFallFactor > 0.001) {
      // Item 7: Queda cômica de costas no chão com os 2 braços e 2 pernas abertos
      const kf = knockoutFallFactor;
      seatLeanPivot.position.x = THREE.MathUtils.lerp(smoothLean * 0.052, 0, kf);
      seatLeanPivot.position.y = THREE.MathUtils.lerp(baseSeatY, 0.16, kf);
      seatLeanPivot.position.z = THREE.MathUtils.lerp(baseSeatZ, 0.45, kf);
      seatLeanPivot.rotation.z = THREE.MathUtils.lerp(-smoothLean * 0.21, 0, kf);
      seatLeanPivot.rotation.y = THREE.MathUtils.lerp(-smoothLean * 0.085, 0, kf);
      seatLeanPivot.rotation.x = THREE.MathUtils.lerp(
        -Math.max(0, smoothPitch) * 0.2,
        Math.PI * 0.49,
        kf
      );
      if (spineBone && spineRestQuat) spineBone.quaternion.copy(spineRestQuat);
      if (spine1Bone && spine1RestQuat) spine1Bone.quaternion.copy(spine1RestQuat);
      if (spine2Bone && spine2RestQuat) spine2Bone.quaternion.copy(spine2RestQuat);
      if (neckBone && neckRestQuat) neckBone.quaternion.copy(neckRestQuat);
      if (headBone && headRestQuat) {
        headBone.quaternion.copy(headRestQuat);
        headBone.rotateX(-squashEnv * 0.24 - knockoutFallFactor * 0.35);
      }
    } else {
      const rawThrottle = THREE.MathUtils.clamp(motionState?.throttleDelta ?? 0, -1, 1);
      smoothThrottle = THREE.MathUtils.lerp(smoothThrottle, rawThrottle, 1 - Math.exp(-8.5 * clampedDt));
      smoothPitch = THREE.MathUtils.lerp(smoothPitch, pitchAngle, 1 - Math.exp(-14.0 * clampedDt));

      const aeroTuck = Math.max(0, smoothThrottle);
      const brakeBrace = Math.max(0, -smoothThrottle);
      const wheeliePos = Math.max(0, smoothPitch);

      seatLeanPivot.position.x =
        smoothLean * 0.052 + squashWobble * 0.028 + throwArc * pizzaThrowSide * 0.04;
      seatLeanPivot.position.y =
        baseSeatY - absLean * 0.014 - aeroTuck * 0.016 - squashEnv * 0.105 + subtleBob;
      seatLeanPivot.position.z =
        baseSeatZ + aeroTuck * 0.018 - brakeBrace * 0.016 + wheeliePos * 0.014;
      seatLeanPivot.rotation.z = -smoothLean * 0.20 + squashWobble * 0.11;
      seatLeanPivot.rotation.y = -smoothLean * 0.075 + throwTorsoTwist;
      seatLeanPivot.rotation.x =
        -wheeliePos * 0.19 - aeroTuck * 0.07 + brakeBrace * 0.09 + absLean * 0.045 - squashEnv * 0.24;

      root.updateMatrixWorld(true);
      root.getWorldQuaternion(_ikRootWorldQuat);

      // Tronco articulado respondendo com suavidade à aceleração (tuck), frenagem (ergue) e curvas
      const spinePitchDelta = -aeroTuck * 0.14 + brakeBrace * 0.16 - wheeliePos * 0.08 - absLean * 0.05;
      const spineYawDelta = -smoothLean * 0.09 + throwTorsoTwist * 0.35;
      const spineRollDelta = -smoothLean * 0.07;
      applySeatPoseBoneTwist(spineBone, spineRestQuat, _ikRootWorldQuat, spinePitchDelta * 0.45, spineYawDelta * 0.4, spineRollDelta * 0.4);
      applySeatPoseBoneTwist(spine1Bone, spine1RestQuat, _ikRootWorldQuat, spinePitchDelta * 0.35, spineYawDelta * 0.35, spineRollDelta * 0.35);
      applySeatPoseBoneTwist(spine2Bone, spine2RestQuat, _ikRootWorldQuat, spinePitchDelta * 0.25, spineYawDelta * 0.25, spineRollDelta * 0.25);

      // Pescoço e cabeça acompanham a curva olhando para o trajeto e compensando inclinação lateral
      const headLookYaw = -smoothLean * 0.17 + squashWobble * 0.20 - throwTorsoTwist * 0.72;
      const headLookPitch = aeroTuck * 0.09 - brakeBrace * 0.06 + wheeliePos * 0.15 - squashEnv * 0.22;
      const headHorizonRoll = smoothLean * 0.085;
      applySeatPoseBoneTwist(neckBone, neckRestQuat, _ikRootWorldQuat, headLookPitch * 0.35, headLookYaw * 0.38, headHorizonRoll * 0.35);
      applySeatPoseBoneTwist(headBone, headRestQuat, _ikRootWorldQuat, headLookPitch * 0.65, headLookYaw * 0.62, headHorizonRoll * 0.65);

      // Pés cravados dinamicamente nas pedaleiras reais da moto com joelhos abraçando fora do tanque
      if (leftUpLegSeatQuat) leftUpLeg?.quaternion.copy(leftUpLegSeatQuat);
      if (rightUpLegSeatQuat) rightUpLeg?.quaternion.copy(rightUpLegSeatQuat);
      if (leftLegSeatQuat) leftLeg?.quaternion.copy(leftLegSeatQuat);
      if (rightLegSeatQuat) rightLeg?.quaternion.copy(rightLegSeatQuat);
      if (leftFootSeatQuat) leftFoot?.quaternion.copy(leftFootSeatQuat);
      if (rightFootSeatQuat) rightFoot?.quaternion.copy(rightFootSeatQuat);

      _ikBikeUpWorld.set(0, 1, 0).applyQuaternion(_ikRootWorldQuat).normalize();
      _ikBikeFwdWorld.set(0, 0, -1).applyQuaternion(_ikRootWorldQuat).normalize();

      if (motionState?.leftFootPegWorld) {
        _ikLeftAnkleWorld
          .copy(motionState.leftFootPegWorld)
          .addScaledVector(_ikBikeUpWorld, 0.056)
          .addScaledVector(_ikBikeFwdWorld, 0.014);
      } else {
        _ikLeftAnkleWorld
          .set(-ergonomics.footPegPos.x, ergonomics.footPegPos.y + 0.056, ergonomics.footPegPos.z - 0.014)
          .applyMatrix4(root.matrixWorld);
      }
      if (motionState?.rightFootPegWorld) {
        _ikRightAnkleWorld
          .copy(motionState.rightFootPegWorld)
          .addScaledVector(_ikBikeUpWorld, 0.056)
          .addScaledVector(_ikBikeFwdWorld, 0.014);
      } else {
        _ikRightAnkleWorld
          .set(ergonomics.footPegPos.x, ergonomics.footPegPos.y + 0.056, ergonomics.footPegPos.z - 0.014)
          .applyMatrix4(root.matrixWorld);
      }

      const legKneeOut = kneeSpreadX + absLean * 0.08;
      solveTwoBoneLimbIK(leftUpLeg, leftLeg, leftFoot, leftToeBase, _ikLeftAnkleWorld, _ikRootWorldQuat, {
        poleX: -legKneeOut,
        poleY: 0.34,
        poleZ: -1.0,
        endDirX: -0.14,
        endDirY: -0.05,
        endDirZ: -0.98,
        maxReachScale: 0.96,
      });
      solveTwoBoneLimbIK(rightUpLeg, rightLeg, rightFoot, rightToeBase, _ikRightAnkleWorld, _ikRootWorldQuat, {
        poleX: legKneeOut,
        poleY: 0.34,
        poleZ: -1.0,
        endDirX: 0.14,
        endDirY: -0.05,
        endDirZ: -0.98,
        maxReachScale: 0.96,
      });
    }

    // Cauda articulada sentada (-X): balança ao vento para trás (+ΔY) e segue a inclinação da moto sem invadir o banco/asfalto
    if (seatedTailRig.length > 0) {
      const pitchClamped = THREE.MathUtils.clamp(pitchAngle, -0.25, 0.75);
      for (let k = 0; k < seatedTailRig.length; k++) {
        const phase = rideBreathClock * 2.15 - k * 0.74;
        const speedTrailBias = 0.045 + k * 0.022;
        const leanSwing = THREE.MathUtils.clamp(-smoothLean * (0.11 + k * 0.045), -0.09, 0.16);
        const windWaveY = THREE.MathUtils.clamp(
          Math.sin(phase) * (0.055 + k * 0.028) + speedTrailBias + leanSwing + knockoutFallFactor * 0.22,
          -0.08,
          0.26
        );
        const liftOutZ = THREE.MathUtils.clamp(
          Math.cos(phase * 1.1) * (0.038 + k * 0.02) -
            Math.max(0, pitchClamped) * (0.07 + k * 0.03) -
            Math.max(0, smoothLean) * 0.06 -
            squashEnv * 0.12 -
            knockoutFallFactor * 0.25,
          -0.32,
          0.07
        );
        _tailEulerTemp.set(0, windWaveY, liftOutZ);
        _tailQuatTemp.setFromEuler(_tailEulerTemp);
        seatedTailRig[k].bone.quaternion.copy(seatedTailRig[k].restQuat).multiply(_tailQuatTemp);
      }
    }

    // Trava as 2 mãos no guidão (ou estica 1 braço para segurar/lançar a pizza / abre os 2 braços na queda!)
    if (leftGripWorld && rightGripWorld) {
      // Sempre reseta os ossos dos braços para a pose neutra sentada antes do IK, impedindo torção cumulativa
      if (shoulderLSeatQuat) shoulderL?.quaternion.copy(shoulderLSeatQuat);
      if (elbowLSeatQuat) elbowL?.quaternion.copy(elbowLSeatQuat);
      if (wristLSeatQuat) wristL?.quaternion.copy(wristLSeatQuat);
      if (shoulderRSeatQuat) shoulderR?.quaternion.copy(shoulderRSeatQuat);
      if (elbowRSeatQuat) elbowR?.quaternion.copy(elbowRSeatQuat);
      if (wristRSeatQuat) wristR?.quaternion.copy(wristRSeatQuat);

      root.updateMatrixWorld(true);
      root.getWorldQuaternion(_ikRootWorldQuat);

      let effLeftTarget = leftGripWorld;
      let effRightTarget = rightGripWorld;
      let leftPalmUpBlend = 0;
      let rightPalmUpBlend = 0;

      if (knockoutFallFactor > 0.01) {
        root.getWorldPosition(_throwHandTargetWorld);
        _knockoutLeftHandWorld.set(
          _throwHandTargetWorld.x - 0.84 * knockoutFallFactor,
          _throwHandTargetWorld.y + 0.18,
          _throwHandTargetWorld.z + 0.15
        );
        _knockoutRightHandWorld.set(
          _throwHandTargetWorld.x + 0.84 * knockoutFallFactor,
          _throwHandTargetWorld.y + 0.18,
          _throwHandTargetWorld.z + 0.15
        );
        effLeftTarget = _knockoutLeftHandWorld;
        effRightTarget = _knockoutRightHandWorld;
      } else if (windupFactor > 0.01 || impulseFactor > 0.01) {
        const baseGrip = pizzaThrowSide === -1 ? leftGripWorld : rightGripWorld;
        _throwHandTargetWorld.copy(baseGrip);
        // Alcance anatômico natural dentro do limite confortável do braço para nunca forçar o ombro nem torcer o antebraço
        const lateralOut =
          pizzaThrowSide * (0.26 * windupFactor + 0.48 * impulseFactor);
        const liftUp = 0.24 * windupFactor + 0.30 * impulseFactor;
        const forwardShift = 0.08 * windupFactor - 0.22 * impulseFactor;
        _throwHandTargetWorld.x += lateralOut;
        _throwHandTargetWorld.y += liftUp;
        _throwHandTargetWorld.z += forwardShift;
        const holdPalmWeight = THREE.MathUtils.clamp(windupFactor * 1.15 - impulseFactor * 0.45, 0, 1);
        if (pizzaThrowSide === -1) {
          effLeftTarget = _throwHandTargetWorld;
          leftPalmUpBlend = holdPalmWeight;
        } else {
          effRightTarget = _throwHandTargetWorld;
          rightPalmUpBlend = holdPalmWeight;
        }
      }

      solveTwoBoneArmIK(
        shoulderL,
        elbowL,
        wristL,
        fingerL,
        indexL,
        pinkyL,
        effLeftTarget,
        _ikRootWorldQuat,
        true,
        leftPalmUpBlend
      );
      solveTwoBoneArmIK(
        shoulderR,
        elbowR,
        wristR,
        fingerR,
        indexR,
        pinkyR,
        effRightTarget,
        _ikRootWorldQuat,
        false,
        rightPalmUpBlend
      );

      // Posiciona e alinha a Caixa de Pizza diretamente sobre o centro da palma da mão (punho -> dedos)
      const showHeldPizza =
        knockoutFallFactor <= 0.01 &&
        pizzaAimBlend > 0.08 &&
        pizzaThrowTimer <= 0;
      heldPizzaProp.visible = showHeldPizza;
      if (showHeldPizza) {
        const holdWrist = pizzaThrowSide === -1 ? wristL : wristR;
        const holdFinger = pizzaThrowSide === -1 ? fingerL : fingerR;
        const holdIdx = pizzaThrowSide === -1 ? indexL : indexR;
        const holdPky = pizzaThrowSide === -1 ? pinkyL : pinkyR;

        root.updateMatrixWorld(true);
        if (holdWrist && holdFinger) {
          _palmWristWorld.setFromMatrixPosition(holdWrist.matrixWorld);
          _palmFingerWorld.setFromMatrixPosition(holdFinger.matrixWorld);
          _pizzaLocalPos.copy(_palmWristWorld).lerp(_palmFingerWorld, 0.56);

          if (holdIdx && holdPky) {
            _ikIdxPos.setFromMatrixPosition(holdIdx.matrixWorld);
            _ikPkyPos.setFromMatrixPosition(holdPky.matrixWorld);
            _pizzaFwdDir.subVectors(_palmFingerWorld, _palmWristWorld).normalize();
            _ikDesSpan.subVectors(_ikPkyPos, _ikIdxPos).normalize();
            if (pizzaThrowSide === -1) {
              _palmUpWorld.crossVectors(_pizzaFwdDir, _ikDesSpan);
            } else {
              _palmUpWorld.crossVectors(_ikDesSpan, _pizzaFwdDir);
            }
            if (_palmUpWorld.lengthSq() > 1e-5) {
              _palmUpWorld.normalize();
              if (_palmUpWorld.y < 0) _palmUpWorld.negate();
            } else {
              _palmUpWorld.set(0, 1, 0);
            }
          } else {
            _pizzaFwdDir.subVectors(_palmFingerWorld, _palmWristWorld).normalize();
            _palmUpWorld.set(0, 1, 0);
          }

          // Apoia o fundo da caixa diretamente em cima da palma sem flutuar nem atravessar os dedos
          _pizzaLocalPos.addScaledVector(_palmUpWorld, 0.026);
          root.worldToLocal(_pizzaLocalPos);
          heldPizzaProp.position.copy(_pizzaLocalPos);

          // Orienta a caixa nivelada à palma em espaço local do piloto
          _ikBikeUpWorld
            .copy(_palmUpWorld)
            .lerp(_tmpAxis.set(0, 1, 0).applyQuaternion(_ikRootWorldQuat), 0.55)
            .normalize();
          _pizzaFwdDir.addScaledVector(_ikBikeUpWorld, -_pizzaFwdDir.dot(_ikBikeUpWorld));
          if (_pizzaFwdDir.lengthSq() < 1e-5) {
            _pizzaFwdDir.set(0, 0, -1).applyQuaternion(_ikRootWorldQuat);
          }
          _pizzaFwdDir.normalize();
          _pizzaRightDir.crossVectors(_pizzaFwdDir, _ikBikeUpWorld).normalize();
          _pizzaFwdDir.crossVectors(_ikBikeUpWorld, _pizzaRightDir).normalize();
          _pizzaBasisMat.makeBasis(_pizzaRightDir, _ikBikeUpWorld, _pizzaFwdDir.negate());
          _pizzaQuatTemp.setFromRotationMatrix(_pizzaBasisMat);
          heldPizzaProp.quaternion.copy(_ikRootWorldQuat).invert().multiply(_pizzaQuatTemp);
        } else {
          _pizzaLocalPos.copy(_throwHandTargetWorld);
          root.worldToLocal(_pizzaLocalPos);
          heldPizzaProp.position.set(_pizzaLocalPos.x, _pizzaLocalPos.y + 0.026, _pizzaLocalPos.z);
          heldPizzaProp.rotation.set(0.05, 0, 0);
        }
        const popScale = THREE.MathUtils.lerp(0.68, 0.96, pizzaAimBlend);
        heldPizzaProp.scale.setScalar(popScale);
      }

      // Efeito cômico pop na mão quando o motoboy lança a pizza!
      const showComicHandBurst =
        knockoutFallFactor <= 0.01 &&
        pizzaThrowTimer > 0 &&
        throwProgress >= 0.22 &&
        throwProgress <= 0.86;
      comicHandThrowRig.visible = showComicHandBurst;
      if (showComicHandBurst) {
        const burstU = THREE.MathUtils.clamp((throwProgress - 0.22) / 0.64, 0, 1);
        const burstAlpha = 1.0 - burstU * burstU;
        const burstScale = 0.72 + Math.sin(burstU * Math.PI * 0.72) * 1.15;
        _pizzaLocalPos.copy(_throwHandTargetWorld);
        root.worldToLocal(_pizzaLocalPos);
        comicHandThrowRig.position.set(
          _pizzaLocalPos.x + pizzaThrowSide * 0.18,
          _pizzaLocalPos.y + 0.08,
          _pizzaLocalPos.z - 0.02
        );
        comicHandThrowRig.rotation.set(0.15, pizzaThrowSide * 0.35, burstU * 4.5 * -pizzaThrowSide);
        comicHandThrowRig.scale.setScalar(burstScale);
        comicBurstStarMat.opacity = 0.96 * burstAlpha;
        comicBurstRingMat.opacity = 0.84 * burstAlpha;
        comicSpeedLineMat.opacity = 0.9 * burstAlpha;
      }
    } else {
      heldPizzaProp.visible = false;
      comicHandThrowRig.visible = false;
    }
  };

  const dispose = () => {
    for (const g of (heldPizzaProp.userData.disposableGeometries as THREE.BufferGeometry[] | undefined) ?? []) {
      g.dispose();
    }
    for (const g of (comicHandThrowRig.userData.disposableGeometries as THREE.BufferGeometry[] | undefined) ?? []) {
      g.dispose();
    }
    for (const g of (riderBurnRig.userData.disposableGeometries as THREE.BufferGeometry[] | undefined) ?? []) {
      g.dispose();
    }
    for (const m of allDisposableMaterials) {
      m.dispose();
    }
    root.clear();
  };

  return {
    id,
    root,
    setDamageFlash,
    setThermalVision,
    setBurning,
    triggerBiteSquash,
    triggerCashColorFlash,
    setPizzaAiming,
    triggerPizzaThrow,
    setKnockoutBackFall,
    update,
    dispose,
  };
}
