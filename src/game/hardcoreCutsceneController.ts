import * as THREE from 'three';
import { type PlayerState } from './rules';
import {
  type HardcoreContinuousBeachStage,
  type InfernoFlankingVolcanoesController,
  sampleHardcoreContinuousBeachGroundY,
} from './builders';
import { type HardcoreEndingFinaleRig } from './hardcoreFinaleRig';
import { type MotoInstance } from '../services/motoModelLoader';
import { type MotoboyInstance } from '../services/motoboyModelLoader';
import { type CarameloInstance } from '../services/carameloModelLoader';

export type HardcoreFinaleActId =
  | 'inferno_front_chase'
  | 'beach_portal_leap_slowmo';

export const HARDCORE_CUTSCENE_TOTAL_DURATION = 15.4;
const ACT1_END = 8.4;
const ACT2_END = HARDCORE_CUTSCENE_TOTAL_DURATION;

export type HardcoreFinaleDialogueSpeaker = 'caramelo' | 'motoboy' | null;
export type HardcoreFinaleDialogueBeat = 0 | 1 | 2 | 3;

export interface HardcoreCutsceneState {
  act: HardcoreFinaleActId | null;
  clock: number;
  skyMode: 'inferno' | 'beach';
  musicStage: 'approach' | 'climax' | 'beach' | 'fadeout' | null;
  destructionAudioCues: {
    leftCracked: boolean;
    leftCollapsed: boolean;
    rightCracked: boolean;
    rightCollapsed: boolean;
  };
  portalOpenPlayed: boolean;
  portalLeapPlayed: boolean;
  portalClosePlayed: boolean;
  cameraSnappedAct1: boolean;
  cameraSnappedAct2: boolean;
  housesPreparedForFrontView: boolean;
  housesResetAfterInferno: boolean;
  houseCollapse: number[];
  bikeX: number;
  bikeY: number;
  bikeZ: number;
  bikeRotY: number;
  walkerActive: boolean;
  walkerX: number;
  walkerY: number;
  walkerZ: number;
  walkerRotY: number;
  walkerWalkClock: number;
  fadeLight01: number;
  fadeBlack01: number;
  evilSpeechVisible: boolean;
  evilSpeechAnchor: { xPct: number; yPct: number };
  finaleDialogueSpeaker: HardcoreFinaleDialogueSpeaker;
  finaleDialogueBeat: HardcoreFinaleDialogueBeat;
  showSealTitle: boolean;
}

export function createInitialHardcoreCutsceneState(): HardcoreCutsceneState {
  return {
    act: null,
    clock: 0,
    skyMode: 'inferno',
    musicStage: null,
    destructionAudioCues: {
      leftCracked: false,
      leftCollapsed: false,
      rightCracked: false,
      rightCollapsed: false,
    },
    portalOpenPlayed: false,
    portalLeapPlayed: false,
    portalClosePlayed: false,
    cameraSnappedAct1: false,
    cameraSnappedAct2: false,
    housesPreparedForFrontView: false,
    housesResetAfterInferno: false,
    houseCollapse: [],
    bikeX: -0.75,
    bikeY: 0,
    bikeZ: -1.6,
    bikeRotY: 0,
    walkerActive: false,
    walkerX: -5.2,
    walkerY: 3.0,
    walkerZ: -3.0,
    walkerRotY: 0.78,
    walkerWalkClock: 0,
    fadeLight01: 0,
    fadeBlack01: 0,
    evilSpeechVisible: false,
    evilSpeechAnchor: { xPct: 50, yPct: 24 },
    finaleDialogueSpeaker: null,
    finaleDialogueBeat: 0,
    showSealTitle: false,
  };
}

/** Mantém compatibilidade externa usando a amostra contínua oficial da areia sem estrada. */
export function sampleCoastalBeachGroundY(worldX: number, worldZ = 0): number {
  return sampleHardcoreContinuousBeachGroundY(worldX, worldZ);
}

interface CachedCristoMatState {
  mat: THREE.MeshStandardMaterial | THREE.MeshToonMaterial;
  baseColor: THREE.Color;
  baseEmissive: THREE.Color;
  baseEmissiveIntensity: number;
}

export class CristoSilhouetteHelper {
  private cached: CachedCristoMatState[] | null = null;
  private lastMix = -1;

  public apply(corcovadoVista: THREE.Object3D, silhouetteMix: number) {
    const clamped = THREE.MathUtils.clamp(silhouetteMix, 0, 1);
    if (Math.abs(clamped - this.lastMix) < 0.01) return;
    this.lastMix = clamped;

    if (!this.cached) {
      const monument = corcovadoVista.getObjectByName('Cristo_Redentor_Summit_Monument');
      if (!monument) return;
      this.cached = [];
      monument.traverse((node) => {
        if (!(node as THREE.Mesh).isMesh) return;
        const mesh = node as THREE.Mesh;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) {
          if (
            m &&
            ((m as THREE.MeshStandardMaterial).isMeshStandardMaterial ||
              (m as THREE.MeshToonMaterial).isMeshToonMaterial)
          ) {
            const sm = m as THREE.MeshStandardMaterial;
            if (!this.cached!.some((c) => c.mat === sm)) {
              this.cached!.push({
                mat: sm,
                baseColor: sm.color.clone(),
                baseEmissive: sm.emissive ? sm.emissive.clone() : new THREE.Color(0x000000),
                baseEmissiveIntensity: sm.emissiveIntensity ?? 1,
              });
            }
          }
        }
      });
    }

    const silCol = _tmpColA.set('#221c29');
    const rimEmissive = _tmpColB.set('#915826');
    for (const item of this.cached) {
      item.mat.color.copy(item.baseColor).lerp(silCol, clamped * 0.65);
      if (item.mat.emissive) {
        item.mat.emissive.copy(item.baseEmissive).lerp(rimEmissive, clamped * 0.42);
        item.mat.emissiveIntensity = THREE.MathUtils.lerp(item.baseEmissiveIntensity, 0.58, clamped);
      }
    }
  }

  public reset(corcovadoVista: THREE.Object3D) {
    this.apply(corcovadoVista, 0);
    this.lastMix = -1;
  }
}

const _tmpColA = new THREE.Color();
const _tmpColB = new THREE.Color();
const _cristoWorldPos = new THREE.Vector3();
const _camTargetPos = new THREE.Vector3();
const _camLookTarget = new THREE.Vector3();
const _portalWorldPos = new THREE.Vector3();
const _speechProjTmp = new THREE.Vector3();
const _statueWorldLeft = new THREE.Vector3();
const _statueWorldRight = new THREE.Vector3();
const _statueWorldPair: [THREE.Vector3, THREE.Vector3] = [_statueWorldLeft, _statueWorldRight];

export interface HardcoreCutsceneStepContext {
  state: HardcoreCutsceneState;
  elapsed: number;
  dt: number;
  camera: THREE.PerspectiveCamera;
  currentCamLook: THREE.Vector3;
  playerState: PlayerState;
  playerMotoInstance: MotoInstance | null;
  cutsceneWalkerMotoboy: MotoboyInstance | null;
  leadCaramelo: CarameloInstance | null;
  hardcoreFinaleRig: HardcoreEndingFinaleRig;
  roadMesh: THREE.Mesh | null;
  hardcoreBeachStage: HardcoreContinuousBeachStage | null;
  corcovadoVista: THREE.Group;
  cristoSilhouette: CristoSilhouetteHelper;
  cristoBloomHaloMesh: THREE.Mesh | null;
  horizonSkylineGroup: THREE.Group;
  realisticSunGroup: THREE.Group;
  favelaVaultedCloudsMesh: THREE.Mesh;
  infernoCeilingMountains: { group: THREE.Group; update: (t: number) => void } | null;
  infernoFlankingVolcanoes: InfernoFlankingVolcanoesController | null;
  infernoHorizonExitPortal: { group: THREE.Group; update: (t: number, b: number) => void } | null;
  infernoFlyingCreatures: { group: THREE.Group; update: (t: number) => void } | null;
  infernoGroundMeshes: THREE.Object3D[];
  activeHouseSlots: Array<{ z: number; leftMesh: THREE.Group; rightMesh: THREE.Group }>;
  polePairs: Array<{ z: number; leftPole: THREE.Group; rightPole: THREE.Group }>;
  numHousePairs: number;
  houseStepZ: number;
  numPolePairs: number;
  poleStepZ: number;
  revealHouseSlot?: (slot: { leftMesh: THREE.Group; rightMesh: THREE.Group }) => void;
  baseHouseY?: number;
  roadTex: THREE.Texture;
  roadBumpTex: THREE.Texture;
  sidewalkTex: THREE.Texture;
  computeRoadOffsetDelta: (advance: number, mult: number) => number;
  dynamicSky: { material: THREE.ShaderMaterial; setCycleWeights: (s: number, n: number, t?: number) => void };
  skyTextures: {
    inferno: THREE.Texture;
    heavenGolden: THREE.Texture;
    beachMorning: THREE.Texture;
  };
  scene: THREE.Scene;
  fogColor: THREE.Color;
  sunLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  rimLight: THREE.DirectionalLight;
  meteorFlashLight: THREE.PointLight | null;
  worldCurveUniforms: {
    uWorldCurveY: { value: number };
    uInfernoMapMix: { value: number };
    uSunsetOrangeMix: { value: number };
    uNightDarknessMix: { value: number };
    uWindowEmissiveIntensity: { value: number };
    uLadeiraSlope: { value: number };
    uHorizonFogColor: { value: THREE.Color };
    uHorizonFogSkyTint: { value: THREE.Color };
  };
  setNightStreetLightIntensity: (val: number) => void;
  updateInfernoFireTime: (t: number) => void;
  setDaylightFactor: (val: number) => void;
  updateBikeExhaustAndDirt: (
    dt: number,
    wx: number,
    wy: number,
    speed: number,
    steer: number,
    inAir: number,
    wheelie: number,
    showExhaust: boolean,
  ) => void;
  triggerCustomColorBurst: (
    x: number,
    y: number,
    z: number,
    c1: number,
    c2: number,
    count: number,
  ) => void;
  exhaustInstanced: THREE.InstancedMesh;
  sound: {
    playSoulLiberationSfx?: () => void;
    playCartoonDodgeSuccess?: () => void;
    playMonsterIntroGrowl?: () => void;
    playCrash?: () => void;
    playMeteorRockCollapseSfx?: (heavy?: boolean) => void;
    playHardcoreSealImpactSfx?: () => void;
    setHardcoreFinaleMusicStage?: (stage: 'approach' | 'climax' | 'beach' | 'fadeout') => void;
    playLandingSfx?: (
      isMoto: boolean,
      surface: 'asphalt' | 'sand' | 'inferno',
      impact: number,
    ) => void;
    playFootstepSfx?: (
      surface: 'asphalt' | 'sand' | 'inferno',
      speedRatio: number,
    ) => void;
  };
  addCameraTrauma: (val: number) => void;
}

export interface HardcoreCutsceneStepResult {
  status: 'running' | 'completed';
  fadeLight01: number;
  fadeBlack01: number;
  showSealTitle: boolean;
  evilSpeechVisible: boolean;
  evilSpeechAnchor: { xPct: number; yPct: number };
  finaleDialogueSpeaker: HardcoreFinaleDialogueSpeaker;
  finaleDialogueBeat: HardcoreFinaleDialogueBeat;
}

function smooth01(edge0: number, edge1: number, x: number): number {
  const t = THREE.MathUtils.clamp((x - edge0) / Math.max(1e-5, edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/**
 * Controla a Cutscene Final Recriada do Modo Hardcore (2 Atos cinematográficos, 13.0s):
 * 1) `inferno_front_chase` (0–6.0s): Câmera frontal filmando o Motoboy e o Caramelo do Mal sem trânsito,
 *    meteoros destruindo casas e rua ao fundo, balão de fala do Caramelo do Mal
 *    ("Você não vai escapar, eu não vou deixaraaa....") e passagem pela luz intensa.
 * 2) `beach_portal_leap_slowmo` (6.0–13.0s): Corte para vista ampla e distante da praia,
 *    abertura súbita do Portal da Luz, salto diagonal cinematográfico para cima do Motoboy de dentro
 *    do portal, fechamento imediato do portal e câmera lenta épica com o Motoboy suspenso no ar.
 */
export function stepHardcoreEndingCutscene(ctx: HardcoreCutsceneStepContext): HardcoreCutsceneStepResult {
  const {
    state,
    elapsed,
    dt,
    camera,
    currentCamLook,
    playerState,
    playerMotoInstance,
    cutsceneWalkerMotoboy,
    leadCaramelo,
    hardcoreFinaleRig,
    roadMesh,
    hardcoreBeachStage,
    corcovadoVista,
    cristoSilhouette,
    cristoBloomHaloMesh,
    horizonSkylineGroup,
    realisticSunGroup,
    favelaVaultedCloudsMesh,
    infernoCeilingMountains,
    infernoFlankingVolcanoes,
    infernoHorizonExitPortal,
    infernoFlyingCreatures,
    infernoGroundMeshes,
    activeHouseSlots,
    polePairs,
    revealHouseSlot,
    baseHouseY = 0,
    roadTex,
    roadBumpTex,
    sidewalkTex,
    computeRoadOffsetDelta,
    dynamicSky,
    skyTextures,
    scene,
    fogColor,
    sunLight,
    hemiLight,
    rimLight,
    meteorFlashLight,
    worldCurveUniforms,
    setNightStreetLightIntensity,
    updateInfernoFireTime,
    setDaylightFactor,
    updateBikeExhaustAndDirt,
    triggerCustomColorBurst,
    exhaustInstanced,
    sound,
    addCameraTrauma,
  } = ctx;

  const safeDt = Math.min(0.05, Math.max(0.001, dt));
  const t = Math.max(0, state.clock);

  const syncMusicStage = (stage: 'approach' | 'climax' | 'beach' | 'fadeout') => {
    if (state.musicStage !== stage) {
      state.musicStage = stage;
      sound.setHardcoreFinaleMusicStage?.(stage);
    }
  };

  if (corcovadoVista) {
    _cristoWorldPos.set(
      corcovadoVista.position.x + 12.6 * corcovadoVista.scale.x,
      corcovadoVista.position.y + 40.5 * corcovadoVista.scale.y,
      corcovadoVista.position.z - 2.0 * corcovadoVista.scale.z,
    );
  } else {
    _cristoWorldPos.set(11, 38, -168);
  }

  // =========================================================================
  // ATO 1: CÂMERA FRONTAL — MOTOBOY + CARAMELO DO MAU + METEOROS + PASSAGEM DA LUZ (0.0 – 6.0s)
  // =========================================================================
  if (t < ACT1_END) {
    state.act = 'inferno_front_chase';
    state.showSealTitle = false;
    state.fadeBlack01 = 0;
    syncMusicStage('climax');
    const actClock = t;
    const actU = smooth01(0, ACT1_END, actClock);

    // Céu & Iluminação Infernal Apocalíptica
    state.skyMode = 'inferno';
    const skyUniforms = dynamicSky.material?.uniforms;
    if (skyUniforms?.uDayTex) {
      skyUniforms.uDayTex.value = skyTextures.inferno;
    }
    dynamicSky.setCycleWeights(0.08, 0.25, elapsed);
    worldCurveUniforms.uInfernoMapMix.value = 1.0;
    worldCurveUniforms.uSunsetOrangeMix.value = 0.28;
    worldCurveUniforms.uNightDarknessMix.value = 0.0;
    worldCurveUniforms.uWindowEmissiveIntensity.value = 0.92;
    setNightStreetLightIntensity(0);
    updateInfernoFireTime(elapsed);
    setDaylightFactor(0.45);

    fogColor.set('#5e1612');
    if (scene.fog) {
      scene.fog.color.copy(fogColor);
      if (scene.fog instanceof THREE.FogExp2) {
        scene.fog.density = 0.0042;
      }
    }
    worldCurveUniforms.uHorizonFogColor.value.copy(fogColor);
    worldCurveUniforms.uHorizonFogSkyTint.value.set('#8c2218');
    sunLight.color.set('#ff825c');
    sunLight.intensity = 1.28;
    hemiLight.color.set('#d95b43');
    hemiLight.groundColor.set('#300e0e');
    hemiLight.intensity = 0.92;
    rimLight.color.set('#ff3b1f');
    rimLight.intensity = 1.38;

    // Cenário da praia oculto até o flash da luz no fim do Ato 1
    if (hardcoreBeachStage) {
      hardcoreBeachStage.group.visible = false;
    }
    corcovadoVista.visible = false;
    if (cristoBloomHaloMesh) cristoBloomHaloMesh.visible = false;
    horizonSkylineGroup.visible = false;
    realisticSunGroup.visible = true;
    favelaVaultedCloudsMesh.visible = true;
    if (cutsceneWalkerMotoboy) cutsceneWalkerMotoboy.root.visible = false;

    // Estende a estrada e solo do Inferno na direção +Z atrás do Caramelo do Mau
    const chaseSpeed = 24.0;
    const texDelta = computeRoadOffsetDelta(chaseSpeed * safeDt, 1.0);
    roadTex.offset.y = (roadTex.offset.y - texDelta) % 1;
    roadBumpTex.offset.y = (roadBumpTex.offset.y - texDelta) % 1;
    sidewalkTex.offset.y = (sidewalkTex.offset.y - texDelta * 1.15) % 1;

    if (roadMesh) {
      roadMesh.visible = true;
      roadMesh.position.set(0, 0, 52.0);
    }
    for (const gm of infernoGroundMeshes) {
      gm.visible = true;
      gm.position.y = Number(gm.userData.baseY ?? gm.position.y);
      gm.position.z = 58.0;
    }

    if (infernoCeilingMountains) {
      infernoCeilingMountains.group.position.set(0, 0, 12);
      infernoCeilingMountains.group.visible = true;
      infernoCeilingMountains.update(elapsed);
    }
    let statueWorldTargets: [THREE.Vector3, THREE.Vector3] | null = null;
    if (infernoFlankingVolcanoes) {
      // Vira os grandes vulcões/estátuas para o horizonte +Z atrás da fuga mantendo ambas visíveis no quadro
      infernoFlankingVolcanoes.group.visible = true;
      infernoFlankingVolcanoes.group.position.set(0, -3.6, -34.0);
      infernoFlankingVolcanoes.group.rotation.y = Math.PI;
      infernoFlankingVolcanoes.group.scale.setScalar(0.76);
      infernoFlankingVolcanoes.group.updateMatrixWorld(true);

      const summits = infernoFlankingVolcanoes.getSummitWorldPositions();
      const leftWorld = _statueWorldLeft.copy(summits[0]).applyMatrix4(infernoFlankingVolcanoes.group.matrixWorld);
      const rightWorld = _statueWorldRight.copy(summits[1]).applyMatrix4(infernoFlankingVolcanoes.group.matrixWorld);
      statueWorldTargets = _statueWorldPair;

      // Destruição progressiva das estátuas e montanhas pelos meteoros ao fundo!
      const leftCrack = smooth01(0.75, 1.45, actClock);
      const leftCollapse = smooth01(1.15, 3.40, actClock);
      const rightCrack = smooth01(1.45, 2.25, actClock);
      const rightCollapse = smooth01(1.95, 3.85, actClock);

      if (leftCrack > 0.45 && !state.destructionAudioCues.leftCracked) {
        state.destructionAudioCues.leftCracked = true;
        triggerCustomColorBurst(leftWorld.x, leftWorld.y, leftWorld.z, 0xff3b00, 0xffa500, 26);
        sound.playMeteorRockCollapseSfx?.(false);
        addCameraTrauma(0.42);
      }
      if (leftCollapse > 0.22 && !state.destructionAudioCues.leftCollapsed) {
        state.destructionAudioCues.leftCollapsed = true;
        triggerCustomColorBurst(leftWorld.x, leftWorld.y, leftWorld.z, 0xff1a00, 0xffea00, 40);
        sound.playMeteorRockCollapseSfx?.(true);
        addCameraTrauma(0.58);
      }
      if (rightCrack > 0.45 && !state.destructionAudioCues.rightCracked) {
        state.destructionAudioCues.rightCracked = true;
        triggerCustomColorBurst(rightWorld.x, rightWorld.y, rightWorld.z, 0xff3b00, 0xffa500, 26);
        sound.playMeteorRockCollapseSfx?.(false);
        addCameraTrauma(0.42);
      }
      if (rightCollapse > 0.22 && !state.destructionAudioCues.rightCollapsed) {
        state.destructionAudioCues.rightCollapsed = true;
        triggerCustomColorBurst(rightWorld.x, rightWorld.y, rightWorld.z, 0xff1a00, 0xffea00, 40);
        sound.playMeteorRockCollapseSfx?.(true);
        addCameraTrauma(0.62);
      }

      infernoFlankingVolcanoes.setDestructionState(leftCrack, leftCollapse, rightCrack, rightCollapse, elapsed);
    }
    if (infernoHorizonExitPortal) {
      infernoHorizonExitPortal.group.visible = false;
    }
    if (infernoFlyingCreatures) {
      infernoFlyingCreatures.group.visible = true;
      infernoFlyingCreatures.update(elapsed);
    }

    // Distribui todas as casas e postes do cenário ao longo de [-14 .. +112] atrás do Motoboy e do Caramelo
    const houseCount = activeHouseSlots.length;
    if (!state.housesPreparedForFrontView) {
      state.housesPreparedForFrontView = true;
      state.houseCollapse = new Array(houseCount).fill(0);
      for (let i = 0; i < houseCount; i++) {
        const slot = activeHouseSlots[i];
        const baseRotY = Number(slot.leftMesh.userData.baseRotY ?? 0);
        const baseRightRotY = Number(slot.rightMesh.userData.baseRotY ?? 0);
        slot.z = -12.0 + i * Math.max(8.5, ctx.houseStepZ || 11.0);
        slot.leftMesh.rotation.set(0, baseRotY, 0);
        slot.rightMesh.rotation.set(0, baseRightRotY, 0);
        slot.leftMesh.scale.setScalar(1);
        slot.rightMesh.scale.setScalar(1);
        slot.leftMesh.position.set(slot.leftMesh.position.x, baseHouseY, slot.z);
        slot.rightMesh.position.set(slot.rightMesh.position.x, baseHouseY, slot.z);
        slot.leftMesh.visible = true;
        slot.rightMesh.visible = true;
        revealHouseSlot?.(slot);
      }
      for (let p = 0; p < polePairs.length; p++) {
        const pair = polePairs[p];
        pair.z = -10.0 + p * Math.max(9.0, ctx.poleStepZ || 13.0);
        pair.leftPole.position.z = pair.z;
        pair.rightPole.position.z = pair.z;
        pair.leftPole.visible = true;
        pair.rightPole.visible = true;
      }
      sound.playMonsterIntroGrowl?.();
    } else {
      const spanZ = Math.max(120, houseCount * Math.max(8.5, ctx.houseStepZ || 11.0));
      for (let i = 0; i < houseCount; i++) {
        const slot = activeHouseSlots[i];
        slot.z += chaseSpeed * 0.68 * safeDt;
        if (slot.z > 118) {
          slot.z -= spanZ;
          state.houseCollapse[i] = 0;
          slot.leftMesh.rotation.set(0, Number(slot.leftMesh.userData.baseRotY ?? 0), 0);
          slot.rightMesh.rotation.set(0, Number(slot.rightMesh.userData.baseRotY ?? 0), 0);
          slot.leftMesh.scale.setScalar(1);
          slot.rightMesh.scale.setScalar(1);
        }
        const c = state.houseCollapse[i] ?? 0;
        if (c > 0 && c < 1) {
          state.houseCollapse[i] = Math.min(1, c + safeDt * 1.9);
        }
        const cc = state.houseCollapse[i] ?? 0;
        const smoothCollapse = 1 - Math.pow(1 - cc, 2);
        slot.leftMesh.position.z = slot.z;
        slot.rightMesh.position.z = slot.z;
        slot.leftMesh.position.y = baseHouseY - smoothCollapse * 3.8;
        slot.rightMesh.position.y = baseHouseY - smoothCollapse * 3.8;
        slot.leftMesh.rotation.set(
          smoothCollapse * 0.14,
          Number(slot.leftMesh.userData.baseRotY ?? 0),
          -smoothCollapse * 0.24,
        );
        slot.rightMesh.rotation.set(
          -smoothCollapse * 0.12,
          Number(slot.rightMesh.userData.baseRotY ?? 0),
          smoothCollapse * 0.24,
        );
        slot.leftMesh.scale.y = 1 - smoothCollapse * 0.36;
        slot.rightMesh.scale.y = 1 - smoothCollapse * 0.36;
        slot.leftMesh.visible = true;
        slot.rightMesh.visible = true;
      }

      const poleSpanZ = Math.max(115, polePairs.length * Math.max(9.0, ctx.poleStepZ || 13.0));
      for (let p = 0; p < polePairs.length; p++) {
        const pair = polePairs[p];
        pair.z += chaseSpeed * 0.68 * safeDt;
        if (pair.z > 118) {
          pair.z -= poleSpanZ;
        }
        pair.leftPole.position.z = pair.z;
        pair.rightPole.position.z = pair.z;
        pair.leftPole.visible = true;
        pair.rightPole.visible = true;
      }
    }

    // Meteoros ao fundo destruindo as casas, a rua e AMBAS as estátuas atrás do Caramelo do Mal!
    const meteorFeedback = hardcoreFinaleRig.updateBackdropDestructionMeteors(
      actClock,
      true,
      safeDt,
      (wx, wy, wz, isHouse) => {
        triggerCustomColorBurst(wx, wy + 0.6, wz, 0xff2b00, 0xff9f1a, isHouse ? 16 : 12);
        sound.playMeteorRockCollapseSfx?.(isHouse);
        addCameraTrauma(isHouse ? 0.34 : 0.22);
        if (isHouse) {
          for (let i = 0; i < activeHouseSlots.length; i++) {
            const slot = activeHouseSlots[i];
            if (Math.abs(slot.z - wz) < 16.0 && (state.houseCollapse[i] ?? 0) < 0.05) {
              state.houseCollapse[i] = 0.08;
            }
          }
        }
      },
      statueWorldTargets,
    );
    if (meteorFlashLight) {
      meteorFlashLight.position.copy(meteorFeedback.flashPos);
      meteorFlashLight.intensity = meteorFeedback.flashIntensity * 16.0;
    }

    // Posiciona Motoboy à direita-frente e Caramelo do Mal atrás-esquerda (ambos bem visíveis de frente correndo para -Z!)
    const rushU = smooth01(7.05, ACT1_END, actClock);
    const carameloZoom = smooth01(0.42, 1.12, actClock) * (1.0 - smooth01(4.25, 4.70, actClock));
    const motoFocus = smooth01(4.52, 4.98, actClock) * (1.0 - smooth01(6.92, 7.32, actClock));

    state.bikeX = THREE.MathUtils.lerp(-1.28, -0.58, rushU) + Math.sin(actClock * 4.8) * 0.07;
    state.bikeZ = THREE.MathUtils.lerp(-0.95, -5.85, rushU * rushU);
    state.bikeY = 0;
    state.bikeRotY = Math.sin(actClock * 4.8) * 0.035;

    const motoTauntWheelie = motoFocus * 0.22;
    if (playerMotoInstance) {
      playerMotoInstance.root.visible = true;
      playerMotoInstance.setRiderVisible(true);
      playerMotoInstance.root.position.set(state.bikeX, state.bikeY, state.bikeZ);
      playerMotoInstance.root.rotation.set(rushU * -0.09, state.bikeRotY, Math.sin(actClock * 4.8) * -0.05);
      playerMotoInstance.update(
        safeDt,
        chaseSpeed + rushU * 15,
        0,
        Math.max(rushU * 0.35, motoTauntWheelie),
        0,
        0,
      );
    }

    exhaustInstanced.visible = true;
    updateBikeExhaustAndDirt(safeDt, state.bikeX, state.bikeY, chaseSpeed, 0, 0, Math.max(rushU * 0.3, motoTauntWheelie), true);

    const dogChaseX = 1.28 + Math.sin(actClock * 6.4) * 0.12;
    const dogChaseZ = THREE.MathUtils.lerp(0.85, 1.45, rushU);
    if (leadCaramelo) {
      leadCaramelo.root.visible = true;
      leadCaramelo.root.position.set(dogChaseX, 0, dogChaseZ);
      leadCaramelo.root.rotation.set(-0.04, 0.06 + Math.sin(actClock * 5.2) * 0.04, 0);
      leadCaramelo.setDefeatPose(0);
      leadCaramelo.setSadSitPose(0);
      leadCaramelo.setEyeLaserState('charge', 0.92);
      leadCaramelo.setFireBreathState('idle', 0);
      leadCaramelo.update(safeDt, chaseSpeed * 1.12, 0, 0, false);
    }

    // Portal da Luz surge à frente do Motoboy após ele provocar o Caramelo e cresce ao se aproximar até a tela ficar TODA BRANCA!
    const portalAppear = smooth01(6.65, 7.35, actClock);
    const approachGrow = smooth01(7.05, 8.20, actClock);
    const act1PortalScale = 0.54 + portalAppear * 0.54 + approachGrow * 0.98;
    const act1PortalFlash = portalAppear * 1.05 + approachGrow * 0.58;

    hardcoreFinaleRig.updateExitLightAt(
      elapsed,
      portalAppear > 0.01,
      -0.58,
      2.25 + approachGrow * 0.95,
      -4.6,
      act1PortalScale,
      act1PortalFlash,
      camera.position,
      true,
      null,
    );
    // Entra na luz e a tela fica 100% branca sólida antes do corte seco para a praia (zero resto translúcido!)
    state.fadeLight01 = smooth01(7.65, 8.04, actClock);

    hardcoreFinaleRig.updateCristoBacklight(elapsed, false, 0, _cristoWorldPos, camera.position);
    hardcoreFinaleRig.updateHeavenSouls('hidden', 0, elapsed, 0);
    hardcoreFinaleRig.updateBokehMotes(elapsed, false, 0, camera.position, camera.quaternion);
    hardcoreFinaleRig.updateClosingPortal(elapsed, false, 0, 0, 0, 0);
    hardcoreFinaleRig.updateLandingDust(0, false, 0, 0, 0);

    // 1) Zoom no Caramelo do Mal (falas 1 e 2) -> 2) Corta/gira para o Motoboy ("Passar bem zé ruela hahaha!") -> 3) Entra na luz!
    const baseCamX = Math.sin(actClock * 1.4) * 0.16 + meteorFeedback.shakeX;
    const baseCamY = 1.68 + Math.sin(actClock * 2.1) * 0.05 + meteorFeedback.shakeY;
    const baseCamZ = THREE.MathUtils.lerp(-6.95, -8.35, actU);

    const camDogX = baseCamX + 0.42;
    const camDogY = baseCamY - 0.10;
    const camDogZ = -5.45;

    const camMotoX = state.bikeX - 0.92;
    const camMotoY = 1.56 + meteorFeedback.shakeY * 0.4;
    const camMotoZ = state.bikeZ - 3.65;

    const camTargetX = THREE.MathUtils.lerp(THREE.MathUtils.lerp(baseCamX, camDogX, carameloZoom), camMotoX, motoFocus);
    const camTargetY = THREE.MathUtils.lerp(THREE.MathUtils.lerp(baseCamY, camDogY, carameloZoom), camMotoY, motoFocus);
    const camPullZ = THREE.MathUtils.lerp(THREE.MathUtils.lerp(baseCamZ, camDogZ, carameloZoom), camMotoZ, motoFocus);
    _camTargetPos.set(camTargetX, camTargetY, camPullZ);

    const lookDogX = dogChaseX - 0.18;
    const lookDogY = 1.32;
    const lookDogZ = dogChaseZ + 1.8;

    const lookMotoX = state.bikeX + 0.06;
    const lookMotoY = 1.38;
    const lookMotoZ = state.bikeZ + 0.35;

    const lookTargetX = THREE.MathUtils.lerp(THREE.MathUtils.lerp(0.0, lookDogX, carameloZoom), lookMotoX, motoFocus);
    const lookTargetY = THREE.MathUtils.lerp(THREE.MathUtils.lerp(1.18, lookDogY, carameloZoom), lookMotoY, motoFocus);
    const lookTargetZ = THREE.MathUtils.lerp(THREE.MathUtils.lerp(14.0, lookDogZ, carameloZoom), lookMotoZ, motoFocus);
    _camLookTarget.set(lookTargetX, lookTargetY, lookTargetZ);

    if (!state.cameraSnappedAct1) {
      state.cameraSnappedAct1 = true;
      camera.position.copy(_camTargetPos);
      currentCamLook.copy(_camLookTarget);
    } else {
      const camSmoothRate = motoFocus > 0.02 ? 10.5 : 8.0;
      camera.position.lerp(_camTargetPos, 1 - Math.exp(-safeDt * camSmoothRate));
      currentCamLook.lerp(_camLookTarget, 1 - Math.exp(-safeDt * (camSmoothRate + 0.8)));
    }
    camera.up.set(0, 1, 0);
    camera.lookAt(currentCamLook);
    camera.rotateZ(meteorFeedback.shakeRoll * 0.7);

    // FOV fecha tanto no Caramelo do Mal (42°) quanto no corte do Motoboy (41°), reabrindo para a entrada na luz
    const targetFovAct1 = 54 - carameloZoom * 11.5 - motoFocus * 13.0 - rushU * 4.5;
    const nextFovAct1 = THREE.MathUtils.lerp(camera.fov, targetFovAct1, safeDt * 6.5);
    if (Math.abs(camera.fov - nextFovAct1) > 0.02) {
      camera.fov = nextFovAct1;
      camera.updateProjectionMatrix();
    }

    // Sequência de diálogos: Beat 1 (Caramelo "não vou deixaraaa") -> Beat 2 (Caramelo "devolve minhas almas novamente!!!!") -> Beat 3 (Motoboy "passar bem zé ruela hahahah...")
    if (actClock >= 0.35 && actClock < 2.45) {
      state.finaleDialogueSpeaker = 'caramelo';
      state.finaleDialogueBeat = 1;
    } else if (actClock >= 2.45 && actClock < 4.55) {
      state.finaleDialogueSpeaker = 'caramelo';
      state.finaleDialogueBeat = 2;
    } else if (actClock >= 4.75 && actClock < 7.05) {
      state.finaleDialogueSpeaker = 'motoboy';
      state.finaleDialogueBeat = 3;
    } else {
      state.finaleDialogueSpeaker = null;
      state.finaleDialogueBeat = 0;
    }

    state.evilSpeechVisible = state.finaleDialogueSpeaker === 'caramelo';
    if (state.finaleDialogueSpeaker === 'caramelo' && leadCaramelo) {
      camera.updateMatrixWorld();
      _speechProjTmp.set(dogChaseX + 0.55, 2.45, dogChaseZ).project(camera);
      const rawXPct = (_speechProjTmp.x * 0.5 + 0.5) * 100;
      const rawYPct = (-_speechProjTmp.y * 0.5 + 0.5) * 100;
      state.evilSpeechAnchor = {
        xPct: THREE.MathUtils.clamp(rawXPct, 38, 56),
        yPct: THREE.MathUtils.clamp(rawYPct, 18, 30),
      };
    } else if (state.finaleDialogueSpeaker === 'motoboy') {
      camera.updateMatrixWorld();
      _speechProjTmp.set(state.bikeX + 0.35, 2.35, state.bikeZ).project(camera);
      const rawXPct = (_speechProjTmp.x * 0.5 + 0.5) * 100;
      const rawYPct = (-_speechProjTmp.y * 0.5 + 0.5) * 100;
      state.evilSpeechAnchor = {
        xPct: THREE.MathUtils.clamp(rawXPct, 40, 56),
        yPct: THREE.MathUtils.clamp(rawYPct, 18, 30),
      };
    } else {
      state.evilSpeechAnchor = { xPct: 50, yPct: 24 };
    }

    return {
      status: 'running',
      fadeLight01: state.fadeLight01,
      fadeBlack01: 0,
      showSealTitle: false,
      evilSpeechVisible: state.evilSpeechVisible,
      evilSpeechAnchor: state.evilSpeechAnchor,
      finaleDialogueSpeaker: state.finaleDialogueSpeaker,
      finaleDialogueBeat: state.finaleDialogueBeat,
    };
  }

  // =========================================================================
  // ATO 2: PRAIA DE LONGE CINEMÁTICA -> PORTAL ABRE -> PULO DIAGONAL -> PORTAL FECHA -> CÂMERA LENTA NO AR
  // =========================================================================
  if (t < ACT2_END) {
    state.act = 'beach_portal_leap_slowmo';
    state.evilSpeechVisible = false;
    state.finaleDialogueSpeaker = null;
    state.finaleDialogueBeat = 0;
    state.showSealTitle = false;
    syncMusicStage('beach');
    const actClock = t - ACT1_END; // 0 .. 7.0s
    const actDuration = ACT2_END - ACT1_END;

    // Flash branco total cobre apenas os 50ms do corte inicial e dissipa rapidamente para 0 absoluto em 0.24s (zero tela branca transparente sobre a praia/portal!)
    state.fadeLight01 = actClock >= 0.24 ? 0 : 1.0 - smooth01(0.05, 0.24, actClock);
    // Suave escurecimento somente nos últimos 0.8s após contemplar o motoboy em câmera lenta no ar
    state.fadeBlack01 = smooth01(actDuration - 0.85, actDuration - 0.08, actClock);

    // Configura a praia limpa e iluminação uma única vez (otimização de CPU/GPU no Ato 2!)
    if (!state.housesResetAfterInferno) {
      state.housesResetAfterInferno = true;
      for (const slot of activeHouseSlots) {
        slot.leftMesh.visible = false;
        slot.rightMesh.visible = false;
        slot.leftMesh.rotation.set(0, Number(slot.leftMesh.userData.baseRotY ?? 0), 0);
        slot.rightMesh.rotation.set(0, Number(slot.rightMesh.userData.baseRotY ?? 0), 0);
        slot.leftMesh.scale.setScalar(1);
        slot.rightMesh.scale.setScalar(1);
      }
      for (const pair of polePairs) {
        pair.leftPole.visible = false;
        pair.rightPole.visible = false;
      }
      if (roadMesh) roadMesh.visible = false;
      for (const gm of infernoGroundMeshes) gm.visible = false;
      if (infernoCeilingMountains) infernoCeilingMountains.group.visible = false;
      if (infernoFlankingVolcanoes) {
        infernoFlankingVolcanoes.group.visible = false;
        infernoFlankingVolcanoes.group.position.set(0, 0, 0);
        infernoFlankingVolcanoes.group.rotation.y = 0;
        infernoFlankingVolcanoes.group.scale.setScalar(1);
      }
      if (infernoHorizonExitPortal) infernoHorizonExitPortal.group.visible = false;
      if (infernoFlyingCreatures) infernoFlyingCreatures.group.visible = false;
      if (leadCaramelo) leadCaramelo.root.visible = false;
      if (cutsceneWalkerMotoboy) {
        cutsceneWalkerMotoboy.setCutsceneCinematicPose('idle', 0, 0);
        cutsceneWalkerMotoboy.root.visible = false;
      }
      if (meteorFlashLight) meteorFlashLight.intensity = 0;
      hardcoreFinaleRig.updateBackdropDestructionMeteors(0, false, safeDt);

      state.skyMode = 'beach';
      const skyUniforms = dynamicSky.material?.uniforms;
      if (skyUniforms?.uDayTex && skyUniforms.uDayTex.value !== skyTextures.beachMorning) {
        skyUniforms.uDayTex.value = skyTextures.beachMorning;
      }
      if (skyUniforms?.uSunsetTex && skyUniforms.uSunsetTex.value !== skyTextures.heavenGolden) {
        skyUniforms.uSunsetTex.value = skyTextures.heavenGolden;
      }
      worldCurveUniforms.uInfernoMapMix.value = 0;
      worldCurveUniforms.uSunsetOrangeMix.value = 0.06;
      worldCurveUniforms.uNightDarknessMix.value = 0;
      worldCurveUniforms.uWindowEmissiveIntensity.value = 0;
      setNightStreetLightIntensity(0);
      setDaylightFactor(1.0);

      // Céu claro ensolarado de praia cartoon sem névoa alaranjada suja nem prédios urbanos
      fogColor.set('#8ce0ff');
      if (scene.fog) {
        scene.fog.color.copy(fogColor);
        if (scene.fog instanceof THREE.Fog) {
          scene.fog.near = 180;
          scene.fog.far = 420;
        } else if (scene.fog instanceof THREE.FogExp2) {
          scene.fog.density = 0.0011;
        }
      }
      worldCurveUniforms.uHorizonFogColor.value.copy(fogColor);
      worldCurveUniforms.uHorizonFogSkyTint.value.set('#d8f3ff');
      sunLight.color.set('#fff5d6');
      sunLight.intensity = 1.78;
      hemiLight.color.set('#e0f4ff');
      hemiLight.groundColor.set('#f5d89e');
      hemiLight.intensity = 1.24;
      rimLight.color.set('#ffe09e');
      rimLight.intensity = 0.92;

      corcovadoVista.visible = true;
      corcovadoVista.position.set(48.0, -0.4, -162.0);
      corcovadoVista.scale.setScalar(0.72);
      corcovadoVista.updateMatrix();
      corcovadoVista.updateMatrixWorld(true);
      cristoSilhouette.apply(corcovadoVista, 0.35);
      // Remove completamente prédios urbanos, halo do Cristo e disco solar elevado sobre a luz do portal
      if (cristoBloomHaloMesh) cristoBloomHaloMesh.visible = false;
      horizonSkylineGroup.visible = false;
      realisticSunGroup.visible = false;
      favelaVaultedCloudsMesh.visible = true;
    }

    dynamicSky.setCycleWeights(0.05, 0, elapsed);
    if (hardcoreBeachStage) {
      hardcoreBeachStage.group.visible = true;
      hardcoreBeachStage.group.position.set(0, 0, 0);
      hardcoreBeachStage.oceanBackdrop.group.position.set(0, 0, 0);
      hardcoreBeachStage.oceanBackdrop.update(elapsed, 0);
      hardcoreBeachStage.sandWind.update(elapsed, 0);
    }

    // Cronologia Cinematográfica da Praia:
    // 0.00 – 0.85s: Vista ampla distante da praia serena
    // 0.85 – 1.45s: Do nada abre o Portal da Luz sobre a praia (núcleo vermelho/preto + anel radiante)
    // 1.35 – 2.55s: Motoboy MONTADO NA MOTO sai em pulo diagonal cinematográfico para cima de lá de dentro
    // 2.15 – 5.25s: Portal pisca e vai se apagando lentamente em sincronia ("piscando se apagando lentamente")
    // 2.55 – 7.00s: Motoboy + moto empinada suspensos em câmera lenta épica no ar sobre o mar cartoon!
    const portalX = -5.2;
    const portalY = 4.55;
    const portalZ = -2.8;
    _portalWorldPos.set(portalX, portalY, portalZ);

    const openEnv = smooth01(0.85, 1.42, actClock);
    // Não se apaga de repente: ao fechar, pulsa e pisca suavemente até sumir perto de actClock=5.25s
    const mainClose = 1.0 - smooth01(2.25, 3.35, actClock);
    const slowFadeResidual = smooth01(2.60, 5.25, actClock);
    const residualFlicker = Math.max(0, 1.0 - slowFadeResidual) * (0.45 + 0.35 * Math.sin(actClock * 16.0) * Math.cos(actClock * 11.0));
    const portalScale01 = Math.max(0.045 * (1 - slowFadeResidual), openEnv * (mainClose * 0.90 + residualFlicker * 0.25));
    const portalMix = Math.max(0.055 * (1 - slowFadeResidual), portalScale01 * 1.12 + residualFlicker * 0.28);

    if (actClock >= 0.85 && !state.portalOpenPlayed) {
      state.portalOpenPlayed = true;
      sound.playSoulLiberationSfx?.();
      triggerCustomColorBurst(portalX, portalY, portalZ, 0xffffff, 0xfde047, 16);
    }
    if (actClock >= 2.15 && !state.portalClosePlayed) {
      state.portalClosePlayed = true;
      sound.playHardcoreSealImpactSfx?.();
      triggerCustomColorBurst(portalX, portalY, portalZ, 0x38bdf8, 0xffffff, 14);
    }

    // Zoom cinematográfico progressivo quando o Motoboy passa do portal + movimento heróico em câmera lenta
    const passPortalZoomU = smooth01(1.30, 2.85, actClock);
    const slowOrbitU = smooth01(2.20, actDuration - 0.3, actClock);
    _camTargetPos.set(
      THREE.MathUtils.lerp(18.5, 8.6, passPortalZoomU) - slowOrbitU * 3.2,
      THREE.MathUtils.lerp(6.4, 5.15, passPortalZoomU) + slowOrbitU * 0.45,
      THREE.MathUtils.lerp(24.5, 9.2, passPortalZoomU) - slowOrbitU * 3.8,
    );

    if (actClock >= 1.35) {
      if (!state.portalLeapPlayed) {
        state.portalLeapPlayed = true;
        state.walkerActive = true;
        sound.playCartoonDodgeSuccess?.();
        sound.playSoulLiberationSfx?.();
        triggerCustomColorBurst(portalX + 0.4, portalY + 0.3, portalZ, 0xfef08a, 0x38bdf8, 26);
      }

      const launchU = smooth01(1.35, 2.60, actClock);
      const slowTimeU = smooth01(2.40, actDuration, actClock);
      const combinedArcX = THREE.MathUtils.lerp(portalX, 1.65, launchU) + slowTimeU * 2.25;
      const combinedArcY =
        THREE.MathUtils.lerp(portalY - 0.15, 8.85, Math.pow(launchU, 0.72)) +
        Math.sin(slowTimeU * Math.PI * 0.78) * 1.42;
      const combinedArcZ = THREE.MathUtils.lerp(portalZ, -6.4, launchU) - slowTimeU * 1.45;

      state.walkerX = combinedArcX;
      state.walkerY = combinedArcY;
      state.walkerZ = combinedArcZ;

      const poseRate = actClock < 2.50 ? 1.0 : 0.14;
      state.walkerWalkClock += safeDt * poseRate;

      // Moto enfrenta localmente -Z -> atan2(-dx, -dz) alinha o guidão exatamente na diagonal (+X, -Z) de saída do portal!
      const facingTargetYaw = Math.atan2(-6.85, 3.6);
      state.walkerRotY = facingTargetYaw + slowTimeU * 0.18;

      if (cutsceneWalkerMotoboy) {
        cutsceneWalkerMotoboy.root.visible = false;
      }

      if (playerMotoInstance) {
        playerMotoInstance.root.visible = true;
        playerMotoInstance.setRiderVisible(true);
        playerMotoInstance.setRiderDamageFlash(0);
        playerMotoInstance.setRiderBurning(0);
        playerMotoInstance.setRiderThermalVision(0);
        playerMotoInstance.setPizzaBoxCount(0);
        playerMotoInstance.root.position.set(state.walkerX, state.walkerY, state.walkerZ);
        const bankRoll = THREE.MathUtils.lerp(-0.18, -0.05, slowTimeU);
        playerMotoInstance.root.rotation.set(0, state.walkerRotY, bankRoll);
        // +pitchAngle empina a roda dianteira (-Z sobe!) num salto épico de moto em câmera lenta!
        const aerialWheeliePitch = THREE.MathUtils.lerp(0.62, 0.28, slowTimeU);
        playerMotoInstance.update(
          safeDt * poseRate,
          28 * poseRate,
          THREE.MathUtils.lerp(-0.32, -0.1, slowTimeU),
          aerialWheeliePitch,
          undefined,
          0,
        );
      }

      exhaustInstanced.visible = true;
      updateBikeExhaustAndDirt(
        safeDt * poseRate,
        state.walkerX,
        state.walkerY,
        24 * poseRate,
        0,
        state.walkerRotY,
        0.5,
        true,
      );
    } else {
      if (playerMotoInstance) {
        playerMotoInstance.root.visible = false;
      }
      if (cutsceneWalkerMotoboy) {
        cutsceneWalkerMotoboy.setCutsceneCinematicPose('idle', 0, 0);
        cutsceneWalkerMotoboy.root.visible = false;
      }
      exhaustInstanced.visible = false;
    }

    if (state.walkerActive) {
      const lookTrackU = smooth01(1.32, 2.95, actClock);
      const heavenTiltU = smooth01(2.75, actDuration, actClock);
      _camLookTarget.set(
        THREE.MathUtils.lerp(-1.4, state.walkerX - 0.3, lookTrackU),
        THREE.MathUtils.lerp(4.2, state.walkerY + 0.85 + heavenTiltU * 1.45, lookTrackU),
        THREE.MathUtils.lerp(-12.5, state.walkerZ - 1.4, lookTrackU),
      );
    } else {
      _camLookTarget.set(-1.5, 4.0, -14.0);
    }

    if (!state.cameraSnappedAct2) {
      state.cameraSnappedAct2 = true;
      camera.position.copy(_camTargetPos);
      currentCamLook.copy(_camLookTarget);
    } else {
      camera.position.lerp(_camTargetPos, 1 - Math.exp(-safeDt * 4.1));
      currentCamLook.lerp(_camLookTarget, 1 - Math.exp(-safeDt * 4.8));
    }
    camera.up.set(0, 1, 0);
    camera.lookAt(currentCamLook);

    // Zoom de lente dramático na saída do portal (FOV 52° -> 33.5° -> 37° contemplando o Motoboy e as almas subindo)
    const portalBurstFovDip = smooth01(1.30, 2.55, actClock);
    const heavenPullFov = smooth01(2.85, actDuration, actClock);
    const targetFovAct2 =
      actClock < 1.30
        ? 52.0
        : THREE.MathUtils.lerp(52.0, 33.5, portalBurstFovDip) + heavenPullFov * 4.2;
    const nextFovAct2 = THREE.MathUtils.lerp(camera.fov, targetFovAct2, 1 - Math.exp(-safeDt * 4.5));
    if (Math.abs(camera.fov - nextFovAct2) > 0.02) {
      camera.fov = nextFovAct2;
      camera.updateProjectionMatrix();
    }

    // Portal da Luz com núcleo vermelho e preto + anéis 3D giroscópicos + reflexo na areia piscando lentamente
    hardcoreFinaleRig.updateExitLightAt(
      elapsed,
      portalMix > 0.005,
      portalX,
      portalY,
      portalZ,
      portalScale01 * 0.86,
      portalMix,
      camera.position,
      true,
      0.24,
    );
    // Remove o sol artificial sobreposto na luz do portal
    hardcoreFinaleRig.updateCristoBacklight(elapsed, false, 0, _cristoWorldPos, camera.position);
    // Várias almas salvas (mesmo fantasminha anjo cartoon das entregas, mais suave e em direções variadas)
    if (actClock >= 1.22) {
      hardcoreFinaleRig.updateHeavenSouls(
        'beach_portal_ascend',
        Math.max(0, actClock - 1.22),
        elapsed,
        0,
        _portalWorldPos,
        camera.position,
      );
    } else {
      hardcoreFinaleRig.updateHeavenSouls('hidden', 0, elapsed, 0);
    }
    hardcoreFinaleRig.updateBokehMotes(elapsed, true, 0.35 + slowOrbitU * 0.3, camera.position, camera.quaternion);
    hardcoreFinaleRig.updateClosingPortal(elapsed, false, 0, 0, 0, 0);
    hardcoreFinaleRig.updateLandingDust(0, false, 0, 0, 0);

    return {
      status: 'running',
      fadeLight01: state.fadeLight01,
      fadeBlack01: state.fadeBlack01,
      showSealTitle: false,
      evilSpeechVisible: false,
      evilSpeechAnchor: state.evilSpeechAnchor,
      finaleDialogueSpeaker: null,
      finaleDialogueBeat: 0,
    };
  }

  // =========================================================================
  // CONCLUSÃO LIMPA APÓS CÂMERA LENTA NO AR
  // (Mantém trilha épica da cutscene tocando até o jogador sair dos painéis finais/ranking!)
  // =========================================================================
  state.fadeLight01 = 0;
  state.fadeBlack01 = 1;
  state.evilSpeechVisible = false;
  state.finaleDialogueSpeaker = null;
  state.finaleDialogueBeat = 0;
  syncMusicStage('beach');
  hardcoreFinaleRig.updateExitLightAt(elapsed, false, 0, 0, 0, 0, 0);

  return {
    status: 'completed',
    fadeLight01: 0,
    fadeBlack01: 1,
    showSealTitle: false,
    evilSpeechVisible: false,
    evilSpeechAnchor: state.evilSpeechAnchor,
    finaleDialogueSpeaker: null,
    finaleDialogueBeat: 0,
  };
}
