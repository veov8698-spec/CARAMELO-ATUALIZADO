import React, { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  createMotoInstance,
  createSingleCartoonPizzaBoxMesh,
  type MotoInstance,
} from '../services/motoModelLoader';
import {
  createMotoboyInstance,
  type MotoboyCharacterId,
  type MotoboyInstance,
} from '../services/motoboyModelLoader';
import {
  buildHardcoreEndingFinaleRig,
} from '../game/hardcoreFinaleRig';
import {
  CristoSilhouetteHelper,
  HARDCORE_CUTSCENE_TOTAL_DURATION,
  createInitialHardcoreCutsceneState,
  stepHardcoreEndingCutscene,
  type HardcoreCutsceneStepResult,
  type HardcoreFinaleActId,
  type HardcoreFinaleDialogueBeat,
  type HardcoreFinaleDialogueSpeaker,
} from '../game/hardcoreCutsceneController';
import {
  buildImmunityShieldRig,
  buildRescueHelicopterRig,
} from '../game/rescueHelicopterRig';
import {
  createEmptyPowerInventory,
  createFreshUsedPowersInRun,
  getPowerActivationEligibility,
  type PowerInventoryMap,
  type PowerUpId,
  type UsedPowersInRunMap,
} from '../game/powersCatalog';
import {
  createCarameloInstance,
  isDiaboCarameloId,
  type CarameloInstance,
  type PlayMode,
} from '../services/carameloModelLoader';
import {
  createAnimatedAnimal,
  preloadAnimalsForMap,
  type AnimatedAnimalInstance,
} from '../services/animalModelLoader';
import { patchTransientFxState } from '../services/gameplayFxStore';
import {
  createTrafficVehiclePool,
  type PooledTrafficVehicle,
} from '../services/trafficVehicleLoader';
import { sound } from '../services/soundEffects';
import { API_BASE_URL } from '../services/apiService';
import {
  computeGentleDragReleaseTargetX,
  createContinuousDragState,
  stepContinuousDragState,
  type ContinuousDragState,
  type GameplayControlScheme,
} from '../game/controlScheme';
import {
  detectDevicePerformanceProfile,
  resolveAdaptiveRenderConfig,
  type AdaptiveRenderConfig,
} from '../services/devicePerformance';
import { performanceTelemetry } from '../services/performanceProfiler';
import {
  computeStaticObjectWorldSphere,
  evaluateHoldWheelieState,
  isIntroCameraFacingBackward,
  isWorldSphereVisibleInCamera,
  shouldCullAheadDuringIntro,
} from '../game/culling';
import {
  BEHIND_GAMEPLAY_CULL_Z,
  DEFAULT_WORLD_CURVE_Y,
  FOG_DISTANCE_FAR,
  FOG_DISTANCE_NEAR,
  HOUSE_VARIATIONS,
  LANE_INDICES,
  LANE_WIDTH,
  MAX_CULL_DISTANCE_FAVELA_Z,
  MAX_CULL_DISTANCE_HOUSE_Z,
  MAX_CULL_DISTANCE_PROP_Z,
  ROAD_PLAYABLE_HALF_WIDTH,
  WORLD_CURVE_START_Z,
  type LaneIndex,
  type PlayerState,
  createInitialPlayerState,
  computeFavelaFadeOpacity,
  computeHardcoreEndBlackoutMix,
  computeHouseHorizonFadeFactor,
  computeMountainVistaPlacement,
  computeObjectLodAndCulling,
  computeRoadTextureOffsetDelta,
  evaluateFavelaOcclusion,
  getCarameloEscapeGoalMeters,
  getHouseVariationByIndex,
  getInitialLivesForDifficulty,
  getPizzaMissionGoal,
  EASY_TUTORIAL_SEEN_STORAGE_KEY,
  getPostCutsceneTrafficGraceSeconds,
  getVehicleCollisionDamage,
  isDirectManholeJetCollision,
  isFirstTimeEasyTutorialEligible,
  laneToX,
  shiftLane,
  shouldTriggerManholeLensSplash,
  stepPlayerPhysicsInPlace,
  triggerJump,
  triggerRoll,
  triggerSingleTapJump,
  JUMP_BUFFER_MAX_SECONDS,
} from '../game/rules';
import { createPrewarmBotState, stepPrewarmBot, type PrewarmBotState } from '../game/prewarmBot';
import { getLanguage, localizeCrashOrEndReason } from '../i18n';
import {
  createBeachRoadBumpTexture,
  createBeachRoadTexture,
  createCopacabanaWaveSidewalkTexture,
  createInfernoCavernSkyTexture,
  createInfernoCrackedSidewalkTexture,
  createInfernoRoadTexture,
  createPainterlySkyTexture,
  createSidewalkTexture,
  createStreetRoadBumpTexture,
  createStreetRoadTexture,
  type SkyPreset,
} from '../game/textures';
import {
  createCashCoinInstancer,
  createStreetMotionInstancer,
  createWhiteBoneInstancer,
} from '../game/instancedPools';
import {
  freezeStaticSubtreeMatrices,
  stripHiddenCorridorFacesFromGeometry,
} from '../game/staticMeshBatcher';
import {
  type BirdRig,
  type CartoonBrawlFinaleRig,
  type CartoonManholeHazardRig,
  type CashDenomination,
  type DangerGroundStripRig,
  type FloatingHeadBanknoteRig,
  type HardcoreContinuousBeachStage,
  type InfernoFlankingVolcanoesController,
  type InfernoGhostCustomerRig,
  type LiberatedSoulAscensionRig,
  type PizzaDeliveryZoneRig,
  applyFavelaDistanceOpacity,
  applyGroupLodState,
  applyHouseDistanceOpacity,
  applyWorldCurvatureToMaterial,
  buildBeachSandAndOceanBackdrop,
  buildBeachfrontPropCluster,
  buildBrazilianHouse,
  buildBrazilianOrelhao,
  buildCarameloAttackIndicator,
  buildCartoonBrawlFinaleRig,
  buildCartoonHeartPickupMesh,
  buildCartoonMagnetPickupMesh,
  buildCartoonManholeHazard,
  buildCartoonMeatMesh,
  buildCinematicOceanHorizonSun,
  buildCoastalAirplaneFleet,
  buildCoastalCondominiumBuilding,
  buildCoastalHorizonCitySkyline,
  buildCoinMesh,
  buildCorcovadoAndCristoRedentor,
  buildDangerLaneGroundStrip,
  buildFloatingHeadBanknote,
  buildHardcoreContinuousBeachStage,
  buildHillsideFavelaCluster,
  buildHorizonCitySkyline,
  buildInfernalVehicleOverlayGroup,
  buildInfernoBurningRuinedHouseSlot,
  buildInfernoFlankingVolcanoes,
  buildInfernoFlyingCreatures,
  buildInfernoGhostCustomerGroup,
  buildInfernoHorizonExitPortal,
  buildInfernoUpsideDownCeilingMountains,
  buildLeftCoastalRetainingWallSegment,
  buildLiberatedSoulAscensionRig,
  buildNightSkyStarsAndAurora,
  buildPizzaDeliveryZoneRig,
  buildRealisticHorizonSun,
  buildRoadsideOutdoorBillboard,
  buildSparseSidewalkCarameloProp,
  buildStylizedRunner,
  buildTropicalBird,
  buildUtilityPoleWithWires,
  buildVaultedCloudCanopy,
  createCartoonSmokePuffGeometry,
  createDynamicSkyDomeMaterial,
  sampleRoadSurfaceTransform,
  setNightStreetLightIntensity,
  updateBeachKiteNode,
  updateInfernalVehicleEffects,
  updateInfernoFireTime,
  worldCurveUniforms,
} from '../game/builders';

const _manholeDropDummy = new THREE.Object3D();
const _manholeSpecMatTmp = new THREE.Matrix4();
const _manholeSpecLocalMat = new THREE.Matrix4().compose(
  new THREE.Vector3(-0.035, 0.04, 0.075),
  new THREE.Quaternion(),
  new THREE.Vector3(0.34, 0.34, 0.34),
);

import { BrasilWorld, forceHide, readBrasilSeed } from '../game/brasil/world';
import { getBrasilMap, type BrasilMapId } from '../game/brasil/maps';
import { SLOT_VARIANTS } from '../game/brasil/scenery';
import { buildCumulusLayer, type BrasilSky } from '../game/brasil/gfx';
import { brasilAmbience } from '../game/brasil/ambience';

export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';
export type BitePrecisionQuality = 'miss' | 'weak' | 'good' | 'perfect';
export type MapId = 'favela' | 'praia' | 'inferno' | BrasilMapId;

export interface HudSnapshot {
  score: number;
  bestScore: number;
  coins: number;
  distance: number;
  hp: number;
  maxHp: number;
  combo: number;
  speed: number;
  housesPassed: number;
  leftHouseId: number;
  leftHouseName: string;
  rightHouseId: number;
  rightHouseName: string;
  bonesCollected?: number;
  stamina?: number;
  meatBoostActive?: boolean;
  biteReady?: boolean;
  biteCooldownRatio?: number;
  targetMotoboyHp?: number;
  targetMotoboyMaxHp?: number;
  motoboysDefeated?: number;
  carameloAttackWarning?: boolean;
  bitePrecisionActive?: boolean;
  bitePrecisionMarker?: number;
  biteLastResult?: {
    quality: BitePrecisionQuality;
    nonce: number;
    variant?: 'snap_bite' | 'spin_whip' | 'alpha_pounce';
  } | null;
  brawlFinaleActive?: boolean;
  dodgeSuccessNonce?: number;
  playerScreenPos?: { x: number; y: number };
  pickupComboCount?: number;
  pickupComboNonce?: number;
  pickupComboTimeRatio?: number;
  pickupComboCooldownRatio?: number;
  comboBreakEvent?: {
    brokenCombo: number;
    nonce: number;
    mode: 'moto' | 'caramelo';
  } | null;
  pizzasLeft?: number;
  pizzasDelivered?: number;
  pizzaMissionGoal?: number;
  inDeliveryZone?: boolean;
  deliveryZoneSide?: 'left' | 'right' | null;
  lastPizzaDeliveredNonce?: number;
  pizzaChallengeActive?: boolean;
  pizzaChallengeMarker?: number;
  pizzaChallengeResult?: {
    success: boolean;
    nonce: number;
  } | null;
  tutorialPhase?: 'none' | 'approaching' | 'slowmo' | 'complete';
  tutorialBannerText?: string | null;
  wheelieBalanceRatio?: number;
  missionVictorySequenceActive?: boolean;
  hardcoreFinaleAct?: HardcoreFinaleActId | null;
  hardcoreFadeLight01?: number;
  hardcoreFadeBlack01?: number;
  isIntroCutscene?: boolean;
  hardcoreSealTitleVisible?: boolean;
  hardcoreEvilSpeechVisible?: boolean;
  hardcoreEvilSpeechAnchor?: { xPct: number; yPct: number };
  hardcoreFinaleDialogueSpeaker?: HardcoreFinaleDialogueSpeaker;
  hardcoreFinaleDialogueBeat?: HardcoreFinaleDialogueBeat;
  soulsSaved?: number;
  introCutsceneActive?: boolean;
  soulLiberatedNonce?: number;
  damageScreenFlashNonce?: number;
  headlightGlareIntensity?: number;
  daylightFactor?: number;
  motoboyCurbWobbleRatio?: number;
  motoboyCurbFallen?: boolean;
  motoboyScreenPos?: { x: number; y: number; visible: boolean };
  motoboyEscapeProgress?: number;
  motoboyEscapeMeters?: number;
  motoboyEscapeGoalMeters?: number;
  vehicleHitsTaken?: number;
  dogBitesTaken?: number;
  matchDurationSec?: number;
  magnetActive?: boolean;
  magnetTimeLeft?: number;
  magnetTimeRatio?: number;
  magnetPickupNonce?: number;
  immunityActive?: boolean;
  immunityTimeLeft?: number;
  immunityTimeRatio?: number;
  helicopterActive?: boolean;
  helicopterStage?: string;
  helicopterTimeLeft?: number;
  helicopterTimeRatio?: number;
  usedPowersInRun?: UsedPowersInRunMap;
  powersUsedInRunCount?: number;
  reviveRebirthActive?: boolean;
  reviveRebirthNonce?: number;
  revivesUsedInRun?: number;
  maxPickupCombo?: number;
  perfectBitesCount?: number;
}

export type GraphicsQualityPreset = 'low' | 'medium' | 'high' | 'ultra';
export type RenderDistancePreset = 'low' | 'medium' | 'high';
export type GameDifficulty = 'easy' | 'medium' | 'hard' | 'extreme' | 'infinite';

interface RunnerCanvasProps {
  phase: GamePhase;
  mapId?: MapId;
  skyPreset: SkyPreset;
  inspectedHouseId: number | null;
  runNonce: number;
  menuSessionNonce?: number;
  equippedMotoId?: string;
  equippedMotoboyId?: MotoboyCharacterId;
  equippedCarameloId?: string;
  playMode?: PlayMode;
  graphicsPreset?: GraphicsQualityPreset;
  renderDistance?: RenderDistancePreset;
  fpsLimit?: number;
  difficulty?: GameDifficulty;
  controlScheme?: GameplayControlScheme;
  invertTouch?: boolean;
  devGodMode?: boolean;
  suspendRender?: boolean;
  powerInventory?: PowerInventoryMap;
  onPowerConsumed?: (powerId: PowerUpId) => void;
  onHudUpdate: (hud: HudSnapshot) => void;
  onCashCollected?: (amount: number, denomination: CashDenomination) => void;
  onBoneCollected?: (rewardAmount: number, kind: 'bone' | 'meat' | 'bite') => void;
  onWaterJetSplash?: (intensity: number) => void;
  onVehiclePassBlur?: (side: 'left' | 'right', intensity: number) => void;
  onGameOver: (finalHud: HudSnapshot, crashReason?: string) => void;
  onSceneReady?: () => void;
  onInitialLoadProgress?: (progressPct: number) => void;
  onIntroCutsceneChange?: (active: boolean) => void;
  prewarmRequestNonce?: number;
  onPrewarmProgress?: (progressPct: number, done: boolean) => void;
  controlTriggerRef: React.MutableRefObject<{
    left: () => void;
    right: () => void;
    jump: () => void;
    roll: () => void;
    wheelie?: () => void;
    bite?: () => void;
    throwPizza?: () => void;
    activatePower?: (powerId: PowerUpId) => boolean;
    deliverFortyPizzas?: () => { remainingPizzas: number; triggeredFinale: boolean };
    setHoldLeft?: (down: boolean) => void;
    setHoldRight?: (down: boolean) => void;
    setHoldWheelie?: (down: boolean) => void;
    setHoldJump?: (down: boolean) => void;
  } | null>;
}

const HOUSE_SLOT_STEP_Z = 15.6; // Generous spacing so each house + 2-story brick construction lot breathes
const NUM_HOUSE_PAIRS = 10; // Covers z = +14.5m (behind camera) to -141.5m (156.0m loop cycle)
const POLE_STEP_Z = 31.2; // Item 9: Reduz a quantidade de postes pela metade (1 par a cada 2 casas = 31.2m) evitando repetição excessiva!
const NUM_POLE_PAIRS = 5; // Exact 156.0m loop cycle matching NUM_HOUSE_PAIRS * HOUSE_SLOT_STEP_Z (5 * 31.2m = 156.0m)
const ORELHAO_STEP_Z = 78.0; // Sparse spacing so Orelhões appear only occasionally ("remova alguns orelhoes, deixe apenas algumas vezes aparecendo")
const NUM_ORELHAO_PAIRS = 2; // Exact 156.0m loop cycle (2 * 78.0m)
const BILLBOARD_STEP_Z = 31.2; // Exact 2 * HOUSE_SLOT_STEP_Z so billboards always stay locked in the open inter-house gaps!
const NUM_BILLBOARD_PAIRS = 5; // Exact 156.0m loop cycle (5 * 31.2m = 10 * 15.6m) so billboards never drift into houses!
const FAVELA_STEP_Z = 18.0;
const NUM_FAVELA_PAIRS = 8; // Covers z = +14.5m to -130m so favelas never disappear while visible on screen!
const STREET_MOTION_STEP_Z = 11.0;
const NUM_STREET_MOTION_ROWS = 12; // Reflector stud rows covering camera frustum to horizon

export const RunnerCanvas: React.FC<RunnerCanvasProps> = React.memo(({
  phase,
  mapId = 'favela',
  skyPreset,
  inspectedHouseId,
  runNonce,
  menuSessionNonce = 0,
  equippedMotoId,
  equippedMotoboyId = 'motoboy_1',
  equippedCarameloId = 'caramelo_default',
  playMode = 'moto',
  graphicsPreset = 'high',
  renderDistance = 'high',
  fpsLimit = 0,
  difficulty = 'medium',
  controlScheme = 'drag',
  invertTouch = false,
  devGodMode = false,
  suspendRender = false,
  powerInventory,
  onPowerConsumed,
  onHudUpdate,
  onCashCollected,
  onBoneCollected,
  onWaterJetSplash,
  onVehiclePassBlur,
  onGameOver,
  onSceneReady,
  onInitialLoadProgress,
  onIntroCutsceneChange,
  prewarmRequestNonce = 0,
  onPrewarmProgress,
  controlTriggerRef,
}) => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const lensFlareLayerRef = useRef<HTMLDivElement | null>(null);
  const lensFlareGhostsRef = useRef<(HTMLDivElement | null)[]>([
    null,
    null,
    null,
    null,
    null,
    null,
  ]);
  const phaseRef = useRef<GamePhase>(phase);
  const skyPresetRef = useRef<SkyPreset>(skyPreset);
  const inspectedHouseRef = useRef<number | null>(inspectedHouseId);
  const onHudUpdateRef = useRef(onHudUpdate);
  const onCashCollectedRef = useRef(onCashCollected);
  const onBoneCollectedRef = useRef(onBoneCollected);
  const onWaterJetSplashRef = useRef(onWaterJetSplash);
  const onVehiclePassBlurRef = useRef(onVehiclePassBlur);
  const onGameOverRef = useRef(onGameOver);
  const onSceneReadyRef = useRef(onSceneReady);
  const onInitialLoadProgressRef = useRef(onInitialLoadProgress);
  const onIntroCutsceneChangeRef = useRef(onIntroCutsceneChange);
  const onPrewarmProgressRef = useRef(onPrewarmProgress);
  const startPrewarmRef = useRef<(() => void) | null>(null);
  const prewarmRequestNonceRef = useRef(prewarmRequestNonce);
  const lastStartedPrewarmNonceRef = useRef(0);
  const bestScoreRef = useRef<number>(0);
  const equippedMotoRef = useRef<string | undefined>(equippedMotoId);
  const equippedMotoboyRef = useRef<MotoboyCharacterId>(equippedMotoboyId);
  const equippedCarameloRef = useRef<string>(equippedCarameloId);
  const playModeRef = useRef<PlayMode>(playMode);
  const graphicsPresetRef = useRef<GraphicsQualityPreset>(graphicsPreset);
  const renderDistanceRef = useRef<RenderDistancePreset>(renderDistance);
  const fpsLimitRef = useRef<number>(fpsLimit);
  const difficultyRef = useRef<GameDifficulty>(difficulty);
  const controlSchemeRef = useRef<GameplayControlScheme>(controlScheme);
  const invertTouchRef = useRef<boolean>(invertTouch);
  const devGodModeRef = useRef<boolean>(devGodMode);
  const suspendRenderRef = useRef<boolean>(suspendRender);
  const powerInventoryRef = useRef<PowerInventoryMap>(powerInventory ?? createEmptyPowerInventory());
  const onPowerConsumedRef = useRef(onPowerConsumed);
  const menuSessionNonceRef = useRef<number>(menuSessionNonce);
  const resumeTickRef = useRef<(() => void) | null>(null);

  phaseRef.current = phase;
  skyPresetRef.current = skyPreset;
  inspectedHouseRef.current = inspectedHouseId;
  onHudUpdateRef.current = onHudUpdate;
  onPowerConsumedRef.current = onPowerConsumed;
  menuSessionNonceRef.current = menuSessionNonce;
  powerInventoryRef.current = powerInventory ?? createEmptyPowerInventory();
  onCashCollectedRef.current = onCashCollected;
  onBoneCollectedRef.current = onBoneCollected;
  onWaterJetSplashRef.current = onWaterJetSplash;
  onVehiclePassBlurRef.current = onVehiclePassBlur;
  onGameOverRef.current = onGameOver;
  onSceneReadyRef.current = onSceneReady;
  onInitialLoadProgressRef.current = onInitialLoadProgress;
  onIntroCutsceneChangeRef.current = onIntroCutsceneChange;
  onPrewarmProgressRef.current = onPrewarmProgress;
  prewarmRequestNonceRef.current = prewarmRequestNonce;
  equippedMotoRef.current = equippedMotoId;
  equippedMotoboyRef.current = equippedMotoboyId;
  equippedCarameloRef.current = equippedCarameloId;
  playModeRef.current = playMode;
  graphicsPresetRef.current = graphicsPreset;
  renderDistanceRef.current = renderDistance;
  fpsLimitRef.current = fpsLimit;
  difficultyRef.current = difficulty;
  controlSchemeRef.current = controlScheme;
  invertTouchRef.current = invertTouch;
  devGodModeRef.current = devGodMode;
  suspendRenderRef.current = suspendRender;

  useEffect(() => {
    if (!suspendRender) {
      resumeTickRef.current?.();
    }
  }, [suspendRender]);

  const resetRunRef = useRef<(() => void) | null>(null);
  const updateSkyRef = useRef<((preset: SkyPreset) => void) | null>(null);
  const updateMotoRef = useRef<((id: string) => void) | null>(null);
  const updateMotoboyRef = useRef<((id: MotoboyCharacterId) => void) | null>(null);
  const updateCarameloRef = useRef<((id: string) => void) | null>(null);
  const updateGraphicsRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    if (resetRunRef.current && runNonce > 0) {
      resetRunRef.current();
    }
  }, [runNonce]);

  useEffect(() => {
    if (startPrewarmRef.current && prewarmRequestNonce > 0) {
      startPrewarmRef.current();
    }
  }, [prewarmRequestNonce]);

  useEffect(() => {
    sound.setPlayerPlayMode(playMode);
    if (resetRunRef.current) {
      resetRunRef.current();
    }
  }, [playMode]);

  useEffect(() => {
    if (updateSkyRef.current) {
      updateSkyRef.current(skyPreset);
    }
  }, [skyPreset]);

  useEffect(() => {
    if (updateMotoRef.current && equippedMotoId) {
      updateMotoRef.current(equippedMotoId);
    }
  }, [equippedMotoId]);

  useEffect(() => {
    if (updateMotoboyRef.current && equippedMotoboyId) {
      updateMotoboyRef.current(equippedMotoboyId);
    }
  }, [equippedMotoboyId]);

  useEffect(() => {
    if (updateCarameloRef.current) {
      updateCarameloRef.current(equippedCarameloId || 'caramelo_default');
    }
  }, [equippedCarameloId, difficulty, playMode]);

  useEffect(() => {
    if (updateGraphicsRef.current) {
      updateGraphicsRef.current();
    }
  }, [graphicsPreset, renderDistance, fpsLimit]);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    // 1. Hardware, Browser Engine & WebGL Profile (cached once per session for Safari, Firefox, Android WebView & Desktop)
    const deviceProfile = detectDevicePerformanceProfile();
    const isSoftwareGl = deviceProfile.isSoftwareGl;
    const isFirefoxEngine = deviceProfile.engine === 'firefox';
    const initialAdaptiveConfig = resolveAdaptiveRenderConfig(
      graphicsPresetRef.current,
      renderDistanceRef.current,
      deviceProfile,
    );

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl && !deviceProfile.isMobile && graphicsPresetRef.current !== 'low',
      powerPreference: 'high-performance',
      stencil: false,
    });
    renderer.debug.checkShaderErrors = import.meta.env.DEV;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;
    renderer.setPixelRatio(isSoftwareGl ? 1 : initialAdaptiveConfig.maxPixelRatio);
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type =
      deviceProfile.isMobile ||
      deviceProfile.engine === 'safari' ||
      deviceProfile.engine === 'ios_webkit' ||
      isFirefoxEngine
        ? THREE.PCFShadowMap
        : THREE.PCFSoftShadowMap;

    const initW = Math.max(2, container.clientWidth || window.innerWidth);
    const initH = Math.max(2, container.clientHeight || window.innerHeight);
    renderer.setSize(initW, initH, false);
    renderer.domElement.style.width = '100%';
    renderer.domElement.style.height = '100%';
    renderer.domElement.style.display = 'block';
    renderer.domElement.dataset.testid = 'runner-canvas';
    container.innerHTML = '';
    container.appendChild(renderer.domElement);
    performanceTelemetry.attachRenderer(renderer);

    const maxAniso = Math.max(
      1,
      Math.min(
        renderer.capabilities.getMaxAnisotropy() || 1,
        initialAdaptiveConfig.maxAnisotropyCap,
      ),
    );

    // 2. Scene, Studio Environment & Clean Atmospheric Horizon Fog
    const scene = new THREE.Scene();
    performanceTelemetry.attachScene(scene);
    let cachedEnvironmentTexture: THREE.Texture | null = null;
    scene.environment = null;

    const fogColor = new THREE.Color('#F7C8A0');
    scene.background = fogColor;
    scene.fog = new THREE.Fog(fogColor, FOG_DISTANCE_NEAR, FOG_DISTANCE_FAR);

    const camera = new THREE.PerspectiveCamera(68, initW / initH, 0.35, 620);
    const getAspectBaseFov = () => {
      const aspect = camera.aspect || initW / Math.max(1, initH);
      return aspect < 0.72 ? 70 : aspect < 1.0 ? 69 : 68;
    };
    camera.fov = getAspectBaseFov();
    camera.updateProjectionMatrix();
    camera.position.set(0, 2.75, 5.55);
    camera.lookAt(0, 2.1, -36);
    scene.add(camera);

    // Pré-carrega modelos 3D animados de animais (Jacaré, Araras 1 & 2, Abutre, Lagarto)
    preloadAnimalsForMap(mapId);

    // Lagarto 3D cômico montado no vidro da câmera (barriga virada para os espectadores, olha e pula pro mato!)
    const cameraLizardRig = new THREE.Group();
    cameraLizardRig.name = 'CameraLizardAmbushRig';
    cameraLizardRig.visible = false;
    const camLizardFillLight = new THREE.PointLight(0xfff4d6, 0.9, 4.2);
    camLizardFillLight.position.set(0.35, 0.45, -0.5);
    cameraLizardRig.add(camLizardFillLight);
    camera.add(cameraLizardRig);

    let cameraLizardAnim: AnimatedAnimalInstance | null = null;
    let lizardAmbushActive = false;
    let lizardAmbushClock = 0;
    let lizardPhaseClip: 'walk' | 'idle' | 'atac' | '' = '';
    let lizardExitDir = 1;
    let leafSplashTimeoutId = 0;
    const LIZARD_SHOW_DURATION = 3.45;

    if (mapId === 'amazonia') {
      void createAnimatedAnimal('lizard', { curved: false, scale: 0.92 }).then((anim) => {
        if (!anim || isDisposed) {
          anim?.dispose();
          return;
        }
        cameraLizardAnim = anim;
        anim.root.position.set(0, 0, 0);
        cameraLizardRig.add(anim.root);
      });
    }

    const triggerLeafAmbushWithLizard = (intensity = 1.0) => {
      if (leafSplashTimeoutId) {
        window.clearTimeout(leafSplashTimeoutId);
      }
      patchTransientFxState({
        leafSplash: { id: Date.now() + Math.random(), intensity },
      });
      leafSplashTimeoutId = window.setTimeout(() => {
        leafSplashTimeoutId = 0;
        patchTransientFxState({ leafSplash: null });
      }, 3450);

      if (cameraLizardAnim && !lizardAmbushActive) {
        lizardAmbushActive = true;
        lizardAmbushClock = 0;
        lizardPhaseClip = 'walk';
        lizardExitDir = Math.random() < 0.5 ? -1 : 1;
        cameraLizardAnim.playClip('walk', { timeScale: 1.35, fade: 0.08 });
        cameraLizardRig.visible = inspectedHouseRef.current === null;
      }
    };

    // Araras 3D cinematográficas na cutscene do Caramelo e sobrevoos periódicos na Amazônia / Praias
    const macawGroup = new THREE.Group();
    macawGroup.name = 'CinematicMacaws3D';
    macawGroup.visible = false;
    scene.add(macawGroup);
    const macawInstances: AnimatedAnimalInstance[] = [];
    const showMacawsOnMap =
      mapId === 'amazonia' || mapId === 'praia' || mapId === 'floripa' || mapId === 'pantanal' || mapId === 'favela';
    if (showMacawsOnMap) {
      void Promise.all([
        createAnimatedAnimal('parrot1', { curved: false, scale: 1.25 }),
        createAnimatedAnimal('parrot2', { curved: false, scale: 1.15 }),
      ]).then(([p1, p2]) => {
        if (isDisposed) {
          p1?.dispose();
          p2?.dispose();
          return;
        }
        if (p1) {
          p1.playClip('fly', { timeScale: 1.25 });
          macawInstances.push(p1);
          macawGroup.add(p1.root);
        }
        if (p2) {
          p2.playClip('fly', { timeScale: 1.18 }) || p2.playClip('idle');
          macawInstances.push(p2);
          macawGroup.add(p2.root);
        }
      });
    }
    let beachMacawFlybyActive = false;
    let beachMacawFlybyClock = 0;
    let beachMacawFlybyDir = 1;
    let beachMacawNextTimer = mapId === 'amazonia' ? 3.5 : 8.5;
    let introMacawCryPlayed = false;

    // 3. Iluminação Solar Direcional Equilibrada c/ Sombras Projetadas Limpas & Sem Flicker (Item 9 & Item 10)
    const hemiLight = new THREE.HemisphereLight(0xfff8eb, 0x4d7c0f, 1.05);
    hemiLight.position.set(0, 50, 0);
    scene.add(hemiLight);

    const sunLight = new THREE.DirectionalLight(0xfffaf0, 1.42);
    sunLight.position.set(-22, 62, -52);
    sunLight.target.position.set(0, 0, -18);
    sunLight.castShadow = !isSoftwareGl;
    sunLight.shadow.mapSize.set(1024, 1024);
    sunLight.shadow.camera.near = 12;
    sunLight.shadow.camera.far = 132;
    sunLight.shadow.camera.left = -13.5;
    sunLight.shadow.camera.right = 13.5;
    sunLight.shadow.camera.top = 26;
    sunLight.shadow.camera.bottom = -11;
    sunLight.shadow.bias = -0.00038;
    sunLight.shadow.normalBias = 0.026;
    sunLight.shadow.radius = 2.0;
    scene.add(sunLight);
    scene.add(sunLight.target);

    const rimLight = new THREE.DirectionalLight(0xfffbeb, 0.52);
    rimLight.position.set(14, 18, 22);
    scene.add(rimLight);

    const isPraia = mapId === 'praia';
    const isInferno = mapId === 'inferno' || difficultyRef.current === 'extreme';
    // BRASIL WORLD: 9 mapas regionais procedurais (Copacabana = mapa 'praia' original)
    const brasilCfg = isInferno ? null : getBrasilMap(mapId);
    const isBrasil = !!brasilCfg;
    const brasilWorld: BrasilWorld | null = brasilCfg ? new BrasilWorld(brasilCfg, readBrasilSeed(brasilCfg.seed)) : null;
    let brasilSlowTimer = 0;
    let brasilSlowFactor = 1.0;
    let oldCloudLayer: BrasilSky | null = null;
    worldCurveUniforms.uLadeiraSlope.value = isPraia ? 1.0 : 0.0;
    worldCurveUniforms.uInfernoMapMix.value = isInferno ? 1.0 : 0.0;

    // 4. Domo de Céu Dinâmico 360° + Sol Cinematográfico + Estrelas Cintilantes, Lua & Aurora Boreal!
    const skyGeo = new THREE.SphereGeometry(250, 32, 20);
    const infernoSkyTex = isInferno ? createInfernoCavernSkyTexture() : null;
    const beachDaySkyTex = createPainterlySkyTexture('tropical_morning');
    const goldenHeavenSkyTex = createPainterlySkyTexture('sunset_dramatic');
    const daySkyTex = isInferno ? infernoSkyTex! : beachDaySkyTex;
    const sunsetSkyTex = goldenHeavenSkyTex;
    const dynamicSky = createDynamicSkyDomeMaterial(daySkyTex, sunsetSkyTex);
    const skyDome = new THREE.Mesh(skyGeo, dynamicSky.material);
    skyDome.position.set(0, -10, -45);
    scene.add(skyDome);

    const realisticSun = buildRealisticHorizonSun(isPraia);
    realisticSun.group.visible = !isInferno;
    scene.add(realisticSun.group);

    let airplaneFleet: ReturnType<typeof buildCoastalAirplaneFleet> | null = null;
    const favelaVaultedClouds = buildVaultedCloudCanopy();
    favelaVaultedClouds.mesh.visible = !isInferno;
    scene.add(favelaVaultedClouds.mesh);

    if (isPraia) {
      airplaneFleet = buildCoastalAirplaneFleet(maxAniso);
      scene.add(airplaneFleet.group);
    }

    const nightStarsAndAurora = buildNightSkyStarsAndAurora();
    nightStarsAndAurora.group.visible = !isInferno;
    scene.add(nightStarsAndAurora.group);
    if (brasilWorld) {
      [skyDome, realisticSun.group, favelaVaultedClouds.mesh, nightStarsAndAurora.group].forEach(forceHide);
      brasilWorld.attach(scene);
    } else if (!isInferno) {
      // Céu realista: nuvens cúmulos volumosas sobre o domo dos mapas originais
      oldCloudLayer = buildCumulusLayer(0.9, isPraia ? 0.05 : 0.12, 4711);
      scene.add(oldCloudLayer.group);
      forceHide(favelaVaultedClouds.mesh);
    }

    // Elementos Exclusivos do Mapa INFERNO (Nuvens Carmesim + Meteoros + Vulcões + Portal de Saída + Criaturas Voadoras)
    const infernoCeilingMountains = isInferno ? buildInfernoUpsideDownCeilingMountains() : null;
    const infernoFlankingVolcanoes = isInferno ? buildInfernoFlankingVolcanoes() : null;
    const infernoHorizonExitPortal = isInferno ? buildInfernoHorizonExitPortal() : null;
    const infernoFlyingCreatures = isInferno ? buildInfernoFlyingCreatures() : null;
    if (infernoCeilingMountains) scene.add(infernoCeilingMountains.group);
    if (infernoFlankingVolcanoes) scene.add(infernoFlankingVolcanoes.group);
    if (infernoHorizonExitPortal) scene.add(infernoHorizonExitPortal.group);
    if (infernoFlyingCreatures) scene.add(infernoFlyingCreatures.group);
    const hardcoreFinaleRig = isInferno ? buildHardcoreEndingFinaleRig() : null;
    if (hardcoreFinaleRig) scene.add(hardcoreFinaleRig.root);
    if (isInferno && playModeRef.current === 'moto') {
      sound.preloadHardcoreFinaleAudio();
    }
    const meteorFlashLight = isInferno ? new THREE.PointLight(0xff2600, 0, 62, 1.35) : null;
    if (meteorFlashLight) scene.add(meteorFlashLight);
    const cristoSilhouette = new CristoSilhouetteHelper();

    // Estado dinâmico do escalonamento gráfico (Low -> Ultra mantendo beleza + alta performance!)
    let activeCullScale = 1.0;
    let activeSunQuality = 0.85;
    let activeMaxTraffic = 8;
    let showAtmosphericParticles = true;
    let showContactShadows = true;
    let baseTargetPixelRatio = 1.5;
    let cutsceneBoostActive = false;

    // Fase contínua do Ciclo Dia -> Pôr do Sol -> Noite Estrelada c/ Aurora Boreal (0.0 .. 1.0)
    const presetToCyclePhase = (preset: SkyPreset): number => {
      if (isPraia && preset === 'sunset_dramatic') return 0.04; // Na Praia, começa durante o dia ensolarado!
      if (preset === 'tropical_morning') return 0.04; // Dia Tropical Aberto
      if (preset === 'sunset_dramatic') return 0.14; // Fim de Tarde Dourado e Azul (sem céu vermelho!)
      return 0.5; // Noite Estrelada com Aurora Boreal
    };
    let dayNightCycleProgress = isPraia ? 0.04 : presetToCyclePhase(skyPresetRef.current);
    let currentDaylightFactor = isInferno ? 0.0 : 1.0;
    let currentNightMix = isInferno ? 0.85 : 0.0;
    let cristoBloomHaloMesh: THREE.Mesh | null = null;

    // Cores pré-alocadas do ciclo Dia/Noite (Zero GC Alloc por frame — modos normais jamais ficam com céu vermelho!)
    const _fogDay = new THREE.Color('#BAE6FD');
    const _fogSunset = new THREE.Color('#DCEEFF');
    const _fogNight = new THREE.Color('#0B1736');
    const _sunColDay = new THREE.Color('#FFFFFF');
    const _sunColSunset = new THREE.Color('#FFE8B0');
    const _sunColNight = new THREE.Color('#7DD3FC');
    const _hemiSkyDay = new THREE.Color('#E0F2FE');
    const _hemiSkySunset = new THREE.Color('#FDE68A');
    const _hemiSkyNight = new THREE.Color('#2DD4BF');
    const _hemiGndDay = new THREE.Color('#4D7C0F');
    const _hemiGndNight = new THREE.Color('#1E1B4B');
    const _rimDay = new THREE.Color('#FFFBEB');
    const _rimNight = new THREE.Color('#34D399');
    const _skyTintDay = new THREE.Color('#FFF7ED');
    const _skyTintNight = new THREE.Color('#132A4A');

    const _infernoBlackoutCol = new THREE.Color('#090306');
    let infernoEndBlackoutMix = 0;
    let infernoEndProgressMix = 0;
    let hardcoreHeavenMix = 0;

    const applyDayNightAtmosphere = (
      elapsed: number,
      dt: number,
      playerSpeed: number,
      isRunning: boolean,
    ) => {
      if (isInferno) {
        const heaven = THREE.MathUtils.clamp(hardcoreHeavenMix, 0, 1);
        const blackout = THREE.MathUtils.clamp(infernoEndBlackoutMix, 0, 1) * (1.0 - heaven);
        const lightKeep = 1.0 - blackout;
        currentDaylightFactor = heaven;
        currentNightMix = Math.min(1.0, (0.9 + blackout * 0.1) * (1.0 - heaven));
        dynamicSky.setCycleWeights(
          heaven * 0.12,
          THREE.MathUtils.lerp(blackout * 0.85, 0.0, heaven),
          elapsed,
        );
        setNightStreetLightIntensity(0.95 * Math.pow(lightKeep, 1.35) * (1.0 - heaven));
        worldCurveUniforms.uSunsetOrangeMix.value = THREE.MathUtils.lerp(
          0.72 * (1.0 - blackout * 0.78),
          0.18,
          heaven,
        );
        worldCurveUniforms.uNightDarknessMix.value = blackout * 0.88 * (1.0 - heaven);
        worldCurveUniforms.uWindowEmissiveIntensity.value =
          1.45 * (1.0 - blackout * 0.96) * (1.0 - heaven);
        fogColor
          .set('#D92818')
          .lerp(_infernoBlackoutCol, blackout * 0.94)
          .lerp(_fogDay, heaven);
        scene.background = fogColor;
        if (scene.fog instanceof THREE.Fog) {
          scene.fog.color.copy(fogColor);
        }
        worldCurveUniforms.uHorizonFogColor.value.copy(fogColor);
        worldCurveUniforms.uHorizonFogSkyTint.value
          .set('#FF5E1A')
          .lerp(_infernoBlackoutCol, blackout * 0.92)
          .lerp(_skyTintDay, heaven);
        sunLight.color.set('#FF6B2B').lerp(_sunColDay, heaven);
        sunLight.intensity = THREE.MathUtils.lerp(
          (1.38 + Math.sin(elapsed * 5.2) * 0.12) * Math.pow(lightKeep, 1.4),
          1.62,
          heaven,
        );
        sunLight.position.set(0, 52, -74);
        hemiLight.color.set('#FF4518').lerp(_hemiSkyDay, heaven);
        hemiLight.groundColor.set('#280603').lerp(_hemiGndDay, heaven);
        hemiLight.intensity = THREE.MathUtils.lerp(1.12 * (1.0 - blackout * 0.86), 1.18, heaven);
        rimLight.color.set('#FFB703').lerp(_rimDay, heaven);
        rimLight.intensity = THREE.MathUtils.lerp(0.92 * (1.0 - blackout * 0.82), 0.72, heaven);
        if (infernoCeilingMountains?.group.visible) infernoCeilingMountains.update(elapsed);
        if (infernoFlankingVolcanoes?.group.visible) infernoFlankingVolcanoes.update(elapsed);
        if (infernoHorizonExitPortal?.group.visible) infernoHorizonExitPortal.update(elapsed, blackout, infernoEndProgressMix);
        if (infernoFlyingCreatures?.group.visible) infernoFlyingCreatures.update(elapsed);
        updateInfernoFireTime(elapsed);
        return;
      }

      const solarCos = Math.cos(dayNightCycleProgress * Math.PI * 2);
      // Item 1: Separação estrita entre Sol e Lua — o Sol desaparece 100% antes da noite e a Lua só surge no período noturno!
      const sunVisibility = THREE.MathUtils.smoothstep(solarCos, 0.03, 0.44);
      const nightMix = THREE.MathUtils.smoothstep(-solarCos, 0.03, 0.44);
      const twilightBell = Math.exp(-Math.pow((Math.abs(solarCos) - 0.08) / 0.34, 2.0));
      const sunsetMix = THREE.MathUtils.clamp(twilightBell * (1.0 - nightMix * 0.72), 0, 1);
      currentDaylightFactor = THREE.MathUtils.clamp(1.0 - nightMix, 0, 1);
      currentNightMix = nightMix;
      if (cristoBloomHaloMesh) {
        const bloomStrength = THREE.MathUtils.clamp(sunVisibility * 0.95 + sunsetMix * 0.55, 0, 1);
        cristoBloomHaloMesh.visible = bloomStrength > 0.05;
        const haloMat = cristoBloomHaloMesh.material as THREE.MeshBasicMaterial;
        if (haloMat) {
          haloMat.opacity = bloomStrength * (0.36 + Math.sin(elapsed * 2.1) * 0.06);
        }
      }

      dynamicSky.setCycleWeights(sunsetMix, nightMix, elapsed);
      if (realisticSun.group.visible) realisticSun.update(elapsed, activeSunQuality, sunVisibility, sunsetMix);
      if (favelaVaultedClouds.mesh.visible) favelaVaultedClouds.update(elapsed, sunsetMix, nightMix);
      if (nightStarsAndAurora.group.visible) nightStarsAndAurora.update(elapsed, nightMix, activeSunQuality);
      setNightStreetLightIntensity(nightMix);

      worldCurveUniforms.uSunsetOrangeMix.value = sunsetMix;
      worldCurveUniforms.uNightDarknessMix.value = nightMix;
      worldCurveUniforms.uWindowEmissiveIntensity.value = THREE.MathUtils.lerp(0.12, 1.35, nightMix);

      fogColor.copy(_fogDay).lerp(_fogSunset, sunsetMix).lerp(_fogNight, nightMix);
      scene.background = fogColor;
      if (scene.fog instanceof THREE.Fog) {
        scene.fog.color.copy(fogColor);
      }
      worldCurveUniforms.uHorizonFogColor.value.copy(fogColor);
      worldCurveUniforms.uHorizonFogSkyTint.value.copy(_skyTintDay).lerp(_skyTintNight, nightMix);

      sunLight.color.copy(_sunColDay).lerp(_sunColSunset, sunsetMix).lerp(_sunColNight, nightMix);
      sunLight.intensity = THREE.MathUtils.lerp(1.42, 0.88, nightMix);
      sunLight.position.set(
        THREE.MathUtils.lerp(-22, 24, nightMix),
        THREE.MathUtils.lerp(62, 48, 1.0 - sunVisibility) + nightMix * 12,
        -52,
      );

      hemiLight.color.copy(_hemiSkyDay).lerp(_hemiSkySunset, sunsetMix).lerp(_hemiSkyNight, nightMix * 0.72);
      hemiLight.groundColor.copy(_hemiGndDay).lerp(_hemiGndNight, nightMix * 0.82);
      hemiLight.intensity = THREE.MathUtils.lerp(1.05, 0.84, nightMix);

      rimLight.color.copy(_rimDay).lerp(_rimNight, nightMix);
      rimLight.intensity = THREE.MathUtils.lerp(0.52, 0.96, nightMix);
      if (brasilWorld) {
        brasilWorld.applyAtmosphere(
          { scene, fogColor, sun: sunLight, hemi: hemiLight, rim: rimLight, curve: worldCurveUniforms },
          elapsed,
        );
        currentDaylightFactor = 1.0;
        currentNightMix = 0.0;
      } else if (oldCloudLayer) {
        oldCloudLayer.update(elapsed * 1.2, 0);
        oldCloudLayer.setLight?.(currentDaylightFactor);
      }
    };

    updateSkyRef.current = (nextPreset: SkyPreset) => {
      dayNightCycleProgress = presetToCyclePhase(nextPreset);
      applyDayNightAtmosphere(0, 0.016, 0, false);
    };
    applyDayNightAtmosphere(0, 0.016, 0, false);

    // 5. Optimized Sculpted 3D Green Mountains & Smaller White Cristo Redentor Positioned Further Back Behind the Buildings!
    const mountainPlacement = computeMountainVistaPlacement();
    const corcovadoVista = buildCorcovadoAndCristoRedentor();
    cristoBloomHaloMesh = (corcovadoVista.getObjectByName('Cristo_Daylight_Bloom_Halo') as THREE.Mesh) || null;
    corcovadoVista.scale.setScalar(mountainPlacement.scale);
    corcovadoVista.position.set(mountainPlacement.x, isPraia ? 3.6 : mountainPlacement.y, mountainPlacement.z);
    corcovadoVista.rotation.y = 0.16;
    corcovadoVista.updateMatrix();
    corcovadoVista.updateMatrixWorld(true);
    freezeStaticSubtreeMatrices(corcovadoVista, false);
    corcovadoVista.visible = !isInferno;
    scene.add(corcovadoVista);

    const cristoMenuTarget = new THREE.Vector3(
      mountainPlacement.x,
      (isPraia ? 3.6 : mountainPlacement.y) + 46.5 * mountainPlacement.scale,
      mountainPlacement.z,
    );
    const cristoNode = corcovadoVista.getObjectByName('Cristo_Redentor_Summit_Monument');
    if (cristoNode) {
      cristoNode.getWorldPosition(cristoMenuTarget);
      cristoMenuTarget.y += 10.8 * mountainPlacement.scale;
    }

    const horizonSkyline = isPraia
      ? buildCoastalHorizonCitySkyline(maxAniso)
      : buildHorizonCitySkyline(maxAniso);
    horizonSkyline.group.visible = !isInferno;
    scene.add(horizonSkyline.group);

    if (deviceProfile.isMobile && (graphicsPresetRef.current === 'low' || deviceProfile.tier === 'low')) {
      for (const farRoot of [corcovadoVista, horizonSkyline.group]) {
        farRoot.traverse((obj) => {
          if (obj instanceof THREE.LineSegments) {
            obj.visible = false;
          }
        });
      }
    }

    // 6. Wider Forward-Only Cracked Brazilian Asphalt Road (11.6m wide)
    const brasilTex = brasilWorld ? brasilWorld.makeRoadTextures(maxAniso) : null;
    const roadTex =
      brasilTex?.road ??
      (isInferno
        ? createInfernoRoadTexture(maxAniso)
        : isPraia
          ? createBeachRoadTexture(maxAniso)
          : createStreetRoadTexture(maxAniso));
    const roadBumpTex = isPraia
      ? createBeachRoadBumpTexture(maxAniso)
      : createStreetRoadBumpTexture(maxAniso);

    const surfaceEnvIntensity = deviceProfile.isMobile ? 0 : 1;
    const roadMat = new THREE.MeshStandardMaterial({
      map: roadTex,
      bumpMap: roadBumpTex,
      bumpScale: 0.05,
      color: 0xffffff,
      roughness: 0.78,
      metalness: 0.06,
      envMapIntensity: surfaceEnvIntensity,
    });
    applyWorldCurvatureToMaterial(roadMat);
    if (isBrasil) roadMat.bumpScale = 0.02;

    let ewmaFrameMs = 16.6;
    let adaptiveDprMult = 1.0;
    let lastAdaptiveAdjustMs = 0;
    let shadersWarmedUp = false;
    let shadersWarmupPending = false;
    let hasWarmedGpuBuffers = false;
    let adaptiveGraceFrames = 0;
    let consecutiveSlowAdaptiveFrames = 0;
    let warmupTexQueue: THREE.Texture[] | null = null;
    let warmupTexCursor = 0;
    let activeAdaptiveConfig: AdaptiveRenderConfig = resolveAdaptiveRenderConfig(
      graphicsPresetRef.current,
      renderDistanceRef.current,
      deviceProfile,
    );

    // Função de aplicação ao vivo dos presets gráficos calibrada por navegador & celular (mantendo Ultra fluido em qualquer aparelho!)
    const applyGraphicsConfig = () => {
      const gp = graphicsPresetRef.current;
      const rd = renderDistanceRef.current;
      const dpr = window.devicePixelRatio || 1;
      const cfg = resolveAdaptiveRenderConfig(gp, rd, deviceProfile);
      activeAdaptiveConfig = cfg;

      baseTargetPixelRatio = cfg.maxPixelRatio;
      adaptiveDprMult = 1.0;
      const cutsceneDesktopCap = isFirefoxEngine ? 1.38 : 1.68;
      renderer.setPixelRatio(
        cutsceneBoostActive && !isSoftwareGl
          ? Math.min(dpr, Math.max(cfg.maxPixelRatio + 0.18, deviceProfile.isMobile ? 1.48 : cutsceneDesktopCap))
          : cfg.maxPixelRatio
      );
      const curW = Math.max(2, container.clientWidth || window.innerWidth);
      const curH = Math.max(2, container.clientHeight || window.innerHeight);
      renderer.setSize(curW, curH, false);

      // Exposição equilibrada sem estourar o amarelo do sol (Item 10)
      renderer.toneMappingExposure = cfg.toneMappingExposure;

      roadMat.bumpScale = cfg.roadBumpScale;
      roadMat.needsUpdate = true;

      activeSunQuality = cfg.sunQuality;
      activeMaxTraffic = cfg.maxTrafficCount;
      showAtmosphericParticles = cfg.enableAtmosphericParticles;
      showContactShadows = cfg.enableContactShadows;

      const prevShadowsEnabled = renderer.shadowMap.enabled;
      const enableProjectedShadows = cfg.enableProjectedShadows;
      const desiredShadowType =
        !deviceProfile.isMobile &&
        gp === 'ultra' &&
        deviceProfile.engine !== 'safari' &&
        deviceProfile.engine !== 'ios_webkit' &&
        !isFirefoxEngine
          ? THREE.PCFSoftShadowMap
          : THREE.PCFShadowMap;
      if (renderer.shadowMap.type !== desiredShadowType) {
        renderer.shadowMap.type = desiredShadowType;
        renderer.shadowMap.needsUpdate = true;
      }
      renderer.shadowMap.enabled = enableProjectedShadows;
      sunLight.castShadow = enableProjectedShadows;
      if (enableProjectedShadows) {
        const desiredShadowSize = cfg.shadowMapSize;
        if (sunLight.shadow.mapSize.x !== desiredShadowSize) {
          sunLight.shadow.mapSize.set(desiredShadowSize, desiredShadowSize);
          if (sunLight.shadow.map) {
            sunLight.shadow.map.dispose();
            sunLight.shadow.map = null;
          }
        }
        if (!prevShadowsEnabled) {
          shadersWarmedUp = false;
          hasWarmedGpuBuffers = false;
          warmupTexQueue = null;
          warmupTexCursor = 0;
        }
      }

      activeCullScale = cfg.cullScale;

      if (!deviceProfile.isMobile && !isSoftwareGl && gp === 'ultra') {
        if (!cachedEnvironmentTexture) {
          const pmremGenerator = new THREE.PMREMGenerator(renderer);
          cachedEnvironmentTexture = pmremGenerator.fromScene(new RoomEnvironment(), 0.04).texture;
          pmremGenerator.dispose();
        }
        scene.environment = cachedEnvironmentTexture;
      } else {
        scene.environment = null;
      }

      if (scene.fog instanceof THREE.Fog) {
        const effFogScale = Math.max(0.82, activeCullScale);
        scene.fog.near = FOG_DISTANCE_NEAR * effFogScale;
        scene.fog.far = FOG_DISTANCE_FAR * Math.max(0.84, activeCullScale);
      }
    };
    updateGraphicsRef.current = applyGraphicsConfig;
    applyGraphicsConfig();

    const sceneDisposableGeos: THREE.BufferGeometry[] = [];
    const sceneDisposableMats: THREE.Material[] = [roadMat];
    const sceneDisposableTexs: THREE.Texture[] = [roadTex, roadBumpTex];

    const praiaGroundLen = isPraia ? 290 : 225;
    const praiaGroundCenterZ = isPraia ? -70.0 : -37.5;
    const praiaGroundSegZ = isPraia ? 78 : 60;
    const roadTexScaleZ = praiaGroundLen / 225;

    roadTex.repeat.set(1, 15 * roadTexScaleZ);
    roadBumpTex.repeat.set(1, 15 * roadTexScaleZ);
    const roadMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(11.6, praiaGroundLen, 4, praiaGroundSegZ),
      roadMat,
    );
    roadMesh.rotation.x = -Math.PI / 2;
    roadMesh.position.set(0, 0, praiaGroundCenterZ);
    roadMesh.receiveShadow = true;
    roadMesh.updateMatrix();
    roadMesh.matrixAutoUpdate = false;
    scene.add(roadMesh);
    sceneDisposableGeos.push(roadMesh.geometry);

    // Sidewalks + Curbs & Coastal Beach / Favela Ground extended behind +Z so intro cutscenes show full street & neighborhood!
    const sidewalkTex =
      brasilTex?.shoulder ??
      (isInferno ? createInfernoCrackedSidewalkTexture(maxAniso) : createSidewalkTexture(maxAniso));
    sidewalkTex.repeat.set(2.5, 27 * roadTexScaleZ);
    sceneDisposableTexs.push(sidewalkTex);
    const copacabanaTex =
      isPraia || isInferno ? createCopacabanaWaveSidewalkTexture(maxAniso) : null;
    if (copacabanaTex) {
      copacabanaTex.repeat.set(1, 12.5 * roadTexScaleZ);
      sceneDisposableTexs.push(copacabanaTex);
    }
    let beachAndOcean: ReturnType<typeof buildBeachSandAndOceanBackdrop> | null = null;
    const infernoGroundMeshes: THREE.Object3D[] = [];
    let hardcoreBeachStage: HardcoreContinuousBeachStage | null = null;

    if (isPraia) {
      const leftSidewalkMat = new THREE.MeshStandardMaterial({
        map: sidewalkTex,
        color: 0xffffff,
        roughness: 0.84,
        metalness: 0.04,
        envMapIntensity: surfaceEnvIntensity,
      });
      applyWorldCurvatureToMaterial(leftSidewalkMat);
      const leftSw = new THREE.Mesh(
        new THREE.BoxGeometry(22, 0.22, praiaGroundLen, 1, 1, praiaGroundSegZ),
        leftSidewalkMat,
      );
      leftSw.position.set(-17.15, 0.11, praiaGroundCenterZ);
      leftSw.receiveShadow = true;
      leftSw.updateMatrix();
      leftSw.matrixAutoUpdate = false;
      scene.add(leftSw);

      const leftCurbMat = new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        roughness: 0.72,
        envMapIntensity: surfaceEnvIntensity,
      });
      applyWorldCurvatureToMaterial(leftCurbMat);
      const leftCurb = new THREE.Mesh(
        new THREE.BoxGeometry(0.34, 0.24, praiaGroundLen, 1, 1, praiaGroundSegZ),
        leftCurbMat,
      );
      leftCurb.position.set(-5.96, 0.12, praiaGroundCenterZ);
      leftCurb.receiveShadow = true;
      leftCurb.updateMatrix();
      leftCurb.matrixAutoUpdate = false;
      scene.add(leftCurb);

      const copacabanaMat = new THREE.MeshStandardMaterial({
        map: copacabanaTex!,
        color: 0xffffff,
        roughness: 0.8,
        metalness: 0.04,
        envMapIntensity: surfaceEnvIntensity,
      });
      applyWorldCurvatureToMaterial(copacabanaMat);
      const rightSw = new THREE.Mesh(
        new THREE.BoxGeometry(3.85, 0.22, praiaGroundLen, 1, 1, praiaGroundSegZ),
        copacabanaMat,
      );
      rightSw.position.set(8.05, 0.11, praiaGroundCenterZ);
      rightSw.receiveShadow = true;
      rightSw.updateMatrix();
      rightSw.matrixAutoUpdate = false;
      scene.add(rightSw);

      const rightCurbMat = new THREE.MeshStandardMaterial({
        color: 0xe2e8f0,
        roughness: 0.75,
        envMapIntensity: surfaceEnvIntensity,
      });
      applyWorldCurvatureToMaterial(rightCurbMat);
      const rightCurb = new THREE.Mesh(
        new THREE.BoxGeometry(0.34, 0.24, praiaGroundLen, 1, 1, praiaGroundSegZ),
        rightCurbMat,
      );
      rightCurb.position.set(5.96, 0.12, praiaGroundCenterZ);
      rightCurb.receiveShadow = true;
      rightCurb.updateMatrix();
      rightCurb.matrixAutoUpdate = false;
      scene.add(rightCurb);

      const leftTerrainMat = new THREE.MeshStandardMaterial({
        color: 0x2d6a4f,
        roughness: 0.92,
        envMapIntensity: surfaceEnvIntensity,
      });
      applyWorldCurvatureToMaterial(leftTerrainMat);
      const leftTerrain = new THREE.Mesh(
        new THREE.PlaneGeometry(126, 350, 6, 80),
        leftTerrainMat,
      );
      leftTerrain.rotation.x = -Math.PI / 2;
      leftTerrain.position.set(-69.0, -0.05, -95.0);
      leftTerrain.updateMatrix();
      leftTerrain.matrixAutoUpdate = false;
      scene.add(leftTerrain);

      sceneDisposableGeos.push(
        leftSw.geometry,
        leftCurb.geometry,
        rightSw.geometry,
        rightCurb.geometry,
        leftTerrain.geometry,
      );
      sceneDisposableMats.push(leftSidewalkMat, leftCurbMat, copacabanaMat, rightCurbMat, leftTerrainMat);

      beachAndOcean = buildBeachSandAndOceanBackdrop(maxAniso);
      scene.add(beachAndOcean.group);
    } else {
      const sidewalkMat = new THREE.MeshStandardMaterial({
        map: sidewalkTex,
        color: 0xffffff,
        roughness: 0.85,
        metalness: 0.04,
        envMapIntensity: surfaceEnvIntensity,
      });
      applyWorldCurvatureToMaterial(sidewalkMat);

      const curbMat = new THREE.MeshStandardMaterial({
        color: isInferno ? 0x3b120c : brasilCfg ? brasilCfg.curb : 0xf1f5f9,
        roughness: 0.75,
        envMapIntensity: surfaceEnvIntensity,
      });
      applyWorldCurvatureToMaterial(curbMat);

      // Otimização Casca Frontal / Limbo Atrás das Casas: na Favela, calçadas param logo abaixo da base das casas (±16.65m)
      // sem desenhar 260m de chão invisível atrás das construções!
      const swWidth = isInferno ? 22 : 10.5;
      const swOffsetX = isInferno ? 17.15 : 11.40;
      const sharedSwGeo = new THREE.BoxGeometry(swWidth, 0.22, 225, 1, 1, 60);
      const sharedCurbGeo = new THREE.BoxGeometry(0.34, 0.24, 225, 1, 1, 60);
      stripHiddenCorridorFacesFromGeometry(sharedSwGeo, [[0, -1, 0]]);
      stripHiddenCorridorFacesFromGeometry(sharedCurbGeo, [[0, -1, 0]]);
      for (const sideSign of [-1, 1]) {
        const sw = new THREE.Mesh(sharedSwGeo, sidewalkMat);
        sw.position.set(sideSign * swOffsetX, 0.11, -37.5);
        sw.userData.baseY = 0.11;
        sw.userData.baseZ = -37.5;
        sw.receiveShadow = true;
        if (!isInferno) {
          sw.updateMatrix();
          sw.matrixAutoUpdate = false;
        }
        scene.add(sw);
        infernoGroundMeshes.push(sw);

        const curb = new THREE.Mesh(sharedCurbGeo, curbMat);
        curb.position.set(sideSign * 5.96, 0.12, -37.5);
        curb.userData.baseY = 0.12;
        curb.userData.baseZ = -37.5;
        curb.receiveShadow = true;
        if (!isInferno) {
          curb.updateMatrix();
          curb.matrixAutoUpdate = false;
        }
        scene.add(curb);
        infernoGroundMeshes.push(curb);
      }

      sceneDisposableGeos.push(sharedSwGeo, sharedCurbGeo);
      sceneDisposableMats.push(sidewalkMat, curbMat);

      if (isInferno) {
        const terrainMat = new THREE.MeshStandardMaterial({
          color: 0x1b0704,
          roughness: 0.95,
        });
        applyWorldCurvatureToMaterial(terrainMat);
        const terrainMesh = new THREE.Mesh(new THREE.PlaneGeometry(260, 240, 6, 52), terrainMat);
        terrainMesh.rotation.x = -Math.PI / 2;
        terrainMesh.position.set(0, -0.04, -40.0);
        terrainMesh.userData.baseY = -0.04;
        terrainMesh.userData.baseZ = -40.0;
        scene.add(terrainMesh);
        infernoGroundMeshes.push(terrainMesh);
        sceneDisposableGeos.push(terrainMesh.geometry);
        sceneDisposableMats.push(terrainMat);
      }

      // Região contínua de PRAIA SEM RUA E SEM ASFALTO revelada de forma gradual na cutscene Hardcore
      if (isInferno) {
        hardcoreBeachStage = buildHardcoreContinuousBeachStage(maxAniso);
        hardcoreBeachStage.group.visible = false;
        scene.add(hardcoreBeachStage.group);
      }
    }

    // Physical 3D Street Motion Rows (Reflective Cat's-Eye Studs — Batched into 2 InstancedMeshes!)
    interface StreetMotionSlot {
      z: number;
      visible: boolean;
    }
    const streetMotionInstancer = createStreetMotionInstancer(scene, NUM_STREET_MOTION_ROWS);
    const streetMotionRows: StreetMotionSlot[] = [];
    for (let r = 0; r < NUM_STREET_MOTION_ROWS; r++) {
      const z = 12.0 - r * STREET_MOTION_STEP_Z;
      streetMotionRows.push({ z, visible: true });
    }

    // 7. Carregamento Progressivo Otimizado: cria os primeiros 6 slots síncronos e popula o restante sem travar!
    const totalLeftHouses = isInferno ? 12 : isBrasil ? SLOT_VARIANTS : HOUSE_VARIATIONS.length;
    const totalRightHouses = isPraia ? 0 : isInferno ? 12 : isBrasil ? SLOT_VARIANTS : HOUSE_VARIATIONS.length;
    const syncLeftCount = Math.min(totalLeftHouses, 6);
    const syncRightCount = Math.min(totalRightHouses, 6);
    let lazyLeftHouseIdx = syncLeftCount;
    let lazyRightHouseIdx = syncRightCount;

    const leftHousePool: THREE.Group[] = Array.from({ length: syncLeftCount }, (_, idx) =>
      brasilWorld
        ? brasilWorld.buildSlot(idx, 'left')
        : isInferno
        ? buildInfernoBurningRuinedHouseSlot(idx * 2, 'left', maxAniso)
        : buildBrazilianHouse(HOUSE_VARIATIONS[idx], 'left', maxAniso)
    );
    const rightHousePool: THREE.Group[] = Array.from({ length: syncRightCount }, (_, idx) =>
      brasilWorld
        ? brasilWorld.buildSlot(idx, 'right')
        : isInferno
        ? buildInfernoBurningRuinedHouseSlot(idx * 2 + 1, 'right', maxAniso)
        : buildBrazilianHouse(HOUSE_VARIATIONS[idx], 'right', maxAniso)
    );
    const wallSegmentPool: THREE.Group[] = isPraia
      ? [
          buildLeftCoastalRetainingWallSegment(0, maxAniso),
          buildLeftCoastalRetainingWallSegment(1, maxAniso),
          buildLeftCoastalRetainingWallSegment(2, maxAniso),
          buildLeftCoastalRetainingWallSegment(3, maxAniso),
        ]
      : [];
    const beachClusterPool: THREE.Group[] = isPraia
      ? [
          buildBeachfrontPropCluster(0, maxAniso),
          buildBeachfrontPropCluster(1, maxAniso),
          buildBeachfrontPropCluster(2, maxAniso),
          buildBeachfrontPropCluster(3, maxAniso),
          buildBeachfrontPropCluster(4, maxAniso),
          buildBeachfrontPropCluster(5, maxAniso),
        ]
      : [];

    interface ActiveHouseSlot {
      z: number;
      leftVarIndex: number;
      rightVarIndex: number;
      wallVarIndex?: number;
      beachVarIndex?: number;
      leftMesh: THREE.Group;
      rightMesh: THREE.Group;
      praiaHouseChild?: THREE.Group;
      praiaWallChild?: THREE.Group;
      praiaBeachChild?: THREE.Group;
      palmCrowns?: THREE.Object3D[];
      billboards?: THREE.Object3D[];
      kites?: THREE.Object3D[];
    }

    const activeHouseSlots: ActiveHouseSlot[] = [];
    let nextHouseSeq = 0;

    // Zero-allocation reusable pools for house/wall/beach instances (avoids per-recycle .clone() & material leaks)
    const trackedFadeableGroups = new Set<THREE.Object3D>();
    const prewarmFadeableGroup = (grp: THREE.Object3D): THREE.Group => {
      trackedFadeableGroups.add(grp);
      freezeStaticSubtreeMatrices(grp, true);
      return grp as THREE.Group;
    };
    const leftFreeQueue: THREE.Group[][] = leftHousePool.map((g) => {
      prewarmFadeableGroup(g);
      return [g];
    });
    const rightFreeQueue: THREE.Group[][] = rightHousePool.map((g) => {
      prewarmFadeableGroup(g);
      return [g];
    });
    const wallFreeQueue: THREE.Group[][] = wallSegmentPool.map((g) => {
      prewarmFadeableGroup(g);
      return [g];
    });
    const beachFreeQueue: THREE.Group[][] = beachClusterPool.map((g) => {
      prewarmFadeableGroup(g);
      return [g];
    });
    const praiaLeftContainerPool: THREE.Group[] = [];
    const praiaRightContainerPool: THREE.Group[] = [];

    const disposeFadeableEntries = (
      root: THREE.Object3D | null | undefined,
      disposedMats: Set<THREE.Material>,
    ) => {
      if (!root?.userData) return;
      const entries = root.userData.allFadeableMatEntries as
        | Array<{ mat?: THREE.Material }>
        | undefined;
      if (!Array.isArray(entries)) return;
      for (const e of entries) {
        if (e?.mat && typeof e.mat.dispose === 'function' && !disposedMats.has(e.mat)) {
          disposedMats.add(e.mat);
          e.mat.dispose();
        }
      }
    };

    const NON_SERIALIZABLE_USERDATA_KEYS = new Set([
      'allFadeableMatEntries',
      'cachedBeachNodes',
      'cachedLodLists',
      'favelaLowerMats',
      'favelaUpperMats',
      'disposableGeometries',
    ]);

    const cloneGroupCleanUserData = (template: THREE.Group): THREE.Group => {
      const stashed: Array<{ ud: Record<string, unknown>; key: string; val: unknown }> = [];
      template.traverse((obj) => {
        const ud = obj.userData as Record<string, unknown> | undefined;
        if (!ud) return;
        for (const key of Object.keys(ud)) {
          const val = ud[key];
          if (val === undefined) continue;
          const isKnownRef = NON_SERIALIZABLE_USERDATA_KEYS.has(key);
          const isThreeInstance =
            typeof val === 'object' &&
            val !== null &&
            ('isObject3D' in val ||
              'isMaterial' in val ||
              'isBufferGeometry' in val ||
              'isTexture' in val);
          if (isKnownRef || isThreeInstance) {
            stashed.push({ ud, key, val });
            delete ud[key];
          }
        }
      });
      let cloned: THREE.Group;
      try {
        cloned = template.clone();
      } finally {
        for (let i = 0; i < stashed.length; i++) {
          const item = stashed[i];
          item.ud[item.key] = item.val;
        }
      }
      cloned.traverse((obj) => {
        if (obj.userData) {
          delete obj.userData.lastHouseOpacity;
          delete obj.userData.lastFavelaLowerOp;
          delete obj.userData.lastFavelaUpperOp;
          delete obj.userData.currentLod;
          delete obj.userData.currentLowerOcc;
        }
      });
      return cloned;
    };

    const acquirePooledGroup = (
      queue: THREE.Group[][],
      templates: THREE.Group[],
      idx: number,
    ): THREE.Group => {
      const bucket = queue[idx];
      if (bucket && bucket.length > 0) {
        return bucket.pop()!;
      }
      const cloned = cloneGroupCleanUserData(templates[idx]);
      return prewarmFadeableGroup(cloned);
    };

    const collectBeachSlotNodes = (...groups: THREE.Group[]) => {
      const palmCrowns: THREE.Object3D[] = [];
      const billboards: THREE.Object3D[] = [];
      const kites: THREE.Object3D[] = [];
      for (const g of groups) {
        let cached = g.userData.cachedBeachNodes as
          | { palmCrowns: THREE.Object3D[]; billboards: THREE.Object3D[]; kites: THREE.Object3D[] }
          | undefined;
        if (!cached) {
          cached = { palmCrowns: [], billboards: [], kites: [] };
          g.traverse((child) => {
            if (child.userData?.isPalmCrown) {
              cached!.palmCrowns.push(child);
            } else if (child.userData?.isDynamicBillboard) {
              cached!.billboards.push(child);
            } else if (child.userData?.isDynamicBeachKite) {
              cached!.kites.push(child);
            }
          });
          g.userData.cachedBeachNodes = cached;
        }
        for (let i = 0; i < cached.palmCrowns.length; i++) palmCrowns.push(cached.palmCrowns[i]);
        for (let i = 0; i < cached.billboards.length; i++) billboards.push(cached.billboards[i]);
        for (let i = 0; i < cached.kites.length; i++) kites.push(cached.kites[i]);
      }
      return { palmCrowns, billboards, kites };
    };

    const releaseHouseSlotResources = (slot: ActiveHouseSlot) => {
      scene.remove(slot.leftMesh);
      scene.remove(slot.rightMesh);
      if (isPraia) {
        if (slot.praiaHouseChild) {
          slot.leftMesh.remove(slot.praiaHouseChild);
          leftFreeQueue[slot.leftVarIndex]?.push(slot.praiaHouseChild);
          slot.praiaHouseChild = undefined;
        }
        if (slot.praiaWallChild && slot.wallVarIndex !== undefined) {
          slot.leftMesh.remove(slot.praiaWallChild);
          wallFreeQueue[slot.wallVarIndex]?.push(slot.praiaWallChild);
          slot.praiaWallChild = undefined;
        }
        if (slot.praiaBeachChild && slot.beachVarIndex !== undefined) {
          slot.rightMesh.remove(slot.praiaBeachChild);
          beachFreeQueue[slot.beachVarIndex]?.push(slot.praiaBeachChild);
          slot.praiaBeachChild = undefined;
        }
        praiaLeftContainerPool.push(slot.leftMesh);
        praiaRightContainerPool.push(slot.rightMesh);
      } else {
        leftFreeQueue[slot.leftVarIndex]?.push(slot.leftMesh);
        rightFreeQueue[slot.rightVarIndex]?.push(slot.rightMesh);
      }
    };

    type FadeEntry = { mat: THREE.Material; baseOpacity: number; baseTransparent: boolean };
    const fillChildFadeEntries = (
      outEntries: FadeEntry[],
      childA: THREE.Object3D,
      childB?: THREE.Object3D,
    ): FadeEntry[] => {
      outEntries.length = 0;
      if (!childA.userData.allFadeableMatEntries) {
        applyHouseDistanceOpacity(childA, 1.0);
      }
      const listA = childA.userData.allFadeableMatEntries as FadeEntry[] | undefined;
      if (listA) {
        for (let k = 0; k < listA.length; k++) outEntries.push(listA[k]);
      }
      if (childB) {
        if (!childB.userData.allFadeableMatEntries) {
          applyHouseDistanceOpacity(childB, 1.0);
        }
        const listB = childB.userData.allFadeableMatEntries as FadeEntry[] | undefined;
        if (listB) {
          for (let k = 0; k < listB.length; k++) outEntries.push(listB[k]);
        }
      }
      return outEntries;
    };

    const assignHouseSlot = (
      slot: ActiveHouseSlot,
      leftIdx: number,
      rightIdx: number,
      seqIndex: number,
    ) => {
      slot.leftVarIndex = leftIdx;
      slot.rightVarIndex = rightIdx;
      if (isPraia) {
        const wallIdx = seqIndex % wallSegmentPool.length;
        const beachIdx = seqIndex % beachClusterPool.length;
        slot.wallVarIndex = wallIdx;
        slot.beachVarIndex = beachIdx;

        const leftContainer =
          praiaLeftContainerPool.pop() ??
          (() => {
            const g = new THREE.Group();
            g.userData.keepAllMeshesVisible = true;
            return g;
          })();
        const lH = acquirePooledGroup(leftFreeQueue, leftHousePool, leftIdx);
        lH.position.set(-14.6, 2.38, 0);
        const lW = acquirePooledGroup(wallFreeQueue, wallSegmentPool, wallIdx);
        lW.position.set(-8.65, 0.22, 0);
        leftContainer.add(lH, lW);

        const rightContainer =
          praiaRightContainerPool.pop() ??
          (() => {
            const g = new THREE.Group();
            g.userData.keepAllMeshesVisible = true;
            return g;
          })();
        const rB = acquirePooledGroup(beachFreeQueue, beachClusterPool, beachIdx);
        rightContainer.add(rB);

        const animNodes = collectBeachSlotNodes(lW, rB);
        slot.leftMesh = leftContainer;
        slot.rightMesh = rightContainer;
        slot.praiaHouseChild = lH;
        slot.praiaWallChild = lW;
        slot.praiaBeachChild = rB;
        slot.palmCrowns = animNodes.palmCrowns;
        slot.billboards = animNodes.billboards;
        slot.kites = animNodes.kites;
        leftContainer.userData.allFadeableMatEntries = fillChildFadeEntries(
          (leftContainer.userData.allFadeableMatEntries as FadeEntry[] | undefined) ?? [],
          lH,
          lW,
        );
        leftContainer.userData.lastHouseOpacity = undefined;
        rightContainer.userData.allFadeableMatEntries = fillChildFadeEntries(
          (rightContainer.userData.allFadeableMatEntries as FadeEntry[] | undefined) ?? [],
          rB,
        );
        rightContainer.userData.lastHouseOpacity = undefined;
      } else {
        slot.leftMesh = acquirePooledGroup(leftFreeQueue, leftHousePool, leftIdx);
        slot.rightMesh = acquirePooledGroup(rightFreeQueue, rightHousePool, rightIdx);
      }
    };

    const mountSlotMeshes = (slot: ActiveHouseSlot) => {
      const expectedLeftRotY = isPraia || isInferno || isBrasil ? 0 : Math.PI / 2;
      const expectedRightRotY = isPraia || isInferno || isBrasil ? 0 : -Math.PI / 2;
      slot.leftMesh.userData.baseRotY = expectedLeftRotY;
      slot.rightMesh.userData.baseRotY = expectedRightRotY;
      slot.leftMesh.rotation.set(0, expectedLeftRotY, 0);
      slot.rightMesh.rotation.set(0, expectedRightRotY, 0);
      if (isPraia || isInferno || isBrasil) {
        slot.leftMesh.position.set(0, 0, slot.z);
        slot.rightMesh.position.set(0, 0, slot.z);
      } else {
        slot.leftMesh.position.set(-12.0, 0.22, slot.z);
        slot.rightMesh.position.set(12.0, 0.22, slot.z);
      }
      scene.add(slot.leftMesh);
      scene.add(slot.rightMesh);
    };

    const poolLen = leftHousePool.length;
    for (let i = 0; i < NUM_HOUSE_PAIRS; i++) {
      const z = 12.0 - i * HOUSE_SLOT_STEP_Z;
      const leftIdx = nextHouseSeq % poolLen;
      const rightIdx = (nextHouseSeq + 1) % poolLen;
      nextHouseSeq += 2;

      const slot: ActiveHouseSlot = {
        z,
        leftVarIndex: leftIdx,
        rightVarIndex: rightIdx,
        leftMesh: new THREE.Group(),
        rightMesh: new THREE.Group(),
      };
      assignHouseSlot(slot, leftIdx, rightIdx, i);
      mountSlotMeshes(slot);
      activeHouseSlots.push(slot);
    }

    // 8. Condomínios (Praia) e Comunidades no Morro (Favela) com carregamento progressivo em lote leve
    const NUM_CONDO_SLOTS = 12;
    const CONDO_STEP_Z = 26.0;
    interface CondoSlot {
      z: number;
      mesh: THREE.Group;
    }
    const condoSlots: CondoSlot[] = [];
    const syncCondoCount = isPraia ? 4 : NUM_CONDO_SLOTS;
    let lazyCondoIdx = syncCondoCount;
    if (isPraia) {
      for (let c = 0; c < syncCondoCount; c++) {
        const z = 4.0 - c * CONDO_STEP_Z;
        const condoMesh = buildCoastalCondominiumBuilding(c, maxAniso);
        const hScale = 0.94 - (c % 3) * 0.06;
        condoMesh.scale.set(0.94, hScale, 0.94);
        condoMesh.position.set(-25.5, 2.2, z);
        prewarmFadeableGroup(condoMesh);
        scene.add(condoMesh);
        condoSlots.push({ z, mesh: condoMesh });
      }
    }

    interface FavelaPair {
      z: number;
      leftFavela: THREE.Group;
      rightFavela: THREE.Group;
    }
    const favelaPairs: FavelaPair[] = [];
    const syncFavelaCount = !isPraia && !isInferno && !isBrasil ? 4 : NUM_FAVELA_PAIRS;
    let lazyFavelaIdx = syncFavelaCount;
    if (!isPraia && !isInferno && !isBrasil) {
      for (let f = 0; f < syncFavelaCount; f++) {
        const z = 12.0 - f * FAVELA_STEP_Z;
        const leftFavela = buildHillsideFavelaCluster(f * 2, 'left', maxAniso);
        const rightFavela = buildHillsideFavelaCluster(f * 2 + 1, 'right', maxAniso);
        leftFavela.position.set(-15.2, 1.8, z);
        rightFavela.position.set(15.2, 1.8, z);
        applyFavelaDistanceOpacity(leftFavela, 1.0, 1.0);
        applyFavelaDistanceOpacity(rightFavela, 1.0, 1.0);
        freezeStaticSubtreeMatrices(leftFavela, true);
        freezeStaticSubtreeMatrices(rightFavela, true);
        scene.add(leftFavela, rightFavela);
        favelaPairs.push({ z, leftFavela, rightFavela });
      }
    }

    if (isBrasil) {
      forceHide(corcovadoVista);
      forceHide(horizonSkyline.group);
      if (cristoBloomHaloMesh) forceHide(cristoBloomHaloMesh);
    }

    // 9. Sidewalk Concrete Utility Poles with Sagging Electrical Wires
    interface PolePair {
      z: number;
      leftPole: THREE.Group;
      rightPole: THREE.Group;
    }
    const polePairs: PolePair[] = [];
    if (!isInferno && !isBrasil) {
      for (let p = 0; p < NUM_POLE_PAIRS; p++) {
        const z = 12.0 - p * POLE_STEP_Z;
        const leftPole = buildUtilityPoleWithWires('left', POLE_STEP_Z, p % 2 === 0, p % 3 === 0);
        const rightPole = buildUtilityPoleWithWires('right', POLE_STEP_Z, false, p % 3 === 1);
        leftPole.position.set(isPraia ? -6.38 : -6.45, 0.22, z);
        rightPole.position.set(6.45, 0.22, z);
        rightPole.visible = !isPraia;
        freezeStaticSubtreeMatrices(leftPole, true);
        freezeStaticSubtreeMatrices(rightPole, true);
        scene.add(leftPole, rightPole);
        polePairs.push({ z, leftPole, rightPole });
      }
    }

    // 9B. Sparse Sidewalk Payphones ("Orelhões BR nas Calçadas")
    interface OrelhaoPair {
      z: number;
      activeSide: 'left' | 'right';
      leftOrelhao: THREE.Group;
      rightOrelhao: THREE.Group;
    }
    const orelhaoPairs: OrelhaoPair[] = [];
    if (!isInferno && !isBrasil) {
      for (let o = 0; o < NUM_ORELHAO_PAIRS; o++) {
        const z = -22.0 - o * ORELHAO_STEP_Z;
        const activeSide: 'left' | 'right' = o % 2 === 0 ? 'left' : 'right';
        const leftOrelhao = buildBrazilianOrelhao('left', o * 2);
        const rightOrelhao = buildBrazilianOrelhao('right', o * 2 + 1);
        leftOrelhao.position.set(-6.65, 0.22, z);
        rightOrelhao.position.set(6.65, 0.22, z);
        leftOrelhao.visible = !isPraia && activeSide === 'left';
        rightOrelhao.visible = !isPraia && activeSide === 'right';
        freezeStaticSubtreeMatrices(leftOrelhao, true);
        freezeStaticSubtreeMatrices(rightOrelhao, true);
        scene.add(leftOrelhao, rightOrelhao);
        orelhaoPairs.push({ z, activeSide, leftOrelhao, rightOrelhao });
      }
    }

    // 9C. Roadside "Outdoor" Billboards ("SEU ANÚNCIO AQUI!")
    interface BillboardPair {
      leftZ: number;
      rightZ: number;
      showLeft: boolean;
      showRight: boolean;
      leftBillboard: THREE.Group;
      rightBillboard: THREE.Group;
    }
    const billboardPairs: BillboardPair[] = [];
    if (!isInferno && !isBrasil) {
      for (let b = 0; b < NUM_BILLBOARD_PAIRS; b++) {
        const leftZ = 4.2 - b * BILLBOARD_STEP_Z;
        const rightZ = -11.4 - b * BILLBOARD_STEP_Z;
        const leftBillboard = buildRoadsideOutdoorBillboard('left', b * 2, maxAniso);
        const rightBillboard = buildRoadsideOutdoorBillboard('right', b * 2 + 1, maxAniso);
        leftBillboard.position.set(-11.2, 0.22, leftZ);
        rightBillboard.position.set(11.2, 0.22, rightZ);
        const showLeft = !isPraia && b % 2 === 0;
        const showRight = !isPraia && b % 2 === 1;
        leftBillboard.visible = showLeft;
        rightBillboard.visible = showRight;
        freezeStaticSubtreeMatrices(leftBillboard, true);
        freezeStaticSubtreeMatrices(rightBillboard, true);
        scene.add(leftBillboard, rightBillboard);
        billboardPairs.push({ leftZ, rightZ, showLeft, showRight, leftBillboard, rightBillboard });
      }

      // Carrega campanhas ativas do MySQL (Caramelo Ads) nos outdoors da pista 3D
      fetch(`${API_BASE_URL}/ads/active`)
        .then((r) => (r.ok ? r.json() : []))
        .then((activeAds: Array<{ id: string; companyName: string; title: string; bannerUrl?: string; primaryColor?: string; textColor?: string }>) => {
          if (isDisposed || !Array.isArray(activeAds) || activeAds.length === 0) return;
          for (let i = activeAds.length - 1; i > 0; i--) {
            const j = Math.floor(Math.random() * (i + 1));
            [activeAds[i], activeAds[j]] = [activeAds[j], activeAds[i]];
          }
          const recordedIds = new Set<string>();
          billboardPairs.forEach((pair, idx) => {
            const ad = activeAds[idx % activeAds.length];
            const canvas = document.createElement('canvas');
            canvas.width = 512;
            canvas.height = 256;
            const ctx = canvas.getContext('2d');
            if (ctx) {
              ctx.fillStyle = ad.primaryColor || '#f59e0b';
              ctx.fillRect(0, 0, 512, 256);
              ctx.strokeStyle = '#ffffff';
              ctx.lineWidth = 8;
              ctx.strokeRect(10, 10, 492, 236);
              ctx.fillStyle = ad.textColor || '#1c1917';
              ctx.textAlign = 'center';
              ctx.font = 'bold 26px sans-serif';
              ctx.fillText(ad.companyName.slice(0, 28).toUpperCase(), 256, 72);
              ctx.font = '900 34px sans-serif';
              ctx.fillText(ad.title.slice(0, 32), 256, 145);
              ctx.font = 'bold 18px sans-serif';
              ctx.fillText('ANÚNCIO PATROCINADO • CARAMELO ADS', 256, 210);
            }
            const tex = new THREE.CanvasTexture(canvas);
            tex.colorSpace = THREE.SRGBColorSpace;
            sceneDisposableTexs.push(tex);
            if (ad.bannerUrl && ad.bannerUrl !== '/logo.png' && ctx) {
              const img = new Image();
              if (!ad.bannerUrl.startsWith('data:')) {
                img.crossOrigin = 'anonymous';
              }
              img.onload = () => {
                if (isDisposed) return;
                ctx.drawImage(img, 0, 0, 512, 256);
                tex.needsUpdate = true;
              };
              img.src = ad.bannerUrl;
            }
            for (const grp of [pair.leftBillboard, pair.rightBillboard]) {
              grp.traverse((obj) => {
                const m = obj as THREE.Mesh;
                const mat = m.material as THREE.MeshStandardMaterial | THREE.MeshBasicMaterial | undefined;
                if (m.isMesh && mat && mat.map) {
                  mat.map = tex;
                  mat.needsUpdate = true;
                }
              });
            }
            if (!recordedIds.has(ad.id)) {
              recordedIds.add(ad.id);
              fetch(`${API_BASE_URL}/ads/impression`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ campaignId: ad.id }),
              }).catch(() => {});
            }
          });
        })
        .catch(() => {});
    }

    // 9D. Item 11: Presença Equilibrada e Natural de Caramelos no Cenário (apenas 2 unidades isoladas a cada 78m, sem grupos!)
    const SIDEWALK_DOG_STEP_Z = 78.0;
    const NUM_SIDEWALK_DOGS = 2;
    interface SidewalkCarameloSlot {
      z: number;
      side: 'left' | 'right';
      root: THREE.Group;
      tailPivot: THREE.Group;
    }
    const sidewalkCaramelos: SidewalkCarameloSlot[] = [];
    if (!isInferno) {
      for (let s = 0; s < NUM_SIDEWALK_DOGS; s++) {
        const z = -54.0 - s * SIDEWALK_DOG_STEP_Z;
        const side: 'left' | 'right' = s % 2 === 0 ? 'right' : 'left';
        const prop = buildSparseSidewalkCarameloProp();
        prop.root.position.set(side === 'left' ? -6.75 : 6.75, 0.22, z);
        prop.root.rotation.y = side === 'left' ? 0.55 : -0.55;
        scene.add(prop.root);
        sidewalkCaramelos.push({ z, side, root: prop.root, tailPivot: prop.tailPivot });
      }
    }

    // 10. Pool Ultra-Otimizado de 7 Veículos na Contramão (Geometrias Fundidas + Removidos da Cena ao Passar da Câmera!)
    let trafficPool: PooledTrafficVehicle[] = [];
    let trafficSpawnTimer = 0.25;
    let trafficWaveCounter = 0;
    let lastSpawnedLane: LaneIndex | null = null;
    let seedInitialTrafficRef: (() => void) | null = null;

    const attachVehicleToScene = (veh: PooledTrafficVehicle) => {
      veh.inUse = true;
      veh.root.visible = true;
      if (!veh.root.parent) {
        scene.add(veh.root);
      }
    };

    const eraseVehicleFromScene = (veh: PooledTrafficVehicle) => {
      veh.inUse = false;
      veh.root.visible = false;
      const vData = veh.root.userData as {
        targetLane?: LaneIndex;
        dodgeCooldown?: number;
        steerYaw?: number;
        steerRoll?: number;
      };
      vData.targetLane = undefined;
      vData.dodgeCooldown = 0;
      vData.steerYaw = 0;
      vData.steerRoll = 0;
      if (veh.root.parent) {
        scene.remove(veh.root);
      }
    };

    const warmTrafficPoolGpuBuffers = (pool: PooledTrafficVehicle[]) => {
      if (isDisposed || pool.length === 0) return;
      const forward = new THREE.Vector3();
      const targetPos = new THREE.Vector3();
      camera.getWorldDirection(forward);
      targetPos.copy(camera.position).addScaledVector(forward, 16);
      const restores: Array<{
        veh: PooledTrafficVehicle;
        prevParent: THREE.Object3D | null;
        prevVis: boolean;
        prevPos: THREE.Vector3;
        prevRot: THREE.Euler;
        prevLod: 0 | 1 | 2;
        prevShadowVis: boolean;
        culls: Array<{ obj: THREE.Object3D; cull: boolean }>;
      }> = [];
      for (let i = 0; i < pool.length; i++) {
        const veh = pool[i];
        const culls: Array<{ obj: THREE.Object3D; cull: boolean }> = [];
        const prevParent = veh.root.parent;
        const prevVis = veh.root.visible;
        const prevPos = veh.root.position.clone();
        const prevRot = veh.root.rotation.clone();
        const prevLod = veh.currentLod;
        const prevShadowVis = veh.contactShadow.visible;
        if (!prevParent) scene.add(veh.root);
        veh.setVehicleLod(0);
        veh.contactShadow.visible = true;
        veh.root.visible = true;
        veh.root.position.copy(targetPos);
        veh.root.rotation.set(0, 0, 0);
        veh.root.traverse((obj) => {
          culls.push({ obj, cull: obj.frustumCulled });
          obj.frustumCulled = false;
        });
        veh.root.updateMatrixWorld(true);
        restores.push({ veh, prevParent, prevVis, prevPos, prevRot, prevLod, prevShadowVis, culls });
      }
      const rt = new THREE.WebGLRenderTarget(8, 8, {
        minFilter: THREE.NearestFilter,
        magFilter: THREE.NearestFilter,
        depthBuffer: true,
        stencilBuffer: false,
      });
      const prevTarget = renderer.getRenderTarget();
      try {
        renderer.setRenderTarget(rt);
        renderer.render(scene, camera);
      } finally {
        renderer.setRenderTarget(prevTarget);
        rt.dispose();
        for (let i = 0; i < restores.length; i++) {
          const r = restores[i];
          for (let j = 0; j < r.culls.length; j++) {
            r.culls[j].obj.frustumCulled = r.culls[j].cull;
          }
          r.veh.setVehicleLod(r.prevLod);
          r.veh.contactShadow.visible = r.prevShadowVis;
          r.veh.root.position.copy(r.prevPos);
          r.veh.root.rotation.copy(r.prevRot);
          r.veh.root.visible = r.prevVis;
          if (!r.prevParent) scene.remove(r.veh.root);
        }
      }
    };

    createTrafficVehiclePool()
      .then((pool) => {
        if (isDisposed) {
          for (const v of pool) eraseVehicleFromScene(v);
          return;
        }
        if (isInferno) {
          for (let i = 0; i < pool.length; i++) {
            const v = pool[i];
            const isBus = v.def.kind === 'bus' || v.height >= 2.2 || v.halfLength >= 3.2;
            // Todos os ônibus do Hardcore ficam 100% cinza carbonizado e destruídos, mais metade dos carros!
            if (isBus || i % 2 === 0) {
              v.setCharredGrayscale?.(true);
            }
            const infernalOverlay = buildInfernalVehicleOverlayGroup(
              v.halfWidth,
              v.halfLength,
              v.height,
              isBus,
            );
            v.root.add(infernalOverlay.group);
          }
        }
        trafficPool = pool;
        if (seedInitialTrafficRef) {
          seedInitialTrafficRef();
        }
        if (!isSoftwareGl) {
          warmTrafficPoolGpuBuffers(pool);
        } else if (shadersWarmedUp || hasWarmedGpuBuffers) {
          shadersWarmedUp = false;
          hasWarmedGpuBuffers = false;
          warmupTexQueue = null;
          warmupTexCursor = 0;
        }
      })
      .catch((err) => {
        console.warn('[RunnerCanvas] Erro ao carregar pool de tráfego cartoon:', err);
      });

    // 10B. Pool Pré-Alocado de Explosão Cartoon 3D (Zero GC Alloc no impacto!)
    const explosionGroup = new THREE.Group();
    explosionGroup.visible = false;
    scene.add(explosionGroup);

    const fireballMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 1.0,
      fog: false,
      toneMapped: false,
    });
    const fireballCore = new THREE.Mesh(new THREE.SphereGeometry(1.0, 18, 14), fireballMat);
    const fireballOutlineMat = new THREE.MeshBasicMaterial({
      color: 0x0d0b0a,
      side: THREE.BackSide,
      transparent: true,
      opacity: 1.0,
      fog: false,
    });
    const fireballOutline = new THREE.Mesh(new THREE.SphereGeometry(1.09, 16, 12), fireballOutlineMat);
    fireballCore.add(fireballOutline);
    explosionGroup.add(fireballCore);

    const shockwaveMat = new THREE.MeshBasicMaterial({
      color: 0xfacc15,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    });
    const shockwaveRing = new THREE.Mesh(new THREE.RingGeometry(0.52, 0.96, 20), shockwaveMat);
    shockwaveRing.rotation.x = -Math.PI / 2;
    explosionGroup.add(shockwaveRing);

    // Halo aditivo leve (MeshBasicMaterial) em vez de PointLight dinâmico para evitar recompilação de shaders WebGL no frame da batida!
    const explosionFlashHaloMat = new THREE.MeshBasicMaterial({
      color: 0xffb703,
      transparent: true,
      opacity: 0.0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    });
    const explosionFlashHalo = new THREE.Mesh(
      new THREE.SphereGeometry(2.2, 12, 10),
      explosionFlashHaloMat
    );
    explosionGroup.add(explosionFlashHalo);

    interface ExplosionPuff {
      group: THREE.Group;
      mat: THREE.MeshBasicMaterial;
      outMat: THREE.MeshBasicMaterial;
      vx: number;
      vy: number;
      vz: number;
      baseScale: number;
      growRate: number;
    }
    const explosionPuffs: ExplosionPuff[] = [];
    const puffGeo = new THREE.SphereGeometry(0.55, 8, 6);
    const puffOutGeo = new THREE.SphereGeometry(0.62, 8, 6);
    const puffPalette = [0xffedd5, 0xfde047, 0xf97316, 0xef4444, 0x475569, 0x1e293b];

    for (let i = 0; i < 12; i++) {
      const pGroup = new THREE.Group();
      const pMat = new THREE.MeshBasicMaterial({
        color: puffPalette[i % puffPalette.length],
        transparent: true,
        opacity: 1.0,
        fog: false,
      });
      const pOutMat = new THREE.MeshBasicMaterial({
        color: 0x0d0b0a,
        side: THREE.BackSide,
        transparent: true,
        opacity: 1.0,
        fog: false,
      });
      const pMesh = new THREE.Mesh(puffGeo, pMat);
      const pOut = new THREE.Mesh(puffOutGeo, pOutMat);
      pGroup.add(pMesh, pOut);
      explosionGroup.add(pGroup);
      explosionPuffs.push({
        group: pGroup,
        mat: pMat,
        outMat: pOutMat,
        vx: 0,
        vy: 0,
        vz: 0,
        baseScale: 0.5,
        growRate: 1.8,
      });
    }

    interface ExplosionDebris {
      mesh: THREE.Mesh;
      vx: number;
      vy: number;
      vz: number;
      rx: number;
      ry: number;
      rz: number;
    }
    const explosionDebris: ExplosionDebris[] = [];
    const debrisGeo = new THREE.BoxGeometry(0.19, 0.13, 0.25);
    const debrisColors = [0xfacc15, 0xf97316, 0xef4444, 0x1f2937, 0xe2e8f0, 0x38bdf8];

    for (let i = 0; i < 14; i++) {
      const dMat = new THREE.MeshBasicMaterial({
        color: debrisColors[i % debrisColors.length],
        fog: false,
      });
      const dMesh = new THREE.Mesh(debrisGeo, dMat);
      explosionGroup.add(dMesh);
      explosionDebris.push({
        mesh: dMesh,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 0,
        ry: 0,
        rz: 0,
      });
    }

    let explosionOriginX = 0;
    let explosionOriginY = 0.7;
    let explosionOriginZ = 0.2;

    const triggerCartoonExplosion = (ox: number, oy: number, oz: number) => {
      explosionOriginX = ox;
      explosionOriginY = oy;
      explosionOriginZ = oz;
      explosionGroup.position.set(0, 0, 0);
      explosionGroup.visible = true;

      fireballCore.position.set(ox, oy, oz);
      fireballCore.scale.setScalar(0.45);
      fireballMat.color.setHex(0xffffff);
      fireballMat.opacity = 1.0;
      fireballOutlineMat.opacity = 1.0;

      shockwaveRing.position.set(ox, 0.06, oz);
      shockwaveRing.scale.setScalar(0.5);
      shockwaveMat.opacity = 0.95;

      explosionFlashHalo.position.set(ox, oy + 0.35, oz + 0.2);
      explosionFlashHalo.scale.setScalar(1.0);
      explosionFlashHaloMat.opacity = 0.65;
      explosionFlashHalo.visible = true;

      for (let i = 0; i < explosionPuffs.length; i++) {
        const puff = explosionPuffs[i];
        const angle = (i / explosionPuffs.length) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
        const horizSpeed = 2.4 + Math.random() * 5.2;
        puff.group.position.set(
          ox + (Math.random() - 0.5) * 0.5,
          oy + (Math.random() - 0.3) * 0.4,
          oz + (Math.random() - 0.5) * 0.5,
        );
        puff.vx = Math.cos(angle) * horizSpeed;
        puff.vy = 2.2 + Math.random() * 5.8;
        puff.vz = Math.sin(angle) * horizSpeed;
        puff.baseScale = 0.42 + Math.random() * 0.45;
        puff.growRate = 1.6 + Math.random() * 1.8;
        puff.group.scale.setScalar(puff.baseScale);
        puff.mat.color.setHex(puffPalette[i % puffPalette.length]);
        puff.mat.opacity = 1.0;
        puff.outMat.opacity = 1.0;
      }

      for (let i = 0; i < explosionDebris.length; i++) {
        const deb = explosionDebris[i];
        const angle = Math.random() * Math.PI * 2;
        const speed = 5.0 + Math.random() * 11.5;
        deb.mesh.position.set(ox, oy, oz);
        deb.mesh.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
        deb.mesh.scale.setScalar(0.75 + Math.random() * 0.85);
        deb.vx = Math.cos(angle) * speed;
        deb.vy = 4.5 + Math.random() * 9.5;
        deb.vz = Math.sin(angle) * speed * 0.85 + 2.0;
        deb.rx = (Math.random() - 0.5) * 18;
        deb.ry = (Math.random() - 0.5) * 18;
        deb.rz = (Math.random() - 0.5) * 18;
      }
    };

    const updateCartoonExplosion = (dt: number, progress: number) => {
      const clampedT = THREE.MathUtils.clamp(progress, 0, 1);

      // Bola de fogo central: Branco -> Amarelo Solar -> Laranja -> Vermelho Intenso
      const coreScale = 0.45 + Math.pow(clampedT, 0.42) * 3.1;
      fireballCore.scale.setScalar(coreScale);
      fireballCore.position.y = explosionOriginY + clampedT * 0.95;
      if (clampedT < 0.16) {
        fireballMat.color.setHex(0xffffff);
      } else if (clampedT < 0.38) {
        fireballMat.color.setHex(0xfde047);
      } else if (clampedT < 0.65) {
        fireballMat.color.setHex(0xf97316);
      } else {
        fireballMat.color.setHex(0xdc2626);
      }
      const coreFade = Math.max(0, 1 - Math.max(0, (clampedT - 0.48) / 0.52));
      fireballMat.opacity = coreFade;
      fireballOutlineMat.opacity = coreFade;
      fireballCore.visible = coreFade > 0.02;

      // Anel de choque no asfalto
      const ringScale = 0.55 + Math.pow(clampedT, 0.5) * 7.6;
      shockwaveRing.scale.setScalar(ringScale);
      shockwaveMat.opacity = Math.max(0, (1 - clampedT * 1.25) * 0.95);
      shockwaveRing.visible = shockwaveMat.opacity > 0.02;

      // Halo de clarão visual sem recompilar shaders de luz
      const haloFade = Math.max(0, Math.pow(1 - Math.min(1, clampedT * 1.7), 2));
      explosionFlashHaloMat.opacity = haloFade * 0.65;
      explosionFlashHalo.scale.setScalar(1.0 + clampedT * 1.8);
      explosionFlashHalo.visible = haloFade > 0.02;

      // Nuvens de fumaça e fogo cartoon com borda preta
      for (let i = 0; i < explosionPuffs.length; i++) {
        const puff = explosionPuffs[i];
        puff.group.position.x += puff.vx * dt;
        puff.group.position.y += puff.vy * dt;
        puff.group.position.z += puff.vz * dt;
        puff.vx *= Math.max(0, 1 - 2.6 * dt);
        puff.vz *= Math.max(0, 1 - 2.6 * dt);
        puff.vy = Math.max(0.8, puff.vy - 4.2 * dt);

        const s = puff.baseScale + clampedT * puff.growRate;
        puff.group.scale.setScalar(s);

        if (clampedT > 0.42 && i % 3 !== 0) {
          puff.mat.color.setHex(i % 2 === 0 ? 0x334155 : 0x1e293b);
        }
        const puffFade = Math.max(0, 1 - Math.max(0, (clampedT - 0.55) / 0.45));
        puff.mat.opacity = puffFade;
        puff.outMat.opacity = puffFade;
      }

      // Estilhaços e faíscas quicando no asfalto
      for (let i = 0; i < explosionDebris.length; i++) {
        const deb = explosionDebris[i];
        deb.vy -= 26.0 * dt;
        deb.mesh.position.x += deb.vx * dt;
        deb.mesh.position.y += deb.vy * dt;
        deb.mesh.position.z += deb.vz * dt;
        if (deb.mesh.position.y < 0.09) {
          deb.mesh.position.y = 0.09;
          deb.vy = Math.abs(deb.vy) * 0.46;
          deb.vx *= 0.82;
          deb.vz *= 0.82;
        }
        deb.mesh.rotation.x += deb.rx * dt;
        deb.mesh.rotation.y += deb.ry * dt;
        deb.mesh.rotation.z += deb.rz * dt;
      }
    };

    // 10C. Partículas Solares & Linhas de Velocidade Vivas (1 InstancedMesh = 1 Draw Call, Zero GC Alloc)
    const atmosGroup = new THREE.Group();
    scene.add(atmosGroup);
    interface SpeedStreak {
      x: number;
      y: number;
      z: number;
      speedFactor: number;
    }
    const SPEED_STREAK_COUNT = 20;
    const speedStreaks: SpeedStreak[] = [];
    const streakGeo = new THREE.PlaneGeometry(0.045, 2.3);
    streakGeo.rotateX(-Math.PI / 2);
    const streakMat = new THREE.MeshBasicMaterial({
      color: 0xfffbeb,
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      side: THREE.DoubleSide,
      fog: false,
    });
    const speedStreaksInstanced = new THREE.InstancedMesh(streakGeo, streakMat, SPEED_STREAK_COUNT);
    speedStreaksInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    speedStreaksInstanced.frustumCulled = false;
    atmosGroup.add(speedStreaksInstanced);
    const _streakDummy = new THREE.Object3D();
    for (let i = 0; i < SPEED_STREAK_COUNT; i++) {
      const sx = (i % 2 === 0 ? -1 : 1) * (4.2 + (i % 5) * 0.95);
      const sy = 0.55 + (i % 4) * 0.75;
      const sz = -i * 3.8;
      _streakDummy.position.set(sx, sy, sz);
      _streakDummy.rotation.set(0, 0, 0);
      _streakDummy.scale.set(1, 1, 1);
      _streakDummy.updateMatrix();
      speedStreaksInstanced.setMatrixAt(i, _streakDummy.matrix);
      speedStreaks.push({
        x: sx,
        y: sy,
        z: sz,
        speedFactor: 1.25 + (i % 3) * 0.22,
      });
    }
    speedStreaksInstanced.instanceMatrix.needsUpdate = true;

    // 10D. Fumaça Cartoon Colada na Boca do Escapamento + Sujeira do Asfalto (2 InstancedMeshes = Apenas 2 Draw Calls, Zero GC Alloc!)
    const _particleDummy = new THREE.Object3D();
    const _particleZeroMatrix = new THREE.Matrix4().makeScale(0, 0, 0);
    const _tmpColor = new THREE.Color();
    const _exhaustNozzleWorld = new THREE.Vector3();

    const EXHAUST_POOL_SIZE = 34;
    const exhaustGeo = createCartoonSmokePuffGeometry();
    const exhaustMat = new THREE.MeshBasicMaterial({
      vertexColors: true,
      fog: false,
    });
    const exhaustInstanced = new THREE.InstancedMesh(exhaustGeo, exhaustMat, EXHAUST_POOL_SIZE);
    exhaustInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    exhaustInstanced.frustumCulled = false;
    exhaustInstanced.visible = false;
    const exhaustPalette = [0xffffff, 0xf8fafc, 0xf1f5f9, 0xe2e8f0];
    for (let i = 0; i < EXHAUST_POOL_SIZE; i++) {
      exhaustInstanced.setMatrixAt(i, _particleZeroMatrix);
      exhaustInstanced.setColorAt(i, _tmpColor.setHex(exhaustPalette[i % exhaustPalette.length]));
    }
    if (exhaustInstanced.instanceColor) exhaustInstanced.instanceColor.needsUpdate = true;
    scene.add(exhaustInstanced);

    const exActive = new Uint8Array(EXHAUST_POOL_SIZE);
    const exLife = new Float32Array(EXHAUST_POOL_SIZE);
    const exMaxLife = new Float32Array(EXHAUST_POOL_SIZE);
    const exX = new Float32Array(EXHAUST_POOL_SIZE);
    const exY = new Float32Array(EXHAUST_POOL_SIZE);
    const exZ = new Float32Array(EXHAUST_POOL_SIZE);
    const exVx = new Float32Array(EXHAUST_POOL_SIZE);
    const exVy = new Float32Array(EXHAUST_POOL_SIZE);
    const exVz = new Float32Array(EXHAUST_POOL_SIZE);
    const exBaseScale = new Float32Array(EXHAUST_POOL_SIZE);
    const exSwirlSeed = new Float32Array(EXHAUST_POOL_SIZE);
    let exhaustCursor = 0;
    let exhaustEmitAcc = 0;

    const clearBikeParticles = () => {
      exActive.fill(0);
      for (let i = 0; i < EXHAUST_POOL_SIZE; i++) {
        exhaustInstanced.setMatrixAt(i, _particleZeroMatrix);
      }
      exhaustInstanced.instanceMatrix.needsUpdate = true;
      exhaustInstanced.visible = false;
    };

    const updateBikeExhaustAndDirt = (
      dt: number,
      bikeX: number,
      bikeY: number,
      speedMs: number,
      steerLean: number,
      lateralVel: number,
      pitchRad: number,
      isRunning: boolean,
      isMotoMode = true,
    ) => {
      exhaustInstanced.visible = isMotoMode;

      if (isRunning && speedMs > 1.0 && isMotoMode) {
        const speedNorm = Math.min(1.5, Math.max(0, (speedMs - 10.0) / 22.0));
        const inGrau = pitchRad > 0.16;

        // Emissão dinâmica de fumaça cartoon saindo EXATAMENTE da ponteira do escapamento da moto!
        const exhaustRate = 24 + speedNorm * 18 + (inGrau ? 18 : 0);
        exhaustEmitAcc += exhaustRate * dt;

        let pipeX = bikeX + 0.162 - steerLean * 0.08;
        let pipeY = bikeY + 0.335;
        let pipeZ = 0.585;
        if (playerMotoInstance) {
          playerMotoInstance.getExhaustWorldPosition(_exhaustNozzleWorld);
          pipeX = _exhaustNozzleWorld.x;
          pipeY = _exhaustNozzleWorld.y;
          pipeZ = _exhaustNozzleWorld.z;
        }

        while (exhaustEmitAcc >= 1.0) {
          exhaustEmitAcc -= 1.0;
          const idx = exhaustCursor;
          exhaustCursor = (exhaustCursor + 1) % EXHAUST_POOL_SIZE;
          exActive[idx] = 1;
          exLife[idx] = 0;
          exMaxLife[idx] = 0.42 + Math.random() * 0.24;
          // Nasce colado na ponteira do escapamento para máxima fidelidade visual!
          exX[idx] = pipeX + (Math.random() - 0.5) * 0.024;
          exY[idx] = pipeY + (Math.random() - 0.5) * 0.022;
          exZ[idx] = pipeZ + 0.02;
          exVx[idx] = 0.14 + (Math.random() - 0.35) * 0.65 - lateralVel * 0.06;
          exVy[idx] = 0.42 + Math.random() * 0.85 + (inGrau ? 0.35 : 0);
          exVz[idx] = 1.85 + speedMs * 0.22 + Math.random() * 1.15;
          exBaseScale[idx] = 0.46 + Math.random() * 0.42 + (inGrau ? 0.26 : 0);
          exSwirlSeed[idx] = Math.random() * Math.PI * 2;
        }
      }

      // Simula nuvens de fumaça cartoon espiralando atrás do escapamento
      if (isMotoMode) {
        for (let i = 0; i < EXHAUST_POOL_SIZE; i++) {
          if (!exActive[i]) continue;
          exLife[i] += dt;
          const t = exLife[i] / exMaxLife[i];
          if (t >= 1.0 || exZ[i] > 4.35) {
            exActive[i] = 0;
            exhaustInstanced.setMatrixAt(i, _particleZeroMatrix);
            continue;
          }
          const swirlX = Math.sin(exLife[i] * 11.0 + exSwirlSeed[i]) * 0.48;
          const swirlY = Math.cos(exLife[i] * 9.0 + exSwirlSeed[i]) * 0.25;
          exX[i] += (exVx[i] + swirlX) * dt;
          exY[i] += (exVy[i] + swirlY) * dt;
          exZ[i] += exVz[i] * dt;
          exVy[i] += 0.85 * dt;

          // Cresce cartoon elástico (0.38 -> 1.95) e encolhe limpo no final
          const grow =
            t < 0.18
              ? 0.35 + (t / 0.18) * 0.85
              : t < 0.65
                ? 1.2 + ((t - 0.18) / 0.47) * 0.75
                : 1.95 * (1.0 - (t - 0.65) / 0.35);
          const s = Math.max(0.001, exBaseScale[i] * grow);
          _particleDummy.position.set(exX[i], exY[i], exZ[i]);
          _particleDummy.rotation.set(
            exSwirlSeed[i] + t * 2.8,
            exSwirlSeed[i] * 0.7 + t * 3.6,
            t * 1.9,
          );
          _particleDummy.scale.setScalar(s);
          _particleDummy.updateMatrix();
          exhaustInstanced.setMatrixAt(i, _particleDummy.matrix);
        }
        exhaustInstanced.instanceMatrix.needsUpdate = true;
      }
    };

    // Bot Renderizador 3D Automático (Pré-carrega o cenário antes do início e some antes da gameplay)
    const prewarmBotGroup = new THREE.Group();
    prewarmBotGroup.name = 'PrewarmScoutBot3D';
    prewarmBotGroup.visible = false;
    const prewarmCoreGeo = new THREE.SphereGeometry(0.32, 16, 12);
    const prewarmCoreMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      fog: false,
    });
    const prewarmCoreMesh = new THREE.Mesh(prewarmCoreGeo, prewarmCoreMat);
    prewarmBotGroup.add(prewarmCoreMesh);
    const prewarmRingGeo = new THREE.TorusGeometry(0.58, 0.045, 8, 28);
    const prewarmRingMat = new THREE.MeshBasicMaterial({
      color: 0xfde047,
      fog: false,
    });
    const prewarmRingMesh = new THREE.Mesh(prewarmRingGeo, prewarmRingMat);
    prewarmBotGroup.add(prewarmRingMesh);
    const prewarmBeamGeo = new THREE.ConeGeometry(1.1, 2.2, 16, 1, true);
    const prewarmBeamMat = new THREE.MeshBasicMaterial({
      color: 0x22d3ee,
      transparent: true,
      opacity: 0.24,
      side: THREE.DoubleSide,
      depthWrite: false,
      fog: false,
    });
    const prewarmBeamMesh = new THREE.Mesh(prewarmBeamGeo, prewarmBeamMat);
    prewarmBeamMesh.position.set(0, -1.05, 0);
    prewarmBotGroup.add(prewarmBeamMesh);
    scene.add(prewarmBotGroup);
    let prewarmBotState: PrewarmBotState = createPrewarmBotState(false);

    // 10E. Pool de Notas de Dinheiro Brasileiro Cartoon na Rua (InstancedMesh Batching — Zero GC Alloc!)
    interface PooledCashStack {
      denomination: CashDenomination;
      inUse: boolean;
      attracting: boolean;
      visible: boolean;
      lane: LaneIndex;
      x: number;
      y: number;
      z: number;
      phaseOffset: number;
      spinY: number;
      holderY: number;
    }
    const cashDenomPoolInit: CashDenomination[] = [
      10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10, 10,
      50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50, 50,
      100, 100, 100, 100, 100, 100,
      200, 200, 200, 200, 200,
    ];
    const cashCoinInstancer = createCashCoinInstancer(scene, cashDenomPoolInit.length);
    const cashStackPool: PooledCashStack[] = [];
    for (let i = 0; i < cashDenomPoolInit.length; i++) {
      const denom = cashDenomPoolInit[i];
      cashStackPool.push({
        denomination: denom,
        inUse: false,
        attracting: false,
        visible: false,
        lane: 0,
        x: 0,
        y: 0,
        z: -60,
        phaseOffset: i * 0.65,
        spinY: 0,
        holderY: 0.52,
      });
    }
    let cashSpawnTimer = 0.65;

    const attachCashStack = (stack: PooledCashStack) => {
      stack.inUse = true;
      stack.attracting = false;
      stack.visible = true;
      stack.y = 0;
      stack.spinY = 0;
      stack.holderY = 0.52;
    };

    const eraseCashStack = (stack: PooledCashStack) => {
      stack.inUse = false;
      stack.attracting = false;
      stack.visible = false;
    };

    // 10E-2. Pool de Corações 3D Cartoon Girando na Pista para Recuperar +1 Vida!
    interface PooledHeartPickup {
      root: THREE.Group;
      spinVisual: THREE.Group;
      inUse: boolean;
      lane: LaneIndex;
      x: number;
      z: number;
      phaseOffset: number;
    }
    const heartPickupPool: PooledHeartPickup[] = [];
    for (let i = 0; i < 3; i++) {
      const heartRig = buildCartoonHeartPickupMesh();
      heartRig.root.visible = false;
      heartPickupPool.push({
        root: heartRig.root,
        spinVisual: heartRig.spinVisual,
        inUse: false,
        lane: 0,
        x: 0,
        z: -60,
        phaseOffset: i * 1.15,
      });
    }
    let heartSpawnTimer = 14.0;
    let hardcoreHeartsSpawned = 0;
    let headlightGlareIntensity = 0;

    const attachHeartPickup = (heart: PooledHeartPickup) => {
      heart.inUse = true;
      heart.root.visible = true;
      if (!heart.root.parent) {
        scene.add(heart.root);
      }
    };

    const eraseHeartPickup = (heart: PooledHeartPickup) => {
      heart.inUse = false;
      heart.root.visible = false;
      if (heart.root.parent) {
        scene.remove(heart.root);
      }
    };

    // 10E-3. Pool de Ímãs 3D Cartoon Raros (puxa moedas e ossos de todas as faixas por 9 segundos!)
    interface PooledMagnetPickup {
      root: THREE.Group;
      spinVisual: THREE.Group;
      inUse: boolean;
      lane: LaneIndex;
      x: number;
      z: number;
      phaseOffset: number;
    }
    const magnetPickupPool: PooledMagnetPickup[] = [];
    for (let i = 0; i < 2; i++) {
      const magRig = buildCartoonMagnetPickupMesh();
      magRig.root.visible = false;
      magnetPickupPool.push({
        root: magRig.root,
        spinVisual: magRig.spinVisual,
        inUse: false,
        lane: 0,
        x: 0,
        z: -60,
        phaseOffset: i * 1.45,
      });
    }
    let magnetSpawnTimer = 16.0;

    const attachMagnetPickup = (mag: PooledMagnetPickup) => {
      mag.inUse = true;
      mag.root.visible = true;
      if (!mag.root.parent) {
        scene.add(mag.root);
      }
    };

    const eraseMagnetPickup = (mag: PooledMagnetPickup) => {
      mag.inUse = false;
      mag.root.visible = false;
      if (mag.root.parent) {
        scene.remove(mag.root);
      }
    };

    // Campo de Distorção Espacial com Aberração Cromática Suave ao redor do Motoboy / Caramelo (Ímã Ativo!)
    const magnetAuraGroup = new THREE.Group();
    const magnetAuraUniforms = {
      uTime: { value: 0 },
      uIntensity: { value: 0 },
    };
    const magnetDistortionGeo = new THREE.SphereGeometry(1.52, 28, 20);
    const magnetDistortionMat = new THREE.ShaderMaterial({
      uniforms: magnetAuraUniforms,
      transparent: true,
      depthWrite: false,
      side: THREE.FrontSide,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        uniform float uTime;
        uniform float uIntensity;
        varying vec3 vNormalView;
        varying vec3 vViewPos;
        varying vec3 vLocalPos;
        void main() {
          vLocalPos = position;
          float ripple = sin(position.y * 5.6 - uTime * 7.2) * cos(position.x * 5.2 + uTime * 5.8)
                       + sin(position.z * 6.4 + uTime * 6.4) * 0.5;
          vec3 warped = position + normal * (ripple * 0.068 * uIntensity);
          vec4 mvPos = modelViewMatrix * vec4(warped, 1.0);
          vViewPos = -mvPos.xyz;
          vNormalView = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * mvPos;
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uIntensity;
        varying vec3 vNormalView;
        varying vec3 vViewPos;
        varying vec3 vLocalPos;
        void main() {
          vec3 V = normalize(vViewPos);
          vec3 N = normalize(vNormalView);
          float ndotv = clamp(abs(dot(N, V)), 0.0, 1.0);
          float fresnel = pow(1.0 - ndotv, 2.35);
          float swirl = sin(atan(vLocalPos.z, vLocalPos.x) * 4.0 + vLocalPos.y * 4.5 - uTime * 5.4);
          // Aberração cromática bem suave nos comprimentos de onda R/G/B (sem cobrir o personagem!)
          float shiftR = pow(1.0 - clamp(ndotv + 0.035 * swirl, 0.0, 1.0), 2.25);
          float shiftG = fresnel;
          float shiftB = pow(1.0 - clamp(ndotv - 0.045 * swirl, 0.0, 1.0), 2.15);
          vec3 chromCol = vec3(
            0.35 * shiftR + 0.25 * shiftG,
            0.78 * shiftG + 0.16 * shiftR,
            1.00 * shiftB + 0.18 * fresnel
          );
          float waveBand = 0.72 + 0.28 * sin(vLocalPos.y * 7.2 - uTime * 9.0);
          float alpha = (fresnel * 0.42 + smoothstep(0.55, 0.98, fresnel) * 0.14) * waveBand * uIntensity;
          gl_FragColor = vec4(chromCol, clamp(alpha, 0.0, 0.48));
        }
      `,
    });
    const magnetRippleGeo = new THREE.RingGeometry(0.48, 2.05, 44).rotateX(-Math.PI / 2);
    const magnetRippleMat = new THREE.ShaderMaterial({
      uniforms: magnetAuraUniforms,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      vertexShader: `
        uniform float uTime;
        varying vec2 vPos2;
        void main() {
          vPos2 = position.xz;
          float r = length(vPos2);
          float waveY = sin(r * 7.0 - uTime * 8.0) * 0.035;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position.x, position.y + waveY, position.z, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        uniform float uIntensity;
        varying vec2 vPos2;
        void main() {
          float r = length(vPos2);
          float a = atan(vPos2.y, vPos2.x);
          float fadeEdge = smoothstep(0.48, 0.85, r) * (1.0 - smoothstep(1.55, 2.05, r));
          float ringR = 0.5 + 0.5 * sin(r * 13.5 - uTime * 9.2 + a * 2.0 + 0.35);
          float ringG = 0.5 + 0.5 * sin(r * 13.5 - uTime * 9.2 + a * 2.0);
          float ringB = 0.5 + 0.5 * sin(r * 13.5 - uTime * 9.2 + a * 2.0 - 0.35);
          vec3 col = vec3(ringR * 0.45, ringG * 0.88, ringB * 1.0) * 0.85 + vec3(0.18, 0.55, 0.95) * 0.25;
          gl_FragColor = vec4(col, fadeEdge * 0.38 * uIntensity);
        }
      `,
    });
    const magnetBubbleMesh = new THREE.Mesh(magnetDistortionGeo, magnetDistortionMat);
    magnetBubbleMesh.position.y = 0.95;
    const magnetRippleMesh = new THREE.Mesh(magnetRippleGeo, magnetRippleMat);
    magnetRippleMesh.position.y = -0.02;
    sceneDisposableGeos.push(magnetDistortionGeo, magnetRippleGeo);
    sceneDisposableMats.push(magnetDistortionMat, magnetRippleMat);
    magnetAuraGroup.add(magnetBubbleMesh, magnetRippleMesh);
    magnetAuraGroup.visible = false;
    scene.add(magnetAuraGroup);

    // Rastros luminosos mostrando a trajetória das moedas seguindo o Motoboy ou ossos seguindo o Caramelo!
    const MAX_MAGNET_TRAILS = 140;
    const magnetTrailGeo = new THREE.SphereGeometry(0.068, 6, 6);
    const magnetTrailMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.92,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const magnetTrailInstanced = new THREE.InstancedMesh(magnetTrailGeo, magnetTrailMat, MAX_MAGNET_TRAILS);
    magnetTrailInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    magnetTrailInstanced.frustumCulled = false;
    magnetTrailInstanced.visible = false;
    const _trailDummy = new THREE.Object3D();
    const _trailLookVec = new THREE.Vector3();
    const _trailCol = new THREE.Color();
    for (let i = 0; i < MAX_MAGNET_TRAILS; i++) {
      _trailDummy.scale.set(0, 0, 0);
      _trailDummy.updateMatrix();
      magnetTrailInstanced.setMatrixAt(i, _trailDummy.matrix);
      magnetTrailInstanced.setColorAt(i, _trailCol.setHex(0x38bdf8));
    }
    sceneDisposableGeos.push(magnetTrailGeo);
    sceneDisposableMats.push(magnetTrailMat);
    scene.add(magnetTrailInstanced);

    const magnetTrailPool = Array.from({ length: MAX_MAGNET_TRAILS }, () => ({
      active: false,
      age: 0,
      life: 0.32,
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      tx: 0,
      ty: 0,
      tz: 0,
      streakLen: 0.35,
    }));
    let magnetTrailCursor = 0;

    const spawnMagnetTrailSegment = (
      fromX: number,
      fromY: number,
      fromZ: number,
      toX: number,
      toY: number,
      toZ: number,
      primaryHex: number,
      accentHex: number,
      count = 2
    ) => {
      const dx = toX - fromX;
      const dy = toY - fromY;
      const dz = toZ - fromZ;
      const dist = Math.hypot(dx, dy, dz);
      if (dist < 0.08) return;
      const invD = 1 / dist;
      const stepCount = Math.min(3, Math.max(1, count));
      for (let k = 0; k < stepCount; k++) {
        const idx = magnetTrailCursor;
        magnetTrailCursor = (magnetTrailCursor + 1) % MAX_MAGNET_TRAILS;
        const p = magnetTrailPool[idx];
        const tFrac = k / stepCount;
        const fracAlong = Math.min(0.65, tFrac * 0.22);
        p.active = true;
        p.age = 0;
        p.life = 0.26 + k * 0.05;
        p.x = fromX + dx * fracAlong;
        p.y = fromY + dy * fracAlong;
        p.z = fromZ + dz * fracAlong;
        p.vx = dx * invD * 4.2;
        p.vy = dy * invD * 4.2;
        p.vz = dz * invD * 4.2;
        p.tx = p.x + dx;
        p.ty = p.y + dy;
        p.tz = p.z + dz;
        p.streakLen = Math.min(4.8, Math.max(1.8, dist * 0.95));
        _trailCol.setHex(k === 0 ? primaryHex : accentHex);
        magnetTrailInstanced.setColorAt(idx, _trailCol);
      }
      if (magnetTrailInstanced.instanceColor) {
        magnetTrailInstanced.instanceColor.needsUpdate = true;
      }
    };

    const updateMagnetTrails = (dtStep: number) => {
      let anyActive = false;
      for (let i = 0; i < MAX_MAGNET_TRAILS; i++) {
        const p = magnetTrailPool[i];
        if (!p.active) continue;
        p.age += dtStep;
        if (p.age >= p.life) {
          p.active = false;
          _trailDummy.scale.set(0, 0, 0);
          _trailDummy.updateMatrix();
          magnetTrailInstanced.setMatrixAt(i, _trailDummy.matrix);
          continue;
        }
        anyActive = true;
        p.x += p.vx * dtStep;
        p.y += p.vy * dtStep;
        p.z += p.vz * dtStep;
        const fade = 1 - p.age / p.life;
        const thickness = (0.35 + fade * 0.85);
        _trailDummy.position.set(p.x, p.y, p.z);
        _trailLookVec.set(p.tx, p.ty, p.tz);
        _trailDummy.lookAt(_trailLookVec);
        _trailDummy.scale.set(thickness, thickness, p.streakLen * (0.45 + fade * 0.75));
        _trailDummy.updateMatrix();
        magnetTrailInstanced.setMatrixAt(i, _trailDummy.matrix);
      }
      magnetTrailInstanced.visible = anyActive;
      if (anyActive) {
        magnetTrailInstanced.instanceMatrix.needsUpdate = true;
      }
    };

    const clearMagnetTrails = () => {
      for (let i = 0; i < MAX_MAGNET_TRAILS; i++) {
        magnetTrailPool[i].active = false;
        _trailDummy.scale.set(0, 0, 0);
        _trailDummy.updateMatrix();
        magnetTrailInstanced.setMatrixAt(i, _trailDummy.matrix);
      }
      magnetTrailInstanced.visible = false;
      magnetTrailInstanced.instanceMatrix.needsUpdate = true;
    };

    // Aura Cartoon de Imunidade (30s), Helicóptero Brasileiro de Resgate Aéreo (8s) e Rig de Renascimento (Segunda Chance)
    const immunityShieldRig = buildImmunityShieldRig();
    scene.add(immunityShieldRig.root);
    const rescueHeliRig = buildRescueHelicopterRig();
    rescueHeliRig.root.scale.setScalar(0.78);
    rescueHeliRig.root.visible = false;
    scene.add(rescueHeliRig.root);

    const reviveRebirthGroup = new THREE.Group();
    reviveRebirthGroup.visible = false;
    const reviveRingGeo = new THREE.RingGeometry(0.65, 1.05, 32);
    const reviveRingMat = new THREE.MeshBasicMaterial({
      color: 0xfde047,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const reviveGroundRing = new THREE.Mesh(reviveRingGeo, reviveRingMat);
    reviveGroundRing.rotation.x = -Math.PI / 2;
    reviveGroundRing.position.y = 0.08;
    reviveRebirthGroup.add(reviveGroundRing);

    const reviveHaloGeo = new THREE.TorusGeometry(0.95, 0.085, 10, 32);
    const reviveHaloMat = new THREE.MeshBasicMaterial({
      color: 0xfef08a,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const reviveHaloRing = new THREE.Mesh(reviveHaloGeo, reviveHaloMat);
    reviveHaloRing.rotation.x = Math.PI / 2;
    reviveHaloRing.position.y = 0.55;
    reviveRebirthGroup.add(reviveHaloRing);

    const reviveBeamGeo = new THREE.CylinderGeometry(0.16, 0.34, 3.6, 12, 1, true);
    const reviveBeamMat = new THREE.MeshBasicMaterial({
      color: 0xfef9c3,
      transparent: true,
      opacity: 0.42,
      side: THREE.DoubleSide,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    const revivePillars: THREE.Mesh[] = [];
    for (let rp = 0; rp < 4; rp++) {
      const pMesh = new THREE.Mesh(reviveBeamGeo, reviveBeamMat);
      const ang = (rp / 4) * Math.PI * 2;
      pMesh.position.set(Math.cos(ang) * 0.88, 1.6, Math.sin(ang) * 0.88);
      reviveRebirthGroup.add(pMesh);
      revivePillars.push(pMesh);
    }
    scene.add(reviveRebirthGroup);

    // 10F. Efeito Discreto e Limpo na Coleta de Dinheiro (Item 2: Removidas as fitas e partículas compridas!)
    const MAX_CASH_BURST = 12;
    const cashBurstGeo = new THREE.OctahedronGeometry(0.042, 0);
    const cashBurstMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    const cashBurstInstanced = new THREE.InstancedMesh(cashBurstGeo, cashBurstMat, MAX_CASH_BURST);
    cashBurstInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    cashBurstInstanced.frustumCulled = false;
    const _burstDummy = new THREE.Object3D();
    const _burstCol = new THREE.Color();
    for (let i = 0; i < MAX_CASH_BURST; i++) {
      _burstDummy.scale.set(0, 0, 0);
      _burstDummy.updateMatrix();
      cashBurstInstanced.setMatrixAt(i, _burstDummy.matrix);
      cashBurstInstanced.setColorAt(i, _burstCol.setHex(0xfde047));
    }
    scene.add(cashBurstInstanced);

    const cashBurstPool = Array.from({ length: MAX_CASH_BURST }, () => ({
      active: false,
      age: 0,
      life: 0.24,
      x: 0,
      y: 0,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      rx: 0,
      ry: 0,
      rz: 0,
      vrx: 0,
      vry: 0,
    }));
    let cashBurstCursor = 0;

    const triggerCustomColorBurst = (
      bx: number,
      by: number,
      bz: number,
      primaryHex: number,
      accentHex: number,
      count = 4
    ) => {
      const safeCount = Math.min(4, count);
      for (let k = 0; k < safeCount; k++) {
        const p = cashBurstPool[cashBurstCursor];
        const idx = cashBurstCursor;
        cashBurstCursor = (cashBurstCursor + 1) % MAX_CASH_BURST;
        const ang = (k / safeCount) * Math.PI * 2 + Math.random() * 0.25;
        const spd = 1.1 + Math.random() * 0.9;
        p.active = true;
        p.age = 0;
        p.life = 0.22 + Math.random() * 0.08;
        p.x = bx + (Math.random() - 0.5) * 0.12;
        p.y = by + Math.random() * 0.1;
        p.z = bz + (Math.random() - 0.5) * 0.12;
        p.vx = Math.cos(ang) * spd;
        p.vy = 1.8 + Math.random() * 1.2;
        p.vz = Math.sin(ang) * spd * 0.5;
        p.rx = Math.random() * Math.PI;
        p.ry = Math.random() * Math.PI;
        p.rz = Math.random() * Math.PI;
        p.vrx = 4;
        p.vry = 5;

        _burstCol.setHex(k % 2 === 0 ? primaryHex : accentHex);
        cashBurstInstanced.setColorAt(idx, _burstCol);
      }
      if (cashBurstInstanced.instanceColor) {
        cashBurstInstanced.instanceColor.needsUpdate = true;
      }
    };

    const triggerCashPickupBurst = (bx: number, by: number, bz: number, denom: CashDenomination) => {
      const mainHex =
        denom === 200 ? 0xbe123c : denom === 100 ? 0x38bdf8 : denom === 50 ? 0xf97316 : 0xf43f5e;
      triggerCustomColorBurst(bx, by, bz, mainHex, 0xfde047, 4);
    };

    const updateCashPickupBurst = (dtStep: number) => {
      let anyDirty = false;
      for (let i = 0; i < MAX_CASH_BURST; i++) {
        const p = cashBurstPool[i];
        if (!p.active) continue;
        anyDirty = true;
        p.age += dtStep;
        if (p.age >= p.life) {
          p.active = false;
          _burstDummy.scale.set(0, 0, 0);
          _burstDummy.updateMatrix();
          cashBurstInstanced.setMatrixAt(i, _burstDummy.matrix);
          continue;
        }
        p.vy -= 13.5 * dtStep;
        p.x += p.vx * dtStep;
        p.y += p.vy * dtStep;
        p.z += p.vz * dtStep;
        p.rx += p.vrx * dtStep;
        p.ry += p.vry * dtStep;

        const t = p.age / p.life;
        const s = Math.sin(Math.min(1, t * 4.5) * Math.PI * 0.5) * (1 - t * 0.85) * 1.25;
        _burstDummy.position.set(p.x, p.y, p.z);
        _burstDummy.rotation.set(p.rx, p.ry, p.rz);
        _burstDummy.scale.setScalar(Math.max(0.01, s));
        _burstDummy.updateMatrix();
        cashBurstInstanced.setMatrixAt(i, _burstDummy.matrix);
      }
      if (anyDirty) {
        cashBurstInstanced.instanceMatrix.needsUpdate = true;
      }
    };

    const clearCashPickupBurst = () => {
      for (let i = 0; i < MAX_CASH_BURST; i++) {
        cashBurstPool[i].active = false;
        _burstDummy.scale.set(0, 0, 0);
        _burstDummy.updateMatrix();
        cashBurstInstanced.setMatrixAt(i, _burstDummy.matrix);
      }
      cashBurstInstanced.instanceMatrix.needsUpdate = true;
    };

    // 10F-2. Item 7: 2 a 3 Cédulas 3D Escalonadas Subindo Suavemente Acima da Cabeça do Motoboy (Zero Acúmulo / Zero GC!)
    const HEAD_NOTE_POOL_SIZE = 12;
    interface ActiveHeadBanknote {
      rig: FloatingHeadBanknoteRig;
      active: boolean;
      age: number;
      life: number;
      offsetX: number;
      offsetY: number;
      spinSpeed: number;
      spinPhase: number;
      hexColor: number;
    }
    const headNotePool: ActiveHeadBanknote[] = [];
    for (let i = 0; i < HEAD_NOTE_POOL_SIZE; i++) {
      const rig = buildFloatingHeadBanknote();
      scene.add(rig.root);
      headNotePool.push({
        rig,
        active: false,
        age: 0,
        life: 0.78,
        offsetX: 0,
        offsetY: 1.76,
        spinSpeed: 2.8,
        spinPhase: i * 0.7,
        hexColor: 0x34d399,
      });
    }
    let headNoteCursor = 0;

    interface PendingHeadNoteSpawn {
      active: boolean;
      delay: number;
      offsetX: number;
      hexColor: number;
    }
    const pendingHeadNotes: PendingHeadNoteSpawn[] = Array.from({ length: 12 }, () => ({
      active: false,
      delay: 0,
      offsetX: 0,
      hexColor: 0x34d399,
    }));
    let pendingHeadCursor = 0;

    const getDenomVisualHex = (denom: CashDenomination): number =>
      denom === 200 ? 0xfbbf24 : denom === 100 ? 0x38bdf8 : denom === 50 ? 0xf97316 : 0xf43f5e;

    const enqueueStaggeredHeadBanknotes = (denom: CashDenomination) => {
      const noteCount = denom >= 100 ? 3 : 2;
      const hex = getDenomVisualHex(denom);
      for (let k = 0; k < noteCount; k++) {
        const slot = pendingHeadNotes[pendingHeadCursor];
        pendingHeadCursor = (pendingHeadCursor + 1) % pendingHeadNotes.length;
        slot.active = true;
        slot.delay = k * 0.095; // Escalonamento suave (95ms entre notas — nunca aparecem todas juntas!)
        slot.offsetX = (k - (noteCount - 1) * 0.5) * 0.22 + (Math.random() - 0.5) * 0.05;
        slot.hexColor = hex;
      }
    };

    const updateStaggeredHeadBanknotes = (dtStep: number, riderX: number, riderY: number, visibleAllowed: boolean) => {
      for (let i = 0; i < pendingHeadNotes.length; i++) {
        const q = pendingHeadNotes[i];
        if (!q.active) continue;
        q.delay -= dtStep;
        if (q.delay <= 0) {
          q.active = false;
          const note = headNotePool[headNoteCursor];
          headNoteCursor = (headNoteCursor + 1) % HEAD_NOTE_POOL_SIZE;
          note.active = true;
          note.age = 0;
          note.life = 0.78;
          note.offsetX = q.offsetX;
          note.offsetY = 1.74;
          note.spinSpeed = (Math.random() < 0.5 ? 1 : -1) * (2.4 + Math.random() * 1.1);
          note.spinPhase = Math.random() * Math.PI * 2;
          note.hexColor = q.hexColor;
          note.rig.setAppearance(q.hexColor, 1.0);
          note.rig.root.visible = visibleAllowed;
        }
      }

      for (let i = 0; i < HEAD_NOTE_POOL_SIZE; i++) {
        const n = headNotePool[i];
        if (!n.active) continue;
        n.age += dtStep;
        if (n.age >= n.life || !visibleAllowed) {
          if (n.age >= n.life) {
            n.active = false;
            n.rig.root.visible = false;
          } else {
            n.rig.root.visible = false;
          }
          continue;
        }
        const t = n.age / n.life;
        const popIn = Math.min(1, t / 0.16);
        const fadeOut = 1.0 - THREE.MathUtils.smoothstep(t, 0.42, 1.0);
        const riseY = riderY + n.offsetY + t * 1.08;
        const swayX = Math.sin(n.age * 7.5 + n.spinPhase) * 0.055;
        n.rig.root.visible = true;
        n.rig.root.position.set(riderX + n.offsetX + swayX, riseY, -0.04);
        n.rig.root.rotation.set(
          0.32 + Math.sin(n.age * 6.0) * 0.14,
          n.spinPhase + n.age * n.spinSpeed,
          Math.cos(n.age * 5.2 + n.spinPhase) * 0.15,
        );
        n.rig.root.scale.setScalar(0.88 * popIn * (0.85 + 0.15 * fadeOut));
        n.rig.setAppearance(n.hexColor, fadeOut);
      }
    };

    const clearHeadBanknotes = () => {
      for (let i = 0; i < pendingHeadNotes.length; i++) pendingHeadNotes[i].active = false;
      for (let i = 0; i < HEAD_NOTE_POOL_SIZE; i++) {
        headNotePool[i].active = false;
        headNotePool[i].rig.root.visible = false;
      }
    };

    // 10G. Pool de Tampas de Bueiro Explosivas na Pista (! Vermelho -> Tampa Voa -> Jato de Água Cartoon -> -1 Vida!)
    interface PooledManholeHazard {
      rig: CartoonManholeHazardRig;
      inUse: boolean;
      erupted: boolean;
      damagedPlayer: boolean;
      splashedLens: boolean;
      lane: LaneIndex;
      x: number;
      z: number;
      eruptAge: number;
      lidX: number;
      lidY: number;
      lidZ: number;
      lidVx: number;
      lidVy: number;
      lidVz: number;
      lidSpinX: number;
      lidSpinZ: number;
    }

    const manholePool: PooledManholeHazard[] = [];
    for (let i = 0; i < 5; i++) {
      const rig = buildCartoonManholeHazard();
      if (isInferno) {
        // No Modo Extremo / Mapa Inferno, transforma o jato de água convencional em um Ataque de Lava Cartoon!
        let meshCounter = 0;
        const lavaPalette = [0xfef08a, 0xfacc15, 0xf97316, 0xef4444, 0x1c1917];
        const lavaColTmp = new THREE.Color();
        rig.geyserGroup.traverse((obj) => {
          const mesh = obj as THREE.Mesh;
          if (!mesh.isMesh) return;
          if (mesh === rig.sideDropletInst) {
            const m = (mesh.material as THREE.MeshToonMaterial).clone();
            m.color.setHex(0xffffff);
            m.emissive.setHex(0xef4444);
            m.emissiveIntensity = 0.72;
            applyWorldCurvatureToMaterial(m);
            mesh.material = m;
            for (let d = 0; d < rig.sideDropletMeta.length; d++) {
              lavaColTmp.setHex(lavaPalette[d % 4]);
              rig.sideDropletInst.setColorAt(d, lavaColTmp);
            }
            if (rig.sideDropletInst.instanceColor) rig.sideDropletInst.instanceColor.needsUpdate = true;
            return;
          }
          const m = (mesh.material as THREE.Material).clone() as THREE.MeshStandardMaterial & THREE.MeshBasicMaterial;
          if (m.side !== THREE.BackSide) {
            const chosenHex = lavaPalette[meshCounter % lavaPalette.length];
            meshCounter++;
            if (m.color) m.color.setHex(chosenHex);
            if ('emissive' in m && m.emissive) {
              m.emissive.setHex(chosenHex === 0x1c1917 ? 0x991b1b : chosenHex);
              m.emissiveIntensity = 0.85;
            }
          }
          mesh.material = m;
        });
      }
      rig.root.visible = false;
      manholePool.push({
        rig,
        inUse: false,
        erupted: false,
        damagedPlayer: false,
        splashedLens: false,
        lane: 0,
        x: 0,
        z: -80,
        eruptAge: 0,
        lidX: 0,
        lidY: 0.052,
        lidZ: 0,
        lidVx: 0,
        lidVy: 0,
        lidVz: 0,
        lidSpinX: 0,
        lidSpinZ: 0,
      });
    }
    let manholeSpawnTimer = 3.2;

    const attachManhole = (mh: PooledManholeHazard) => {
      mh.inUse = true;
      mh.erupted = false;
      mh.damagedPlayer = false;
      mh.splashedLens = false;
      mh.eruptAge = 0;
      mh.lidX = 0;
      mh.lidY = 0.052;
      mh.lidZ = 0;
      mh.rig.lidGroup.visible = true;
      mh.rig.lidGroup.position.set(0, 0.052, 0);
      mh.rig.lidGroup.rotation.set(0, 0, 0);
      mh.rig.exclamationGroup.visible = true;
      mh.rig.warningRing.visible = true;
      mh.rig.geyserGroup.visible = false;
      mh.rig.root.visible = true;
      if (!mh.rig.root.parent) {
        scene.add(mh.rig.root);
      }
    };

    const eraseManhole = (mh: PooledManholeHazard) => {
      mh.inUse = false;
      mh.rig.root.visible = false;
      if (mh.rig.root.parent) {
        scene.remove(mh.rig.root);
      }
    };

    const spawnStreetManholeHazard = (customZ?: number) => {
      let freeMh: PooledManholeHazard | null = null;
      for (let i = 0; i < manholePool.length; i++) {
        if (!manholePool[i].inUse) {
          freeMh = manholePool[i];
          break;
        }
      }
      if (!freeMh) return;

      const spawnZ = customZ ?? -(92.0 + Math.random() * 18.0);
      const laneOrder: LaneIndex[] = [-1, 0, 1];
      for (let i = laneOrder.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = laneOrder[i];
        laneOrder[i] = laneOrder[j];
        laneOrder[j] = tmp;
      }

      let chosenLane: LaneIndex | null = null;
      for (const ln of laneOrder) {
        let blocked = false;
        for (let i = 0; i < trafficPool.length; i++) {
          const v = trafficPool[i];
          if (v.inUse && v.lane === ln && Math.abs(v.z - spawnZ) < 16.0) {
            blocked = true;
            break;
          }
        }
        if (!blocked) {
          for (let i = 0; i < manholePool.length; i++) {
            const m = manholePool[i];
            if (m.inUse && Math.abs(m.z - spawnZ) < 28.0) {
              blocked = true;
              break;
            }
          }
        }
        if (!blocked) {
          chosenLane = ln;
          break;
        }
      }

      if (chosenLane === null) return;
      freeMh.lane = chosenLane;
      freeMh.x = laneToX(chosenLane);
      freeMh.z = spawnZ;
      attachManhole(freeMh);
    };

    const seedInitialManholes = () => {
      for (let i = 0; i < manholePool.length; i++) {
        eraseManhole(manholePool[i]);
      }
      spawnStreetManholeHazard(-56.0);
      manholeSpawnTimer = 4.2;
    };

    // 10H. Respingos de Água / Lava Translúcidos e Iluminados de Múltiplos Tamanhos (Zero GC, 1 Draw Call!)
    const WATER_SPLASH_POOL = 42;
    const waterSplashGeo = new THREE.IcosahedronGeometry(0.085, 1);
    const waterSplashMat = new THREE.MeshStandardMaterial({
      color: isInferno ? 0xfef08a : 0xe0f2fe,
      emissive: isInferno ? 0xf97316 : 0x38bdf8,
      emissiveIntensity: isInferno ? 0.85 : 0.28,
      roughness: 0.08,
      metalness: 0.12,
      transparent: true,
      opacity: isInferno ? 0.92 : 0.78,
      depthWrite: false,
    });
    const waterSplashInstanced = new THREE.InstancedMesh(
      waterSplashGeo,
      waterSplashMat,
      WATER_SPLASH_POOL
    );
    waterSplashInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    waterSplashInstanced.frustumCulled = false;
    const wsActive = new Uint8Array(WATER_SPLASH_POOL);
    const wsAge = new Float32Array(WATER_SPLASH_POOL);
    const wsLife = new Float32Array(WATER_SPLASH_POOL);
    const wsX = new Float32Array(WATER_SPLASH_POOL);
    const wsY = new Float32Array(WATER_SPLASH_POOL);
    const wsZ = new Float32Array(WATER_SPLASH_POOL);
    const wsVx = new Float32Array(WATER_SPLASH_POOL);
    const wsVy = new Float32Array(WATER_SPLASH_POOL);
    const wsVz = new Float32Array(WATER_SPLASH_POOL);
    const wsScale = new Float32Array(WATER_SPLASH_POOL);
    let wsCursor = 0;
    for (let i = 0; i < WATER_SPLASH_POOL; i++) {
      waterSplashInstanced.setMatrixAt(i, _particleZeroMatrix);
      waterSplashInstanced.setColorAt(
        i,
        _tmpColor.setHex(
          isInferno
            ? i % 3 === 0
              ? 0xfef08a
              : i % 3 === 1
                ? 0xf97316
                : 0xef4444
            : i % 3 === 0
              ? 0xffffff
              : i % 3 === 1
                ? 0x7dd3fc
                : 0x38bdf8
        )
      );
    }
    if (waterSplashInstanced.instanceColor) waterSplashInstanced.instanceColor.needsUpdate = true;
    scene.add(waterSplashInstanced);

    const emitDirectionalWaterSplash = (
      ox: number,
      oy: number,
      oz: number,
      playerSpeedMs: number,
      playerLatVx: number,
      count: number
    ) => {
      for (let k = 0; k < count; k++) {
        const idx = wsCursor;
        wsCursor = (wsCursor + 1) % WATER_SPLASH_POOL;
        wsActive[idx] = 1;
        wsAge[idx] = 0;
        wsLife[idx] = 0.45 + Math.random() * 0.36;
        wsX[idx] = ox + (Math.random() - 0.5) * 0.55;
        wsY[idx] = oy + Math.random() * 0.65;
        wsZ[idx] = oz + (Math.random() - 0.5) * 0.45;
        // Respingos acompanham a direção do movimento do personagem e espirram rumo à câmera!
        wsVx[idx] = playerLatVx * 0.42 + (Math.random() - 0.5) * 4.8;
        wsVy[idx] = 3.2 + Math.random() * 4.8 + playerSpeedMs * 0.08;
        wsVz[idx] = 3.4 + playerSpeedMs * 0.24 + Math.random() * 3.8;
        // Gotas e jatos de diferentes tamanhos (pequenas névoas até gotas graúdas!)
        wsScale[idx] = 0.38 + Math.pow(Math.random(), 1.6) * 1.65;
      }
    };

    const updateWaterSplashParticles = (dtStep: number) => {
      let dirty = false;
      for (let i = 0; i < WATER_SPLASH_POOL; i++) {
        if (!wsActive[i]) continue;
        dirty = true;
        wsAge[i] += dtStep;
        if (wsAge[i] >= wsLife[i] || wsZ[i] > 5.4) {
          wsActive[i] = 0;
          waterSplashInstanced.setMatrixAt(i, _particleZeroMatrix);
          continue;
        }
        wsVy[i] -= 16.5 * dtStep;
        wsX[i] += wsVx[i] * dtStep;
        wsY[i] += wsVy[i] * dtStep;
        wsZ[i] += wsVz[i] * dtStep;
        if (wsY[i] < 0.04) {
          wsY[i] = 0.04;
          wsVy[i] = Math.abs(wsVy[i]) * 0.28;
        }
        const t = wsAge[i] / wsLife[i];
        const env = (1.0 - t * 0.85) * wsScale[i];
        _particleDummy.position.set(wsX[i], wsY[i], wsZ[i]);
        // Alonga levemente na direção do jato/movimento para leitura fluida
        _particleDummy.rotation.set(wsVy[i] * 0.06, 0, -wsVx[i] * 0.08);
        _particleDummy.scale.set(env * 0.85, env * 1.28, env * 0.95);
        _particleDummy.updateMatrix();
        waterSplashInstanced.setMatrixAt(i, _particleDummy.matrix);
      }
      if (dirty) {
        waterSplashInstanced.instanceMatrix.needsUpdate = true;
      }
    };

    const clearWaterSplashParticles = () => {
      wsActive.fill(0);
      for (let i = 0; i < WATER_SPLASH_POOL; i++) {
        waterSplashInstanced.setMatrixAt(i, _particleZeroMatrix);
      }
      waterSplashInstanced.instanceMatrix.needsUpdate = true;
    };

    // 10H-2. Respingos de Barro Cartoon nas Rodas da Moto & Patas (Amazônia / Pistas de Lama — Zero GC!)
    const MUD_SPLASH_POOL = 36;
    const mudSplashGeo = new THREE.IcosahedronGeometry(0.072, 0);
    const mudSplashMat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    const mudSplashInstanced = new THREE.InstancedMesh(mudSplashGeo, mudSplashMat, MUD_SPLASH_POOL);
    mudSplashInstanced.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    mudSplashInstanced.frustumCulled = false;
    const msActive = new Uint8Array(MUD_SPLASH_POOL);
    const msAge = new Float32Array(MUD_SPLASH_POOL);
    const msLife = new Float32Array(MUD_SPLASH_POOL);
    const msX = new Float32Array(MUD_SPLASH_POOL);
    const msY = new Float32Array(MUD_SPLASH_POOL);
    const msZ = new Float32Array(MUD_SPLASH_POOL);
    const msVx = new Float32Array(MUD_SPLASH_POOL);
    const msVy = new Float32Array(MUD_SPLASH_POOL);
    const msVz = new Float32Array(MUD_SPLASH_POOL);
    const msScale = new Float32Array(MUD_SPLASH_POOL);
    let msCursor = 0;
    let mudEmitAcc = 0;
    let mudSplashBurstTimer = 0;
    let carameloMudLevel = mapId === 'amazonia' ? 0.14 : 0;
    const mudPalette = [0x4a2c12, 0x623c1b, 0x38200d, 0x734a24];
    for (let i = 0; i < MUD_SPLASH_POOL; i++) {
      mudSplashInstanced.setMatrixAt(i, _particleZeroMatrix);
      mudSplashInstanced.setColorAt(i, _tmpColor.setHex(mudPalette[i % mudPalette.length]));
    }
    if (mudSplashInstanced.instanceColor) mudSplashInstanced.instanceColor.needsUpdate = true;
    scene.add(mudSplashInstanced);

    const emitMudClump = (ox: number, oy: number, oz: number, speedMs: number, latVx: number, count: number) => {
      for (let k = 0; k < count; k++) {
        const idx = msCursor;
        msCursor = (msCursor + 1) % MUD_SPLASH_POOL;
        msActive[idx] = 1;
        msAge[idx] = 0;
        msLife[idx] = 0.34 + Math.random() * 0.28;
        msX[idx] = ox + (Math.random() - 0.5) * 0.26;
        msY[idx] = oy + Math.random() * 0.18;
        msZ[idx] = oz + (Math.random() - 0.5) * 0.24;
        msVx[idx] = -latVx * 0.15 + (Math.random() - 0.5) * 2.4;
        msVy[idx] = 1.9 + Math.random() * 3.1 + speedMs * 0.04;
        msVz[idx] = 2.8 + speedMs * 0.24 + Math.random() * 2.6;
        msScale[idx] = 0.55 + Math.random() * 1.15;
      }
    };

    const updateMudSplashParticles = (dtStep: number) => {
      let dirty = false;
      for (let i = 0; i < MUD_SPLASH_POOL; i++) {
        if (!msActive[i]) continue;
        dirty = true;
        msAge[i] += dtStep;
        if (msAge[i] >= msLife[i] || msZ[i] > 5.4) {
          msActive[i] = 0;
          mudSplashInstanced.setMatrixAt(i, _particleZeroMatrix);
          continue;
        }
        msVy[i] -= 18.0 * dtStep;
        msX[i] += msVx[i] * dtStep;
        msY[i] += msVy[i] * dtStep;
        msZ[i] += msVz[i] * dtStep;
        if (msY[i] < 0.03) {
          msY[i] = 0.03;
          msVy[i] = 0;
        }
        const env = (1.0 - msAge[i] / msLife[i]) * msScale[i];
        _particleDummy.position.set(msX[i], msY[i], msZ[i]);
        _particleDummy.rotation.set(msAge[i] * 8.0, msScale[i] * 2.0, -msVx[i] * 0.3);
        _particleDummy.scale.set(env, env * 0.85, env * 1.15);
        _particleDummy.updateMatrix();
        mudSplashInstanced.setMatrixAt(i, _particleDummy.matrix);
      }
      if (dirty) mudSplashInstanced.instanceMatrix.needsUpdate = true;
    };

    const clearMudSplashParticles = () => {
      msActive.fill(0);
      for (let i = 0; i < MUD_SPLASH_POOL; i++) mudSplashInstanced.setMatrixAt(i, _particleZeroMatrix);
      mudSplashInstanced.instanceMatrix.needsUpdate = true;
    };

    // 10I. Pools Exclusivos do Modo Caramelo: Ossos Brancos 3D (InstancedMesh Batching) + Carne Vermelha Estratégica (máx 3 no mapa!)
    interface PooledWhiteBone {
      inUse: boolean;
      attracting: boolean;
      visible: boolean;
      lane: LaneIndex;
      x: number;
      y: number;
      z: number;
      phaseOffset: number;
      spinY: number;
      spinYOffset: number;
    }
    const whiteBoneInstancer = createWhiteBoneInstancer(scene, 24);
    const whiteBonePool: PooledWhiteBone[] = [];
    for (let i = 0; i < 24; i++) {
      whiteBonePool.push({
        inUse: false,
        attracting: false,
        visible: false,
        lane: 0,
        x: 0,
        y: 0,
        z: -60,
        phaseOffset: i * 0.55,
        spinY: 0,
        spinYOffset: 0.56,
      });
    }
    let boneSpawnTimer = 0.6;

    const attachWhiteBone = (b: PooledWhiteBone) => {
      b.inUse = true;
      b.attracting = false;
      b.visible = true;
      b.y = 0;
      b.spinY = 0;
      b.spinYOffset = 0.56;
    };
    const eraseWhiteBone = (b: PooledWhiteBone) => {
      b.inUse = false;
      b.attracting = false;
      b.visible = false;
    };

    interface PooledRedMeat {
      root: THREE.Group;
      spinVisual: THREE.Group;
      inUse: boolean;
      lane: LaneIndex;
      x: number;
      z: number;
      phaseOffset: number;
    }
    const redMeatPool: PooledRedMeat[] = [];
    for (let i = 0; i < 3; i++) {
      const built = buildCartoonMeatMesh();
      built.root.visible = false;
      redMeatPool.push({
        root: built.root,
        spinVisual: built.spinVisual,
        inUse: false,
        lane: 0,
        x: 0,
        z: -90,
        phaseOffset: i * 1.4,
      });
    }
    let meatSpawnTimer = 5.5;

    const attachRedMeat = (m: PooledRedMeat) => {
      m.inUse = true;
      m.root.visible = true;
      if (!m.root.parent) scene.add(m.root);
    };
    const eraseRedMeat = (m: PooledRedMeat) => {
      m.inUse = false;
      m.root.visible = false;
      if (m.root.parent) scene.remove(m.root);
    };

    // Indicador Cômico Diagonal ("!" + presas) acima da cabeça do Caramelo + Faixa Vermelha Piscante no Chão (Item 5)
    const carameloWarnRig = buildCarameloAttackIndicator();
    scene.add(carameloWarnRig.root);

    const dangerGroundStrip: DangerGroundStripRig = buildDangerLaneGroundStrip();
    scene.add(dangerGroundStrip.root);

    // Item 6: Sequência Final de Briga Cômica Cartoon na Nuvem de Poeira Branca + Peças da Moto Voando!
    const brawlFinaleRig: CartoonBrawlFinaleRig = buildCartoonBrawlFinaleRig();
    scene.add(brawlFinaleRig.root);
    const brawlPartState = brawlFinaleRig.flyingParts.map(() => ({
      launched: false,
      launchDelay: 0,
      x: 0,
      y: 0.4,
      z: 0,
      vx: 0,
      vy: 0,
      vz: 0,
      rx: 0,
      ry: 0,
      rz: 0,
    }));

    // Item 8: Pool de Zonas Verdes Piscantes de Entrega de Pizza (em frente às casas dos dois lados da rua!) + Caixa Voadora 3D!
    interface PooledPizzaDeliveryZone {
      rig: PizzaDeliveryZoneRig;
      ghostRig?: InfernoGhostCustomerRig;
      side: 'left' | 'right';
      lane: LaneIndex;
      x: number;
      z: number;
      delivered: boolean;
      happyJumpTimer: number;
    }
    const PIZZA_ZONE_STEP_Z = 42.0;
    const pizzaZonePool: PooledPizzaDeliveryZone[] = [];
    for (let i = 0; i < 4; i++) {
      const side: 'left' | 'right' = i % 2 === 0 ? 'left' : 'right';
      const rig = buildPizzaDeliveryZoneRig(side, i);
      let ghostRig: InfernoGhostCustomerRig | undefined;
      if (isInferno) {
        // No Mapa Inferno, substitui o NPC convencional pelo Fantasma faminto aguardando sua libertação!
        for (const child of rig.npcGroup.children) {
          child.visible = false;
        }
        ghostRig = buildInfernoGhostCustomerGroup(side, i);
        rig.npcGroup.add(ghostRig.root);
      }
      scene.add(rig.root);
      pizzaZonePool.push({
        rig,
        ghostRig,
        side,
        lane: side === 'left' ? -1 : 1,
        x: side === 'left' ? -3.15 : 3.15,
        z: -36.0 - i * PIZZA_ZONE_STEP_Z,
        delivered: false,
        happyJumpTimer: 0,
      });
    }

    // Sistema de Libertação da Alma no Mapa Inferno (sai do fantasma -> atravessa o centro da câmera -> sobe ao céu!)
    const liberatedSoulRig: LiberatedSoulAscensionRig = buildLiberatedSoulAscensionRig();
    scene.add(liberatedSoulRig.root);
    const liberatedSoulState = {
      active: false,
      age: 0,
      duration: 2.35,
      startX: 0,
      startY: 1.25,
      startZ: 0,
    };

    const flyingPizzaBoxMesh = createSingleCartoonPizzaBoxMesh(0);
    flyingPizzaBoxMesh.scale.setScalar(1.42);
    flyingPizzaBoxMesh.visible = false;
    scene.add(flyingPizzaBoxMesh);
    const flyingPizzaState = {
      active: false,
      age: 0,
      trailTimer: 0,
      duration: 0.52,
      startX: 0,
      startY: 1.32,
      startZ: 0,
      endX: 0,
      endY: 1.18,
      endZ: 0,
      sideSign: 1 as -1 | 1,
      targetZoneIdx: -1,
    };
    let pizzaSlowMoTimer = 0;

    // Item 7: Onomatopeia Visual Cartoon de Raiva (💢 estilo anime/cartoon acima da cabeça do Motoboy na Cutscene)
    const angerVeinRig = new THREE.Group();
    angerVeinRig.visible = false;
    {
      const veinOutlineMat = new THREE.MeshBasicMaterial({ color: 0x1a0802, side: THREE.BackSide });
      const veinFillMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
      const veinHighlightMat = new THREE.MeshBasicMaterial({ color: 0xfef08a });
      for (let q = 0; q < 4; q++) {
        const branch = new THREE.Group();
        branch.rotation.z = (q * Math.PI) / 2 + Math.PI * 0.25;
        const arcGeo = new THREE.TorusGeometry(0.115, 0.028, 10, 18, Math.PI * 0.48);
        const outGeo = new THREE.TorusGeometry(0.115, 0.044, 10, 18, Math.PI * 0.52);
        const arcMesh = new THREE.Mesh(arcGeo, veinFillMat);
        const outMesh = new THREE.Mesh(outGeo, veinOutlineMat);
        const hiMesh = new THREE.Mesh(
          new THREE.TorusGeometry(0.115, 0.012, 8, 14, Math.PI * 0.36),
          veinHighlightMat
        );
        arcMesh.position.set(0.065, 0.065, 0);
        arcMesh.rotation.z = Math.PI * 1.02;
        outMesh.position.set(0.065, 0.065, -0.004);
        outMesh.rotation.z = Math.PI * 1.0;
        hiMesh.position.set(0.065, 0.065, 0.008);
        hiMesh.rotation.z = Math.PI * 1.08;
        branch.add(outMesh, arcMesh, hiMesh);
        angerVeinRig.add(branch);
      }
    }
    scene.add(angerVeinRig);

    // Item 9: Reutiliza na fuga final o mesmo sistema de fumaça já existente na movimentação pela cidade (exhaustInstanced / updateBikeExhaustAndDirt), sem criar segundo sistema duplicado.

    // 11. Moto do Jogador c/ Piloto Motoboy Cartoon + 1 Único Caramelo Cartoon (Perseguindo Dinâmico ou Jogável!)
    let playerMotoInstance: MotoInstance | null = null;
    let currentLoadedMotoId = equippedMotoRef.current || 'cg160_titan';
    let motoRequestToken = 0;

    const loadPlayerMoto = (motoId: string) => {
      const token = ++motoRequestToken;
      createMotoInstance(motoId, {
        scale: 1.0,
        castShadow: true,
        receiveShadow: true,
        riderId: equippedMotoboyRef.current,
      })
        .then((inst) => {
          if (isDisposed || token !== motoRequestToken) {
            inst.dispose();
            return;
          }
          if (playerMotoInstance) {
            scene.remove(playerMotoInstance.root);
            playerMotoInstance.dispose();
          }
          playerMotoInstance = inst;
          playerMotoInstance.setPizzaBoxCount(difficultyRef.current === 'infinite' ? 0 : pizzasLeft);
          playerMotoInstance.root.position.set(playerState.x, playerState.y, 0);
          playerMotoInstance.root.visible =
            (phaseRef.current === 'playing' || phaseRef.current === 'paused') && !isCrashing;
          scene.add(playerMotoInstance.root);
          if (shadersWarmedUp || hasWarmedGpuBuffers) {
            shadersWarmedUp = false;
            hasWarmedGpuBuffers = false;
            warmupTexQueue = null;
            warmupTexCursor = 0;
          }
        })
        .catch((err) => {
          console.warn('[RunnerCanvas] Erro ao instanciar moto do jogador:', err);
        });
    };

    loadPlayerMoto(currentLoadedMotoId);

    updateMotoRef.current = (newId: string) => {
      currentLoadedMotoId = newId;
      loadPlayerMoto(newId);
    };

    updateMotoboyRef.current = (newRiderId: MotoboyCharacterId) => {
      if (playerMotoInstance) {
        playerMotoInstance.setRider(newRiderId);
      }
    };

    // Instância 3D de 1 único Caramelo Cartoon (perseguição super dinâmica atrás da moto ou modo jogável!)
    let leadCaramelo: CarameloInstance | null = null;
    let currentLoadedDogId = '';
    let dogRequestToken = 0;
    let chaseDogX = -0.35;
    let chaseDogVelX = 0;
    let chaseLungeTimer = 2.8;
    let chaseLungeBoost = 0;
    let chaseBarkTimer = 4.5;

    const loadLeadCaramelo = (dogId: string) => {
      currentLoadedDogId = dogId;
      const token = ++dogRequestToken;
      createCarameloInstance(dogId, { targetHeight: 0.92 })
        .then((inst) => {
          if (isDisposed || token !== dogRequestToken) {
            inst.dispose();
            return;
          }
          if (leadCaramelo) {
            scene.remove(leadCaramelo.root);
            leadCaramelo.dispose();
          }
          leadCaramelo = inst;
          leadCaramelo.root.traverse((obj) => {
            if ((obj as THREE.Mesh).isMesh) {
              obj.castShadow = true;
            }
          });
          leadCaramelo.root.visible =
            (phaseRef.current === 'playing' || phaseRef.current === 'paused') && !isCrashing;
          scene.add(leadCaramelo.root);
          if (shadersWarmedUp || hasWarmedGpuBuffers) {
            shadersWarmedUp = false;
            hasWarmedGpuBuffers = false;
            warmupTexQueue = null;
            warmupTexCursor = 0;
          }
        })
        .catch((err) => {
          console.warn('[RunnerCanvas] Erro ao carregar Caramelo principal:', err);
          if (dogId !== 'caramelo_default') {
            loadLeadCaramelo('caramelo_default');
          }
        });
    };

    const resolveActivePursuerDogId = (preferredId: string): string => {
      if (isInferno || difficultyRef.current === 'extreme') {
        return isDiaboCarameloId(preferredId) ? preferredId : 'caramelo_diabo';
      }
      return preferredId || 'caramelo_default';
    };

    loadLeadCaramelo(resolveActivePursuerDogId(equippedCarameloRef.current || 'caramelo_default'));

    updateCarameloRef.current = (newDogId: string) => {
      const targetDogId = resolveActivePursuerDogId(newDogId);
      if (!leadCaramelo || currentLoadedDogId !== targetDogId) {
        loadLeadCaramelo(targetDogId);
      }
    };

    // 14. Game State, Crash Sequence State & Reset Handler
    let playerState: PlayerState = createInitialPlayerState(difficultyRef.current);
    let hitstopTimer = 0;
    let cameraTrauma = 0;
    let camRollAngle = 0; // Smooth banking angle when turning player
    let camRollImpulse = 0; // Impulse added on lane shift for cinematic sway
    let landingCamDip = 0;
    let landingCamDipVel = 0;
    let camVehicleClearY = 0;
    let jumpBufferTimer = 0;
    let prevWasInAir = false;
    let prevVelY = 0;
    let lastFootstepCycleIdx = -1;
    let hoverPulseAccum = 0;
    let lastLaneShiftSfxAt = 0;
    let lastWheelieSfxAt = 0;
    let gaitCycle = 0;
    const _trafficOccupiedLanes = new Set<number>();
    const _adjCenterA: readonly LaneIndex[] = [-1, 1];
    const _adjCenterB: readonly LaneIndex[] = [1, -1];
    const _adjEdge: readonly LaneIndex[] = [0];
    const _aiLaneDanger = [0, 0, 0];
    const _aiLaneList: readonly LaneIndex[] = [-1, 0, 1];
    let hudEmitTimer = 0;
    let inspectedShowcaseMesh: THREE.Group | null = null;
    let lastInspectedId: number | null = null;

    // Estado físico de mola-amortecedor do Grau (Empinar super fluido!) e Salto Contínuo
    const keysDown = {
      left: false,
      right: false,
      wheelie: false,
      jump: false,
    };
    let steerVelocityX = 0;
    let holdSteerTimer = 0;
    let wheelieHoldElapsed = 0;
    let wheelieAngle = 0;
    let wheelieVel = 0;
    let forkDip = 0;
    let forkDipVel = 0;

    // Estado da colisão explosiva -> Game Over c/ compartilhamento
    let isCrashing = false;
    let crashTimer = 0;
    const CRASH_SEQUENCE_DURATION = 1.18;
    let activeCrashReason = '';

    // Estados de Combate Cômico, Perseguição Dupla, Estamina, Carne & Mordida c/ Precisão (Zero GC!)
    type MotoDogAttackPhase = 'stalking' | 'warning' | 'lunging' | 'latched' | 'fire_blast' | 'laser_blast' | 'recovering';
    let motoDogAttackPhase: MotoDogAttackPhase = 'stalking';
    let motoDogAttackTimer = 5.4;
    let motoDogPhaseClock = 0;
    let motoDogWarnBlinkPhase = 0;
    let motoDogLockedX = 0;
    let motoDogStartX = 0;
    let motoDogStartZ = 1.85;
    let dodgeSuccessNonce = 0;
    let fireBlastDamagedPlayer = false;
    let fireBlastIsGroundMiss = false;
    const _diaboFireTargetVec = new THREE.Vector3();
    let motoboyBurnTimer = 0;
    let motoboyBurnEmberCooldown = 0;
    let diaboFireMissTimer = 0;
    const _carameloFireTarget = new THREE.Vector3();
    let laserBlastDamagedPlayer = false;
    let laserBlastIsGroundMiss = false;
    const _superLaserTargetVec = new THREE.Vector3();

    // Pool Zero-GC de Fogo no Asfalto para Baforadas que erram o alvo no chão!
    const groundFireScorchGeo = new THREE.CircleGeometry(0.92, 18);
    groundFireScorchGeo.rotateX(-Math.PI / 2);
    const groundFireRingGeo = new THREE.RingGeometry(0.55, 1.04, 18);
    groundFireRingGeo.rotateX(-Math.PI / 2);
    const groundFireTongueGeo = new THREE.PlaneGeometry(0.46, 0.92, 2, 4);
    groundFireTongueGeo.translate(0, 0.42, 0);
    const groundFireUniforms = { uTime: { value: 0 } };
    const groundFireScorchMat = new THREE.MeshBasicMaterial({
      color: 0x1c0804,
      transparent: true,
      opacity: 0.75,
      depthWrite: false,
    });
    const groundFireRingMat = new THREE.MeshBasicMaterial({
      color: 0xf97316,
      transparent: true,
      opacity: 0.85,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const groundFireFlameMat = new THREE.ShaderMaterial({
      uniforms: groundFireUniforms,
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
          p.x += sin(uTime * 20.0 + h * 6.5 + p.z * 6.0) * 0.07 * h;
          p.z += cos(uTime * 16.0 + h * 5.2) * 0.05 * h + 0.14 * h * h;
          gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
        }
      `,
      fragmentShader: `
        uniform float uTime;
        varying vec2 vUv;
        void main() {
          float y = clamp(vUv.y, 0.0, 1.0);
          float xc = abs(vUv.x - 0.5) * 2.0;
          float sway = sin(y * 10.0 - uTime * 24.0) * 0.25 * y;
          float shape = (1.0 - pow(y, 0.72)) * 0.96 + 0.12 * (1.0 - y);
          float d = abs(xc + sway) / max(0.11, shape);
          if (d > 1.0) discard;
          float core = smoothstep(0.62, 0.08, d) * (1.0 - smoothstep(0.24, 0.90, y));
          float mid = smoothstep(0.98, 0.30, d) * (1.0 - smoothstep(0.42, 1.0, y));
          vec3 col = mix(vec3(0.94, 0.12, 0.02), vec3(1.0, 0.54, 0.06), mid);
          col = mix(col, vec3(1.0, 0.97, 0.48), core);
          float alpha = smoothstep(1.0, 0.40, d) * (1.0 - smoothstep(0.65, 1.0, y)) * 0.94;
          gl_FragColor = vec4(col, alpha);
        }
      `,
    });
    interface PooledGroundFireScorch {
      group: THREE.Group;
      flames: THREE.Group[];
      active: boolean;
      x: number;
      z: number;
      age: number;
      maxAge: number;
      baseScale: number;
    }
    const groundFirePool: PooledGroundFireScorch[] = [];
    for (let i = 0; i < 4; i++) {
      const grp = new THREE.Group();
      grp.visible = false;
      const disc = new THREE.Mesh(groundFireScorchGeo, groundFireScorchMat);
      disc.position.y = 0.02;
      const ring = new THREE.Mesh(groundFireRingGeo, groundFireRingMat);
      ring.position.y = 0.03;
      grp.add(disc, ring);
      const flames: THREE.Group[] = [];
      for (let f = 0; f < 5; f++) {
        const fg = new THREE.Group();
        const ang = (f / 5) * Math.PI * 2;
        const rad = f === 0 ? 0.0 : 0.42;
        fg.position.set(Math.cos(ang) * rad, 0.02, Math.sin(ang) * rad * 0.85);
        fg.scale.setScalar(f === 0 ? 1.18 : 0.85);
        for (let k = 0; k < 2; k++) {
          const pl = new THREE.Mesh(groundFireTongueGeo, groundFireFlameMat);
          pl.rotation.y = k * (Math.PI * 0.5) + ang;
          fg.add(pl);
        }
        grp.add(fg);
        flames.push(fg);
      }
      groundFirePool.push({
        group: grp,
        flames,
        active: false,
        x: 0,
        z: 0,
        age: 0,
        maxAge: 2.2,
        baseScale: 1,
      });
    }
    const clearGroundFireScorches = () => {
      for (const gf of groundFirePool) {
        gf.active = false;
        gf.group.visible = false;
        scene.remove(gf.group);
      }
    };
    const triggerGroundFireScorch = (worldX: number, _worldY: number, worldZ: number, scale = 1.0) => {
      let slot = groundFirePool.find((gf) => !gf.active);
      if (!slot) {
        slot = groundFirePool.reduce((oldest, cur) => (cur.age > oldest.age ? cur : oldest), groundFirePool[0]);
      }
      slot.active = true;
      slot.x = worldX;
      slot.z = worldZ;
      slot.age = 0;
      slot.maxAge = 2.25;
      slot.baseScale = scale;
      slot.group.position.set(worldX, 0.03, worldZ);
      slot.group.scale.setScalar(0.15);
      slot.group.visible = inspectedHouseRef.current === null;
      if (slot.group.parent !== scene) {
        scene.add(slot.group);
      }
    };
    const updateGroundFireScorches = (dtStep: number, dzMove: number, curElapsed: number) => {
      groundFireUniforms.uTime.value = curElapsed;
      for (const gf of groundFirePool) {
        if (!gf.active) continue;
        gf.age += dtStep;
        gf.z += dzMove;
        if (gf.age >= gf.maxAge || gf.z > 6.5) {
          gf.active = false;
          gf.group.visible = false;
          scene.remove(gf.group);
          continue;
        }
        const lifeU = gf.age / gf.maxAge;
        const grow = lifeU < 0.14 ? lifeU / 0.14 : Math.max(0.01, 1.0 - Math.pow((lifeU - 0.14) / 0.86, 1.35));
        const s = gf.baseScale * grow;
        const surf = sampleRoadSurfaceTransform(gf.z);
        gf.group.visible = inspectedHouseRef.current === null;
        gf.group.position.set(gf.x + surf.xOffset, surf.yOffset + 0.03, gf.z);
        gf.group.rotation.set(surf.pitchX, surf.yawY, 0);
        gf.group.scale.setScalar(Math.max(0.02, s));
        for (let f = 0; f < gf.flames.length; f++) {
          const fl = gf.flames[f];
          fl.scale.y = (0.85 + Math.sin(curElapsed * 24.0 + f * 1.9) * 0.22) * (f === 0 ? 1.25 : 0.92);
        }
      }
    };
    let titleZoomClock = 0;
    let soulLiberatedNonce = 0;
    let damageScreenFlashNonce = 0;
    let wheelieShoulderZoomBlend = 0;

    let riderDamageFlashTimer = 0;
    let thermalVisionBlend = 0;

    // Estados exclusivos do Modo Caramelo (10 Vidas, Aproximação Suave, Barra de Precisão, Fuga Progressiva e Finale Poeira!)
    type CarameloBitePhase =
      | 'pursuing'
      | 'curb_fall'
      | 'precision'
      | 'impact_react'
      | 'escaping'
      | 'brawl_leap'
      | 'brawl_cloud';
    const BITE_COOLDOWN_MAX = 2.0;
    let carameloBitePhase: CarameloBitePhase = 'pursuing';
    let precisionClock = 0;
    let precisionMarkerPhase = 0;
    let precisionMarkerValue = 0;
    let bitePrepBlend = 0;
    let biteStrikeTimer = 0;
    let carameloEyeLaserTimer = 0;
    const CARAMELO_EYE_LASER_DUR = 0.64;
    let carameloEyeLaserMissed = false;
    const _carameloEyeLaserTarget = new THREE.Vector3();
    let biteResultNonce = 0;
    let biteLastResult: {
      quality: BitePrecisionQuality;
      nonce: number;
      variant?: 'snap_bite' | 'spin_whip' | 'alpha_pounce';
    } | null = null;
    let impactReactTimer = 0;

    let bonesCollectedRun = 0;
    let carameloStamina = 100;
    let meatBoostTimer = 0;
    let biteCooldownTimer = 0;
    let carameloBiteLungeTimer = 0;
    let isBiteCurrentlyReady = false;

    let aiMotoLane: LaneIndex = 0;
    let aiMotoX = 0;
    let aiMotoVelX = 0;
    let aiMotoZ = -12.6;
    let aiMotoEscapeVel = 0;
    const aiMotoMaxHp = 10;
    let aiMotoHp = 10;
    let motoboysDefeated = 0;
    let chasePressure = 0;
    let aiMotoEscapeTimer = 0;
    let aiMotoRespawnTimer = 0;
    let aiDecisionCooldown = 0;
    let aiSmoothTargetX = 0;
    let aiCurbScrapeMeter = 0;
    let aiCurbScrapeSide: -1 | 1 = 1;
    let aiCurbWobbleClock = 0;
    let aiCurbFallTimer = 0;
    let aiCurbSparkCooldown = 0;
    let aiCurbTipRoll = 0;
    let aiCurbBarWobble = 0;

    let brawlClock = 0;
    let brawlStartX = 0;
    let brawlStartZ = 0;
    let brawlCenterX = 0;
    let brawlCenterZ = -4.2;

    const hasSeenEasyTutorial = (): boolean => {
      try {
        return typeof window !== 'undefined' && window.localStorage?.getItem(EASY_TUTORIAL_SEEN_STORAGE_KEY) === '1';
      } catch {
        return false;
      }
    };
    const markEasyTutorialSeen = () => {
      try {
        if (typeof window !== 'undefined') {
          window.localStorage?.setItem(EASY_TUTORIAL_SEEN_STORAGE_KEY, '1');
        }
      } catch {}
    };

    // Item 2: Estado do Tutorial Cinematográfico Jogável em Câmera Lenta ("Agora se vire hahaha...")
    // Somente roda na primeira vez no modo Fácil; desativado em Médio, Difícil, Infinito e Hardcore/Inferno.
    const isTutorialDisabled = () =>
      !isFirstTimeEasyTutorialEligible(difficultyRef.current, isInferno, hasSeenEasyTutorial());
    type TutorialIntroPhase = 'none' | 'approaching' | 'slowmo' | 'complete';
    let tutorialPhase: TutorialIntroPhase = isTutorialDisabled() ? 'complete' : 'approaching';
    let tutorialTimeScale = 1.0;
    let tutorialSlowMoClock = 0;
    let tutorialBannerTimer = 0;
    let tutorialCarRef: PooledTrafficVehicle | null = null;

    // Item 4: Projeção 2D da posição acima do Motoboy para os Corações Dinâmicos e Placar Flutuante
    const _heartProjVec = new THREE.Vector3();
    const _motoboyHeadProjVec = new THREE.Vector3();
    let playerScreenPos = { x: 0.5, y: 0.54 };
    let motoboyScreenPos = { x: 0.5, y: 0.28, visible: false };
    let aiEscapeDistanceMeters = 0;
    let aiEscapeGoalMeters = getCarameloEscapeGoalMeters(difficultyRef.current);
    let isContextLost = false;

    // Item 6, 7 & 9: Estados de Equilíbrio do Grau, Quedas Cômicas e Fuga Final sem Pizzas
    let wheelieOverbalanceTimer = 0;
    type SpecialEndSequence =
      | 'none'
      | 'wheelie_brawl'
      | 'motoboy_backfall'
      | 'caramelo_flop'
      | 'pizza_escape'
      | 'hardcore_moto_victory';
    let specialEndSequence: SpecialEndSequence = 'none';
    let hardcoreFinaleAct: HardcoreFinaleActId | null = null;
    const hardcoreCutsceneState = createInitialHardcoreCutsceneState();
    let hardcoreClimaxMusicTriggered = false;
    let hardcoreGameplayMeteorsActive = false;
    let hardcoreFadeLight01 = 0;
    let hardcoreFadeBlack01 = 0;
    let hardcoreEvilSpeechVisible = false;
    let hardcoreEvilSpeechAnchor = { xPct: 50, yPct: 24 };
    let hardcoreFinaleDialogueSpeaker: HardcoreFinaleDialogueSpeaker = null;
    let hardcoreFinaleDialogueBeat: HardcoreFinaleDialogueBeat = 0;
    let hardcoreSealTitleVisible = false;
    let cutsceneWalkerMotoboy: MotoboyInstance | null = null;
    let cutsceneWalkerMotoboyId: MotoboyCharacterId | null = null;
    let cutsceneWalkerReqToken = 0;
    const ensureCutsceneWalkerLoaded = (charId: MotoboyCharacterId) => {
      if (cutsceneWalkerMotoboy && cutsceneWalkerMotoboyId === charId) return;
      const reqToken = ++cutsceneWalkerReqToken;
      if (cutsceneWalkerMotoboy) {
        scene.remove(cutsceneWalkerMotoboy.root);
        cutsceneWalkerMotoboy.dispose();
        cutsceneWalkerMotoboy = null;
      }
      cutsceneWalkerMotoboyId = charId;
      createMotoboyInstance(charId, { targetHeight: 1.72 })
        .then((inst) => {
          if (isDisposed || reqToken !== cutsceneWalkerReqToken) {
            inst.dispose();
            return;
          }
          inst.root.visible = false;
          scene.add(inst.root);
          cutsceneWalkerMotoboy = inst;
        })
        .catch(() => {});
    };
    let specialEndClock = 0;
    let specialEndReason = '';
    let escapeBikeZ = 0;
    let escapeBikeStartX = 0;
    let escapeDogStartZ = 0.95;
    let escapeSadWhimperPlayed = false;

    // Item 4: Quantidade de pizzas necessárias por dificuldade (Fácil = 20, Médio = 40, Difícil = 60, Extremo = 80)
    let pizzasLeft = getPizzaMissionGoal(difficultyRef.current);
    let pizzasDelivered = 0;
    let inDeliveryZone = false;
    let deliveryZoneSide: 'left' | 'right' | null = null;
    let activeDeliveryZoneIdx = -1;
    let lastPizzaDeliveredNonce = 0;
    let pizzaChallengeClock = 0;
    let pizzaChallengeMarker = 0.5;
    let pizzaChallengeResultNonce = 0;
    let pizzaChallengeResult: { success: boolean; nonce: number } | null = null;

    // Item 7 & 8: Estado de Combos Sequenciais (Notas de Dinheiro no Motoboy / Ossos no Caramelo) + Quebra c/ SLASH + Cooldown de Recarga
    const PICKUP_COMBO_MAX_TIME = 2.65;
    const PICKUP_COMBO_COOLDOWN_MAX = 3.2;
    let pickupComboCount = 0;
    let maxPickupComboRun = 0;
    let perfectBitesRun = 0;
    let pickupComboTimer = 0;
    let pickupComboCooldownTimer = 0;
    let pickupComboNonce = 0;
    let vehicleHitsTaken = 0;
    let dogBitesTaken = 0;
    let matchDurationSec = 0;
    const MAGNET_BUFF_DURATION = 9.0;
    const STORE_POWER_DURATION = 10.0;
    const HELI_POWER_DURATION = 8.0;
    const REVIVE_REBIRTH_DURATION = 2.15;
    let magnetBuffTimer = 0;
    let activeMagnetMaxDuration = MAGNET_BUFF_DURATION;
    let magnetPickupNonce = 0;
    let immunityPowerTimer = 0;
    let reviveRebirthTimer = 0;
    let reviveRebirthNonce = 0;
    let revivesUsedInRun = 0;
    let reviveSparkTimer = 0;
    let cutsceneHudThrottleTimer = 0;
    let appliedMenuSessionNonce = -1;
    let usedPowersInRun: UsedPowersInRunMap = createFreshUsedPowersInRun();
    let powersUsedInRunCount = 0;

    type SavedSpectralMatState = {
      transparent: boolean;
      opacity: number;
      depthWrite: boolean;
      colorHex: number | null;
      emissiveHex: number | null;
      emissiveIntensity: number | null;
    };
    const spectralSavedMats = new WeakMap<THREE.Material, SavedSpectralMatState>();
    const spectralActiveRoots = new Set<THREE.Object3D>();
    const _spectralCyanTarget = new THREE.Color(0x7dd3fc);
    const _spectralScratchColor = new THREE.Color();

    const syncSpectralGhostForRoot = (
      rootObj: THREE.Object3D | null | undefined,
      enabled: boolean,
      elapsedSec: number,
      timeLeftSec: number,
    ) => {
      if (!rootObj) return;
      if (!enabled) {
        if (!spectralActiveRoots.has(rootObj)) return;
        spectralActiveRoots.delete(rootObj);
        rootObj.traverse((node) => {
          const mesh = node as THREE.Mesh;
          if (!mesh.isMesh || !mesh.material) return;
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          for (const mat of mats) {
            const orig = spectralSavedMats.get(mat);
            if (!orig) continue;
            const mAny = mat as THREE.MeshStandardMaterial & THREE.MeshBasicMaterial;
            const transChanged = mAny.transparent !== orig.transparent;
            mAny.transparent = orig.transparent;
            mAny.opacity = orig.opacity;
            mAny.depthWrite = orig.depthWrite;
            if (orig.colorHex !== null && mAny.color) {
              mAny.color.setHex(orig.colorHex);
            }
            if (orig.emissiveHex !== null && mAny.emissive) {
              mAny.emissive.setHex(orig.emissiveHex);
            }
            if (orig.emissiveIntensity !== null && typeof mAny.emissiveIntensity === 'number') {
              mAny.emissiveIntensity = orig.emissiveIntensity;
            }
            if (transChanged) mAny.needsUpdate = true;
          }
        });
        return;
      }

      spectralActiveRoots.add(rootObj);
      const expireFlicker =
        timeLeftSec < 3.6 ? 0.52 + 0.48 * Math.abs(Math.sin(elapsedSec * 16.0)) : 1.0;
      const spectralOpacity = (0.38 + 0.06 * Math.sin(elapsedSec * 6.5)) * expireFlicker;
      rootObj.traverse((node) => {
        const mesh = node as THREE.Mesh;
        if (!mesh.isMesh || !mesh.material) return;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const mat of mats) {
          const mAny = mat as THREE.MeshStandardMaterial & THREE.MeshBasicMaterial;
          if (!spectralSavedMats.has(mat)) {
            spectralSavedMats.set(mat, {
              transparent: Boolean(mAny.transparent),
              opacity: typeof mAny.opacity === 'number' ? mAny.opacity : 1,
              depthWrite: typeof mAny.depthWrite === 'boolean' ? mAny.depthWrite : true,
              colorHex: mAny.color ? mAny.color.getHex() : null,
              emissiveHex: mAny.emissive ? mAny.emissive.getHex() : null,
              emissiveIntensity:
                typeof mAny.emissiveIntensity === 'number' ? mAny.emissiveIntensity : null,
            });
          }
          const orig = spectralSavedMats.get(mat)!;
          const transChanged = !mAny.transparent;
          mAny.transparent = true;
          if (mAny.side === THREE.BackSide) {
            mAny.opacity = Math.min(0.45, spectralOpacity * 0.85);
            mAny.depthWrite = false;
            if (mAny.color) mAny.color.setHex(0x38bdf8);
          } else {
            mAny.opacity = spectralOpacity;
            mAny.depthWrite = true;
            if (orig.colorHex !== null && mAny.color) {
              _spectralScratchColor.setHex(orig.colorHex).lerp(_spectralCyanTarget, 0.56);
              mAny.color.copy(_spectralScratchColor);
            }
            if (mAny.emissive) {
              mAny.emissive.setHex(0x0284c7);
              if (typeof mAny.emissiveIntensity === 'number') {
                mAny.emissiveIntensity = 0.72 * expireFlicker;
              }
            }
          }
          if (transChanged) mAny.needsUpdate = true;
        }
      });
    };

    type HeliRescueStage =
      | 'inactive'
      | 'approaching'
      | 'hooking'
      | 'lifting'
      | 'flying'
      | 'descending'
      | 'releasing'
      | 'exiting';
    let heliStage: HeliRescueStage = 'inactive';
    let heliStageClock = 0;
    let heliFlightTimer = 0;
    const heliPos = new THREE.Vector3(0, 12, -28);
    const heliStartPos = new THREE.Vector3(0, 31, -94);
    const heliExitStartPos = new THREE.Vector3(0, 5, 0);
    const heliExitPos = new THREE.Vector3(0, 31, -102);
    const _heliLeftAnchor = new THREE.Vector3();
    const _heliRightAnchor = new THREE.Vector3();
    const _camHeliPos = new THREE.Vector3();
    const _camHeliLook = new THREE.Vector3();
    let heliBankRoll = 0;
    let heliPitchTilt = 0;
    let heliYawAngle = 0;
    let heliRopeExt01 = 0;
    let heliHookClamped01 = 0;
    let heliCameraBlend = 0;
    let heliPrevX = 0;
    let comboBreakNonce = 0;
    let comboBreakEvent: {
      brokenCombo: number;
      nonce: number;
      mode: 'moto' | 'caramelo';
    } | null = null;
    let carameloAttackCycle = 0;

    // Item 9: Cutscene Cinematográfica de Chegada (Motoboy + Caramelo) diferenciada por Mapa
    const INTRO_CUTSCENE_DURATION = 3.65;
    let isIntroCutscene = false;
    let introCutsceneClock = 0;
    let introBarkPlayed = false;
    let introGrowlPlayed = false;
    let hasNotifiedSceneReady = false;
    let renderedFramesCount = 0;

    const initBrawlFlyingParts = () => {
      const launchDirs: Array<{ vx: number; vy: number; vz: number; rx: number; ry: number; rz: number; delay: number }> = [
        { vx: -3.4, vy: 6.8, vz: -2.4, rx: 14, ry: 4, rz: 8, delay: 0.04 },   // wheel_front
        { vx: 3.6, vy: 6.4, vz: 1.8, rx: -15, ry: -3, rz: -9, delay: 0.12 },  // wheel_rear
        { vx: -1.6, vy: 8.6, vz: 2.6, rx: 9, ry: 11, rz: -7, delay: 0.08 },   // crate
        { vx: 2.5, vy: 7.9, vz: -1.5, rx: -12, ry: 13, rz: 10, delay: 0.20 }, // handlebar
        { vx: -2.9, vy: 7.2, vz: 1.1, rx: 11, ry: -9, rz: 14, delay: 0.28 },  // muffler
        { vx: 1.4, vy: 7.5, vz: -2.8, rx: 13, ry: 8, rz: -11, delay: 0.34 },  // fender
      ];
      for (let i = 0; i < brawlPartState.length; i++) {
        const cfg = launchDirs[i % launchDirs.length];
        const st = brawlPartState[i];
        st.launched = false;
        st.launchDelay = cfg.delay;
        st.x = 0;
        st.y = 0.55;
        st.z = 0;
        st.vx = cfg.vx;
        st.vy = cfg.vy;
        st.vz = cfg.vz;
        st.rx = cfg.rx;
        st.ry = cfg.ry;
        st.rz = cfg.rz;
        brawlFinaleRig.flyingParts[i].group.visible = false;
        brawlFinaleRig.flyingParts[i].group.position.set(0, 0.55, 0);
      }
    };

    const buildHudSnapshot = (): HudSnapshot => {
      let nearestSlot = activeHouseSlots[0];
      let bestDist = Infinity;
      for (const slot of activeHouseSlots) {
        const d = Math.abs(slot.z - -6);
        if (d < bestDist) {
          bestDist = d;
          nearestSlot = slot;
        }
      }
      const leftSpec = getHouseVariationByIndex(nearestSlot.leftVarIndex);
      const rightSpec = getHouseVariationByIndex(nearestSlot.rightVarIndex);

      const roundedScore = Math.round(playerState.score);
      if (roundedScore > bestScoreRef.current) {
        bestScoreRef.current = roundedScore;
      }

      const isMoto = playModeRef.current === 'moto';
      const grauBoostKmh = isMoto ? Math.round(Math.max(0, wheelieAngle) * 22) : 0;
      const meatBoostKmh = !isMoto && meatBoostTimer > 0 ? Math.round(Math.min(1, meatBoostTimer) * 38) : 0;
      const displayKmh = Math.round(playerState.speed * 5.6) + grauBoostKmh + meatBoostKmh;

      return {
        score: roundedScore,
        bestScore: bestScoreRef.current,
        coins: playerState.coins,
        distance: Math.round(playerState.distance),
        hp: playerState.hp,
        maxHp: playerState.maxHp,
        combo: playerState.combo,
        speed: displayKmh,
        housesPassed: playerState.housesPassed,
        leftHouseId: leftSpec.id,
        leftHouseName: leftSpec.name,
        rightHouseId: rightSpec.id,
        rightHouseName: rightSpec.name,
        bonesCollected: bonesCollectedRun,
        stamina: Math.round(carameloStamina),
        meatBoostActive: meatBoostTimer > 0.05,
        biteReady: isBiteCurrentlyReady || (!isMoto && carameloBitePhase === 'precision'),
        biteCooldownRatio: THREE.MathUtils.clamp(biteCooldownTimer / BITE_COOLDOWN_MAX, 0, 1),
        targetMotoboyHp: aiMotoHp,
        targetMotoboyMaxHp: aiMotoMaxHp,
        motoboysDefeated,
        carameloAttackWarning: isMoto && motoDogAttackPhase === 'warning',
        bitePrecisionActive: !isMoto && carameloBitePhase === 'precision',
        bitePrecisionMarker: precisionMarkerValue,
        biteLastResult,
        brawlFinaleActive:
          (!isMoto && (carameloBitePhase === 'brawl_leap' || carameloBitePhase === 'brawl_cloud')) ||
          specialEndSequence === 'wheelie_brawl',
        dodgeSuccessNonce,
        playerScreenPos,
        pickupComboCount,
        pickupComboNonce,
        pickupComboTimeRatio: THREE.MathUtils.clamp(
          pickupComboTimer / PICKUP_COMBO_MAX_TIME,
          0,
          1
        ),
        pickupComboCooldownRatio: THREE.MathUtils.clamp(
          pickupComboCooldownTimer / PICKUP_COMBO_COOLDOWN_MAX,
          0,
          1
        ),
        comboBreakEvent,
        pizzasLeft,
        pizzasDelivered,
        pizzaMissionGoal: getPizzaMissionGoal(difficultyRef.current),
        inDeliveryZone: isMoto && inDeliveryZone && pizzasLeft > 0,
        deliveryZoneSide: isMoto && inDeliveryZone ? deliveryZoneSide : null,
        lastPizzaDeliveredNonce,
        pizzaChallengeActive: isMoto && inDeliveryZone && pizzasLeft > 0 && !flyingPizzaState.active,
        pizzaChallengeMarker,
        pizzaChallengeResult,
        tutorialPhase,
        tutorialBannerText: null,
        wheelieBalanceRatio: isMoto ? THREE.MathUtils.clamp(wheelieAngle / 0.55, 0, 1) : 0,
        missionVictorySequenceActive:
          specialEndSequence === 'pizza_escape' || specialEndSequence === 'hardcore_moto_victory',
        hardcoreFinaleAct,
        hardcoreFadeLight01,
        hardcoreFadeBlack01,
        hardcoreSealTitleVisible,
        hardcoreEvilSpeechVisible,
        hardcoreEvilSpeechAnchor: { ...hardcoreEvilSpeechAnchor },
        hardcoreFinaleDialogueSpeaker,
        hardcoreFinaleDialogueBeat,
        soulsSaved: pizzasDelivered,
        introCutsceneActive: isIntroCutscene,
        soulLiberatedNonce,
        damageScreenFlashNonce,
        headlightGlareIntensity,
        daylightFactor: currentDaylightFactor,
        motoboyCurbWobbleRatio:
          !isMoto && carameloBitePhase !== 'brawl_cloud'
            ? THREE.MathUtils.clamp(aiCurbScrapeMeter, 0, 1)
            : 0,
        motoboyCurbFallen: !isMoto && carameloBitePhase === 'curb_fall',
        motoboyScreenPos,
        motoboyEscapeProgress:
          aiEscapeGoalMeters > 0
            ? THREE.MathUtils.clamp(aiEscapeDistanceMeters / aiEscapeGoalMeters, 0, 1)
            : 0,
        motoboyEscapeMeters: Math.round(aiEscapeDistanceMeters),
        motoboyEscapeGoalMeters: aiEscapeGoalMeters,
        vehicleHitsTaken,
        dogBitesTaken,
        matchDurationSec: Number(matchDurationSec.toFixed(1)),
        magnetActive: magnetBuffTimer > 0.05,
        magnetTimeLeft: Number(magnetBuffTimer.toFixed(1)),
        magnetTimeRatio: THREE.MathUtils.clamp(
          magnetBuffTimer / Math.max(1, activeMagnetMaxDuration),
          0,
          1,
        ),
        magnetPickupNonce,
        isIntroCutscene,
        immunityActive: immunityPowerTimer > 0.05,
        immunityTimeLeft: Number(immunityPowerTimer.toFixed(1)),
        immunityTimeRatio: THREE.MathUtils.clamp(immunityPowerTimer / STORE_POWER_DURATION, 0, 1),
        helicopterActive: heliStage !== 'inactive',
        helicopterStage: heliStage,
        helicopterTimeLeft: Number(
          (heliStage === 'approaching' || heliStage === 'hooking' || heliStage === 'lifting'
            ? HELI_POWER_DURATION
            : heliFlightTimer
          ).toFixed(1),
        ),
        helicopterTimeRatio: THREE.MathUtils.clamp(
          (heliStage === 'approaching' || heliStage === 'hooking' || heliStage === 'lifting'
            ? HELI_POWER_DURATION
            : heliFlightTimer) / HELI_POWER_DURATION,
          0,
          1,
        ),
        usedPowersInRun: { ...usedPowersInRun },
        powersUsedInRunCount,
        reviveRebirthActive: reviveRebirthTimer > 0.05,
        reviveRebirthNonce,
        revivesUsedInRun,
        maxPickupCombo: Math.max(playerState.combo, maxPickupComboRun),
        perfectBitesCount: perfectBitesRun,
      };
    };

    const ALL_LANES: readonly LaneIndex[] = [-1, 0, 1];
    const shuffledCashLanes: [LaneIndex, LaneIndex, LaneIndex] = [-1, 0, 1];
    const isTrafficBlockingLane = (lane: LaneIndex, minZ: number, maxZ: number): boolean => {
      if (brasilWorld && brasilWorld.isLaneBlocked(lane, minZ, maxZ)) return true;
      for (let i = 0; i < trafficPool.length; i++) {
        const v = trafficPool[i];
        if (v.inUse && v.lane === lane && v.z >= minZ && v.z <= maxZ) {
          return true;
        }
      }
      return false;
    };

    let perfHudEmitMsThisFrame = 0;
    let perfLodCullMsThisFrame = 0;
    let perfPrevRenderNowMs = performance.now();

    let lastHudDigest = '';
    const emitHud = (force = false) => {
      const mobile = deviceProfile.isMobile;
      const minInterval =
        carameloBitePhase === 'precision' || (playModeRef.current === 'moto' && inDeliveryZone)
          ? mobile
            ? 0.045
            : 0.024
          : playModeRef.current === 'caramelo' &&
            phaseRef.current === 'playing' &&
            !isIntroCutscene &&
            motoboyScreenPos.visible
          ? mobile
            ? 0.095
            : 0.036
          : pickupComboTimer > 0 || pickupComboCooldownTimer > 0
          ? mobile
            ? 0.115
            : 0.055
          : mobile
          ? 0.15
          : 0.085;
      if (!force && hudEmitTimer < minInterval) return;
      hudEmitTimer = 0;
      const hudStartMs = performance.now();
      const snap = buildHudSnapshot();
      if (!force) {
        const pPos = snap.playerScreenPos;
        const mPos = snap.motoboyScreenPos;
        const digest = `${snap.score}|${snap.coins}|${snap.distance}|${snap.hp}|${snap.combo}|${snap.speed}|${snap.housesPassed}|${snap.bonesCollected ?? 0}|${snap.stamina ?? 0}|${snap.biteReady ? 1 : 0}|${Math.round((snap.biteCooldownRatio ?? 0) * 20)}|${snap.targetMotoboyHp ?? 0}|${snap.motoboysDefeated ?? 0}|${snap.carameloAttackWarning ? 1 : 0}|${snap.bitePrecisionActive ? 1 : 0}|${Math.round((snap.bitePrecisionMarker ?? 0) * 200)}|${snap.biteLastResult?.nonce ?? 0}|${snap.brawlFinaleActive ? 1 : 0}|${snap.dodgeSuccessNonce ?? 0}|${pPos ? `${Math.round(pPos.x * 100)},${Math.round(pPos.y * 100)}` : 'none'}|${snap.pickupComboCount ?? 0}|${snap.pickupComboNonce ?? 0}|${Math.round((snap.pickupComboTimeRatio ?? 0) * 20)}|${Math.round((snap.pickupComboCooldownRatio ?? 0) * 20)}|${snap.pizzasLeft ?? 0}|${snap.pizzasDelivered ?? 0}|${snap.lastPizzaDeliveredNonce ?? 0}|${snap.inDeliveryZone ? 1 : 0}|${snap.deliveryZoneSide ?? ''}|${snap.pizzaChallengeActive ? 1 : 0}|${Math.round((snap.pizzaChallengeMarker ?? 0) * 200)}|${snap.pizzaChallengeResult?.nonce ?? 0}|${snap.tutorialPhase ?? ''}|${Math.round((snap.wheelieBalanceRatio ?? 0) * 40)}|${snap.missionVictorySequenceActive ? 1 : 0}|${snap.hardcoreFinaleAct ?? ''}|${snap.hardcoreFinaleDialogueBeat ?? ''}|${snap.soulsSaved ?? 0}|${Math.round((snap.hardcoreFadeLight01 ?? 0) * 50)}|${Math.round((snap.hardcoreFadeBlack01 ?? 0) * 50)}|${snap.hardcoreSealTitleVisible ? 1 : 0}|${snap.hardcoreEvilSpeechVisible ? 1 : 0}|${snap.introCutsceneActive ? 1 : 0}|${snap.motoboyCurbFallen ? 1 : 0}|${mPos?.visible ? 1 : 0}:${Math.round((mPos?.x ?? 0) * 100)},${Math.round((mPos?.y ?? 0) * 100)}|${snap.motoboyEscapeMeters ?? 0}|${snap.magnetPickupNonce ?? 0}:${Math.round((snap.magnetTimeLeft ?? 0) * 10)}|${Math.round((snap.immunityTimeLeft ?? 0) * 10)}|${snap.helicopterStage ?? ''}:${Math.round((snap.helicopterTimeLeft ?? 0) * 10)}|${snap.reviveRebirthActive ? 1 : 0}:${snap.reviveRebirthNonce ?? 0}|${snap.soulLiberatedNonce ?? 0}|${snap.damageScreenFlashNonce ?? 0}`;
        if (digest === lastHudDigest) return;
        lastHudDigest = digest;
      } else {
        lastHudDigest = '';
      }
      performanceTelemetry.recordHudEmit(hudStartMs);
      onHudUpdateRef.current(snap);
      perfHudEmitMsThisFrame += performance.now() - hudStartMs;
    };

    const pickCashDenomination = (): CashDenomination => {
      const diff = difficultyRef.current;
      const roll = Math.random();
      if (diff === 'infinite') {
        // Modo Infinito: exclusivamente moedas de 10 e 50 OssoCoins!
        return roll >= 0.44 ? 50 : 10;
      }
      if (diff === 'hard' || diff === 'extreme') {
        // Modo Difícil/Extremo: moeda rara aparece com mais frequência (~18%!)
        if (roll >= 0.82) return 200;
        if (roll >= 0.58) return 100;
        if (roll >= 0.28) return 50;
        return 10;
      }
      if (diff === 'medium') {
        if (roll >= 0.945) return 200;
        if (roll >= 0.76) return 100;
        if (roll >= 0.44) return 50;
        return 10;
      }
      // Modo Fácil: 200 bem rara (~2.5%)
      if (roll >= 0.975) return 200;
      if (roll >= 0.83) return 100;
      if (roll >= 0.52) return 50;
      return 10;
    };

    // Spawner abundante de Notas de Dinheiro Brasileiro Cartoon (trilhas de 1 a 3 notas nas faixas livres!)
    const spawnStreetCashStack = (customZ?: number) => {
      let freeCount = 0;
      for (let i = 0; i < cashStackPool.length; i++) {
        if (!cashStackPool[i].inUse) freeCount++;
      }
      if (freeCount === 0) return;

      const baseZ = customZ ?? -96.0 - Math.random() * 14.0;
      const trailLen = Math.min(
        freeCount,
        Math.random() < 0.35 ? 3 : Math.random() < 0.72 ? 2 : 1
      );

      const lanes = shuffledCashLanes;
      lanes[0] = -1;
      lanes[1] = 0;
      lanes[2] = 1;
      for (let i = lanes.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = lanes[i];
        lanes[i] = lanes[j];
        lanes[j] = tmp;
      }

      let selectedLane: LaneIndex | null = null;
      for (const ln of lanes) {
        let blocked = false;
        const zEnd = baseZ - (trailLen - 1) * 5.2;
        for (let i = 0; i < trafficPool.length; i++) {
          const v = trafficPool[i];
          if (v.inUse && v.lane === ln && v.z < baseZ + 10.5 && v.z > zEnd - 10.5) {
            blocked = true;
            break;
          }
        }
        if (!blocked) {
          for (let i = 0; i < cashStackPool.length; i++) {
            const c = cashStackPool[i];
            if (c.inUse && c.lane === ln && c.z < baseZ + 6.5 && c.z > zEnd - 6.5) {
              blocked = true;
              break;
            }
          }
        }
        if (!blocked) {
          selectedLane = ln;
          break;
        }
      }

      if (selectedLane === null) return;

      const isInfiniteMode = difficultyRef.current === 'infinite';
      const targetDenom = pickCashDenomination();
      const curveY = worldCurveUniforms.uWorldCurveY.value;

      for (let t = 0; t < trailLen; t++) {
        let chosenStack: PooledCashStack | null = null;
        // Na trilha, notas de 200 raras vêm sozinhas ou como prêmio no final da trilha; no Infinito só 10 e 50!
        const stepDenom: CashDenomination = isInfiniteMode
          ? targetDenom === 50
            ? 50
            : 10
          : targetDenom === 200 && t < trailLen - 1
            ? 100
            : targetDenom;

        for (let i = 0; i < cashStackPool.length; i++) {
          const cand = cashStackPool[i];
          if (!cand.inUse && cand.denomination === stepDenom) {
            chosenStack = cand;
            break;
          }
        }
        if (!chosenStack) {
          for (let i = 0; i < cashStackPool.length; i++) {
            const cand = cashStackPool[i];
            if (!cand.inUse && (!isInfiniteMode || cand.denomination === 10 || cand.denomination === 50)) {
              chosenStack = cand;
              break;
            }
          }
        }
        if (!chosenStack) break;

        const zPos = baseZ - t * 5.2;
        chosenStack.lane = selectedLane;
        chosenStack.x = laneToX(selectedLane);
        chosenStack.z = zPos;
        attachCashStack(chosenStack);
      }
    };

    const seedInitialCashStacks = () => {
      for (let i = 0; i < cashStackPool.length; i++) {
        eraseCashStack(cashStackPool[i]);
      }
      if (playModeRef.current !== 'moto' && difficultyRef.current !== 'infinite') return;
      spawnStreetCashStack(-20.0);
      spawnStreetCashStack(-42.0);
      spawnStreetCashStack(-64.0);
      spawnStreetCashStack(-86.0);
      spawnStreetCashStack(-108.0);
      cashSpawnTimer = 0.65;
    };

    // Spawner de Ossos Brancos 3D no Modo Caramelo (trilhas de 1 a 3 ossos nas faixas livres!)
    const spawnStreetWhiteBones = (customZ?: number) => {
      let freeCount = 0;
      for (let i = 0; i < whiteBonePool.length; i++) {
        if (!whiteBonePool[i].inUse) freeCount++;
      }
      if (freeCount === 0) return;

      const baseZ = customZ ?? -94.0 - Math.random() * 14.0;
      const trailLen = Math.min(freeCount, Math.random() < 0.42 ? 3 : Math.random() < 0.78 ? 2 : 1);
      const lanes = shuffledCashLanes;
      lanes[0] = -1;
      lanes[1] = 0;
      lanes[2] = 1;
      for (let i = lanes.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = lanes[i];
        lanes[i] = lanes[j];
        lanes[j] = tmp;
      }

      let selectedLane: LaneIndex | null = null;
      for (const ln of lanes) {
        let blocked = false;
        const zEnd = baseZ - (trailLen - 1) * 4.8;
        for (let i = 0; i < trafficPool.length; i++) {
          const v = trafficPool[i];
          if (v.inUse && v.lane === ln && v.z < baseZ + 9.5 && v.z > zEnd - 9.5) {
            blocked = true;
            break;
          }
        }
        if (!blocked) {
          for (let i = 0; i < whiteBonePool.length; i++) {
            const b = whiteBonePool[i];
            if (b.inUse && b.lane === ln && b.z < baseZ + 6.0 && b.z > zEnd - 6.0) {
              blocked = true;
              break;
            }
          }
        }
        if (!blocked) {
          selectedLane = ln;
          break;
        }
      }
      if (selectedLane === null) return;

      const curveY = worldCurveUniforms.uWorldCurveY.value;
      for (let t = 0; t < trailLen; t++) {
        let chosen: PooledWhiteBone | null = null;
        for (let i = 0; i < whiteBonePool.length; i++) {
          if (!whiteBonePool[i].inUse) {
            chosen = whiteBonePool[i];
            break;
          }
        }
        if (!chosen) break;
        const zPos = baseZ - t * 4.8;
        chosen.lane = selectedLane;
        chosen.x = laneToX(selectedLane);
        chosen.z = zPos;
        attachWhiteBone(chosen);
      }
    };

    // Spawner Estratégico de Carne Vermelha (máximo de 2 ativas simultaneamente para nunca exagerar!)
    const spawnStreetRedMeat = (customZ?: number) => {
      let activeMeats = 0;
      let freeMeat: PooledRedMeat | null = null;
      for (let i = 0; i < redMeatPool.length; i++) {
        if (redMeatPool[i].inUse) {
          activeMeats++;
        } else if (!freeMeat) {
          freeMeat = redMeatPool[i];
        }
      }
      if (!freeMeat || activeMeats >= 2) return;

      const spawnZ = customZ ?? -(98.0 + Math.random() * 18.0);
      const lanes = shuffledCashLanes;
      lanes[0] = -1;
      lanes[1] = 0;
      lanes[2] = 1;
      for (let i = lanes.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = lanes[i];
        lanes[i] = lanes[j];
        lanes[j] = tmp;
      }

      let chosenLane: LaneIndex | null = null;
      for (const ln of lanes) {
        let blocked = false;
        for (let i = 0; i < trafficPool.length; i++) {
          const v = trafficPool[i];
          if (v.inUse && v.lane === ln && Math.abs(v.z - spawnZ) < 13.0) {
            blocked = true;
            break;
          }
        }
        if (!blocked) {
          for (let i = 0; i < manholePool.length; i++) {
            const mh = manholePool[i];
            if (mh.inUse && mh.lane === ln && Math.abs(mh.z - spawnZ) < 11.0) {
              blocked = true;
              break;
            }
          }
        }
        if (!blocked) {
          chosenLane = ln;
          break;
        }
      }
      if (chosenLane === null) return;

      freeMeat.lane = chosenLane;
      freeMeat.x = laneToX(chosenLane);
      freeMeat.z = spawnZ;
      freeMeat.root.position.set(freeMeat.x, 0, spawnZ);
      freeMeat.root.rotation.x = 0;
      attachRedMeat(freeMeat);
    };

    const seedInitialDogCollectibles = () => {
      for (let i = 0; i < whiteBonePool.length; i++) eraseWhiteBone(whiteBonePool[i]);
      for (let i = 0; i < redMeatPool.length; i++) eraseRedMeat(redMeatPool[i]);
      if (playModeRef.current !== 'caramelo') return;
      spawnStreetWhiteBones(-22.0);
      spawnStreetWhiteBones(-44.0);
      spawnStreetWhiteBones(-66.0);
      spawnStreetWhiteBones(-88.0);
      spawnStreetRedMeat(-54.0);
      boneSpawnTimer = 0.65;
      meatSpawnTimer = 8.5;
    };

    // Spawner justo de ondas na contramão (sempre garante pelo menos 1 faixa livre para desvio!)
    const spawnOncomingTrafficWave = () => {
      if (trafficPool.length === 0) return;

      let activeCount = 0;
      for (let i = 0; i < trafficPool.length; i++) {
        if (trafficPool[i].inUse) activeCount++;
      }
      if (activeCount >= activeMaxTraffic) return;

      const diff = difficultyRef.current;
      // No modo difícil e extremo os carros e ônibus vêm mais rápidos, e no modo extremo alguns carros aceleram mais (imprevisível)!
      const speedMult =
        diff === 'easy'
          ? 0.82
          : diff === 'hard'
            ? 1.58
            : diff === 'extreme'
              ? 1.52
              : 1.0;
      const distFactor = Math.min(0.28, playerState.distance / 2600);

      const doubleWaveChance =
        diff === 'easy'
          ? 0.22
          : diff === 'hard' || diff === 'extreme'
            ? 0.68
            : 0.44;
      const wantTwoVehicles =
        Math.random() < doubleWaveChance && activeCount + 2 <= activeMaxTraffic;
      const countToSpawn = wantTwoVehicles ? 2 : 1;

      // Escolhe faixas disponíveis (sem bloquear as 3 ruas ao mesmo tempo!)
      const candidateLanes: LaneIndex[] = [-1, 0, 1];
      for (let i = candidateLanes.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        const tmp = candidateLanes[i];
        candidateLanes[i] = candidateLanes[j];
        candidateLanes[j] = tmp;
      }
      if (countToSpawn === 1 && candidateLanes[0] === lastSpawnedLane) {
        const swap = candidateLanes[0];
        candidateLanes[0] = candidateLanes[1];
        candidateLanes[1] = swap;
      }

      trafficWaveCounter++;
      const preferBus = trafficWaveCounter % 2 === 0;

      for (let s = 0; s < countToSpawn; s++) {
        const chosenLane = candidateLanes[s];
        const spawnZ = s === 0 ? -110.0 : -122.0 - Math.random() * 5.0;

        let laneBusyAtHorizon = false;
        for (let i = 0; i < trafficPool.length; i++) {
          const v = trafficPool[i];
          if (v.inUse && v.lane === chosenLane && Math.abs(v.z - spawnZ) < 18.0) {
            laneBusyAtHorizon = true;
            break;
          }
        }
        if (laneBusyAtHorizon) continue;

        const freeIndices: number[] = [];
        for (let i = 0; i < trafficPool.length; i++) {
          if (!trafficPool[i].inUse) {
            if (s === 0 && preferBus && trafficPool[i].def.kind === 'bus') {
              freeIndices.push(i);
            } else if (!(s === 0 && preferBus) || freeIndices.length === 0) {
              freeIndices.push(i);
            }
          }
        }
        if (freeIndices.length === 0) break;

        let poolIdx = freeIndices[Math.floor(Math.random() * freeIndices.length)];
        if (s === 0 && preferBus) {
          const busCandidates = freeIndices.filter((idx) => trafficPool[idx].def.kind === 'bus');
          if (busCandidates.length > 0) {
            poolIdx = busCandidates[Math.floor(Math.random() * busCandidates.length)];
          }
        }

        const veh = trafficPool[poolIdx];
        veh.lane = chosenLane;
        veh.x = laneToX(chosenLane);
        veh.z = spawnZ;
        const vData = veh.root.userData as {
          targetLane?: LaneIndex;
          dodgeCooldown?: number;
          steerYaw?: number;
          steerRoll?: number;
        };
        vData.targetLane = chosenLane;
        vData.dodgeCooldown = 1.6;
        vData.steerYaw = 0;
        vData.steerRoll = 0;
        // Item 6: No Modo Extremo, aumenta moderadamente a velocidade de ALGUNS veículos (não todos igualmente) criando trânsito imprevisível!
        const extremeSelectiveBoost =
          diff === 'extreme' && Math.random() < 0.46 ? 1.24 + Math.random() * 0.24 : 1.0;
        veh.speedMs = veh.def.baseSpeedMs * (speedMult + distFactor) * extremeSelectiveBoost;
        veh.wheelAngle = 0;
        veh.nearMissAwarded = false;
        veh.honked = false;
        veh.root.rotation.set(0, 0, 0);
        veh.contactShadow.visible = showContactShadows;

        let effectiveLane: LaneIndex = chosenLane;
        if (!isTutorialDisabled() && tutorialPhase === 'approaching' && !tutorialCarRef) {
          effectiveLane = playerState.lane;
          veh.lane = effectiveLane;
          veh.x = laneToX(effectiveLane);
          vData.targetLane = effectiveLane;
          tutorialCarRef = veh;
        }

        const surf = sampleRoadSurfaceTransform(veh.z);
        veh.root.position.set(veh.x + surf.xOffset, surf.yOffset, veh.z);
        veh.root.rotation.set(surf.pitchX, surf.yawY, 0);
        const distAhead = Math.max(0, -veh.z);
        veh.setVehicleLod(distAhead <= 54 ? 0 : distAhead <= 98 ? 1 : 2);
        attachVehicleToScene(veh);

        lastSpawnedLane = effectiveLane;
      }

      const baseInterval =
        diff === 'easy'
          ? 1.78
          : diff === 'hard' || diff === 'extreme'
            ? 0.88
            : 1.40;
      trafficSpawnTimer = Math.max(0.62, baseInterval - distFactor * 0.8) + Math.random() * 0.28;
    };

    // Popula imediatamente veículos já visíveis na rua ao iniciar (e remove da cena todos os demais!)
    const seedInitialStreetTraffic = () => {
      if (trafficPool.length === 0) return;
      for (let i = 0; i < trafficPool.length; i++) {
        trafficPool[i].root.rotation.set(0, 0, 0);
        eraseVehicleFromScene(trafficPool[i]);
      }

      const diff = difficultyRef.current;
      const speedMult =
        diff === 'easy'
          ? 0.82
          : diff === 'hard' || diff === 'extreme'
            ? 1.56
            : 1.0;

      const initialSeeds: Array<{ z: number; lane: LaneIndex; wantBus: boolean }> =
        diff === 'extreme'
          ? [
              // No Hardcore, começa bem à frente dando fôlego limpo após a cutscene de entrada
              { z: -132.0, lane: 0, wantBus: false },
              { z: -168.0, lane: -1, wantBus: true },
              { z: -204.0, lane: 1, wantBus: false },
            ]
          : [];

      tutorialCarRef = null;
      let spawned = 0;
      for (const seed of initialSeeds) {
        if (spawned >= activeMaxTraffic) break;
        const candidates: number[] = [];
        for (let i = 0; i < trafficPool.length; i++) {
          if (!trafficPool[i].inUse) {
            if (seed.wantBus && trafficPool[i].def.kind === 'bus') candidates.push(i);
            else if (!seed.wantBus && trafficPool[i].def.kind === 'car') candidates.push(i);
          }
        }
        if (candidates.length === 0) continue;
        const idx = candidates[Math.floor(Math.random() * candidates.length)];
        const veh = trafficPool[idx];
        veh.lane = seed.lane;
        veh.x = laneToX(seed.lane);
        veh.z = seed.z;
        const vData = veh.root.userData as {
          targetLane?: LaneIndex;
          dodgeCooldown?: number;
          steerYaw?: number;
          steerRoll?: number;
        };
        vData.targetLane = seed.lane;
        vData.dodgeCooldown = 2.0;
        vData.steerYaw = 0;
        vData.steerRoll = 0;
        veh.speedMs =
          spawned === 0
            ? veh.def.baseSpeedMs * Math.max(1.22, speedMult)
            : veh.def.baseSpeedMs * speedMult;
        veh.wheelAngle = 0;
        veh.nearMissAwarded = false;
        veh.honked = false;
        veh.root.rotation.set(0, 0, 0);
        veh.contactShadow.visible = showContactShadows;

        const surf = sampleRoadSurfaceTransform(veh.z);
        veh.root.position.set(veh.x + surf.xOffset, surf.yOffset, veh.z);
        veh.root.rotation.set(surf.pitchX, surf.yawY, 0);
        const distAhead = Math.max(0, -veh.z);
        veh.setVehicleLod(distAhead <= 54 ? 0 : distAhead <= 98 ? 1 : 2);
        attachVehicleToScene(veh);
        if (spawned === 0) {
          tutorialCarRef = veh;
        }
        spawned++;
      }

      trafficSpawnTimer = getPostCutsceneTrafficGraceSeconds(diff);
      seedInitialCashStacks();
    };
    seedInitialTrafficRef = seedInitialStreetTraffic;

    let menuParkedCarsSeeded = false;
    const seedStaticMenuParkedCars = () => {
      if (trafficPool.length === 0) return;
      for (let i = 0; i < trafficPool.length; i++) {
        trafficPool[i].root.rotation.set(0, 0, 0);
        eraseVehicleFromScene(trafficPool[i]);
      }

      const parkedSpots: Array<{ z: number; x: number; lane: LaneIndex }> = [
        { z: -24.0, x: -2.75, lane: -1 },
        { z: -36.5, x: 2.75, lane: 1 },
        { z: -50.0, x: -2.85, lane: -1 },
        { z: -64.0, x: 2.8, lane: 1 },
      ];
      for (const spot of parkedSpots) {
        const carCandidate = trafficPool.find((v) => !v.inUse && v.def.kind === 'car');
        if (!carCandidate) break;
        carCandidate.lane = spot.lane;
        carCandidate.x = spot.x;
        carCandidate.z = spot.z;
        carCandidate.speedMs = 0;
        carCandidate.wheelAngle = 0;
        carCandidate.nearMissAwarded = false;
        carCandidate.honked = false;
        const surf = sampleRoadSurfaceTransform(spot.z);
        carCandidate.root.position.set(spot.x + surf.xOffset, surf.yOffset, spot.z);
        carCandidate.root.rotation.set(surf.pitchX, surf.yawY, 0);
        carCandidate.setVehicleLod(1);
        carCandidate.contactShadow.visible = showContactShadows;
        carCandidate.setHeadlightIntensity(0.22 + currentNightMix * 0.45);
        attachVehicleToScene(carCandidate);
      }
      menuParkedCarsSeeded = true;
    };

    const seedInitialPizzaZones = () => {
      const isMoto = playModeRef.current === 'moto' && difficultyRef.current !== 'infinite';
      for (let i = 0; i < pizzaZonePool.length; i++) {
        const pz = pizzaZonePool[i];
        pz.z = -38.0 - i * PIZZA_ZONE_STEP_Z;
        pz.delivered = false;
        pz.happyJumpTimer = 0;
        pz.rig.orderBadgeMesh.visible = true;
        pz.rig.deliveredBadgeMesh.visible = false;
        pz.rig.floorZoneGroup.visible = true;
        pz.rig.root.visible = isMoto;
      }
      flyingPizzaState.active = false;
      flyingPizzaBoxMesh.visible = false;
      pizzaSlowMoTimer = 0;
      angerVeinRig.visible = false;
    };

    const registerSequentialPickup = () => {
      // Se o combo quebrou recentemente, precisa aguardar o tempo de recarga terminar antes de acumular novos combos!
      if (pickupComboCooldownTimer > 0) {
        return;
      }
      pickupComboCount += 1;
      maxPickupComboRun = Math.max(maxPickupComboRun, pickupComboCount);
      pickupComboTimer = PICKUP_COMBO_MAX_TIME;
      pickupComboNonce += 1;
      const nextMult = Math.min(10, 1 + Math.floor(pickupComboCount / 2));
      if (nextMult > playerState.combo) {
        playerState = { ...playerState, combo: nextMult };
      }
    };

    const triggerSequentialComboBreak = () => {
      if (pickupComboCount >= 1) {
        comboBreakNonce += 1;
        comboBreakEvent = {
          brokenCombo: pickupComboCount,
          nonce: comboBreakNonce,
          mode: playModeRef.current === 'moto' ? 'moto' : 'caramelo',
        };
        pickupComboCount = 0;
        pickupComboTimer = 0;
        pickupComboCooldownTimer = PICKUP_COMBO_COOLDOWN_MAX;
        playerState = { ...playerState, combo: 1 };
        cameraTrauma = Math.max(cameraTrauma, 0.28);
        triggerCustomColorBurst(
          playerState.x,
          playerState.y + 1.05,
          0,
          0xef4444,
          0xfef08a,
          14,
        );
        emitHud(true);
      } else {
        pickupComboCount = 0;
        pickupComboTimer = 0;
      }
    };

    const resetRun = () => {
      brasilWorld?.reset();
      brasilSlowTimer = 0;
      brasilSlowFactor = 1.0;
      mudSplashBurstTimer = 0;
      mudEmitAcc = 0;
      carameloMudLevel = mapId === 'amazonia' ? 0.14 : 0;
      clearMudSplashParticles();
      lizardAmbushActive = false;
      lizardAmbushClock = 0;
      lizardPhaseClip = '';
      cameraLizardRig.visible = false;
      if (leafSplashTimeoutId) {
        window.clearTimeout(leafSplashTimeoutId);
        leafSplashTimeoutId = 0;
      }
      patchTransientFxState({ leafSplash: null });
      introMacawCryPlayed = false;
      beachMacawFlybyActive = false;
      beachMacawFlybyClock = 0;
      beachMacawNextTimer = mapId === 'amazonia' ? 3.5 : 8.5;
      leadCaramelo?.setMudLevel?.(carameloMudLevel);
      sound.setPlayerPlayMode(playModeRef.current);
      sound.stopSuperLaserChargeSfx();
      playerState = createInitialPlayerState(difficultyRef.current);
      // Item 6: Vidas iniciais conforme a dificuldade selecionada (Fácil = 10, Médio = 5, Difícil = 4)
      const initialLives = getInitialLivesForDifficulty(difficultyRef.current);
      playerState.hp = initialLives;
      playerState.maxHp = initialLives;
      hitstopTimer = 0;
      cameraTrauma = 0;
      camRollAngle = 0;
      camRollImpulse = 0;
      landingCamDip = 0;
      landingCamDipVel = 0;
      camVehicleClearY = 0;
      jumpBufferTimer = 0;
      prewarmBotGroup.visible = false;
      prewarmBotState = createPrewarmBotState(false);
      ewmaFrameMs = 16.6;
      adaptiveGraceFrames = deviceProfile.isMobile ? 16 : 60;
      lastAdaptiveAdjustMs = 0;
      prevWasInAir = false;
      prevVelY = 0;
      lastFootstepCycleIdx = -1;
      hoverPulseAccum = 0;
      gaitCycle = 0;
      steerVelocityX = 0;
      holdSteerTimer = 0;
      keysDown.wheelie = false;
      wheelieHoldElapsed = 0;
      wheelieAngle = 0;
      wheelieVel = 0;
      wheelieOverbalanceTimer = 0;
      forkDip = 0;
      forkDipVel = 0;
      chaseDogX = 0;
      chaseDogVelX = 0;
      chaseLungeTimer = 2.6;
      chaseLungeBoost = 0;
      chaseBarkTimer = 3.8;
      motoDogAttackPhase = 'stalking';
      // Item 2 & 6: Aumenta a velocidade e frequência dos ataques dos Caramelos em todas as fases!
      motoDogAttackTimer =
        difficultyRef.current === 'extreme'
          ? 3.1
          : difficultyRef.current === 'hard'
            ? 3.7
            : difficultyRef.current === 'medium'
              ? 5.2
              : 6.6;
      motoDogPhaseClock = 0;
      motoDogWarnBlinkPhase = 0;
      motoDogLockedX = 0;
      motoDogStartX = 0;
      motoDogStartZ = 1.85;
      dodgeSuccessNonce = 0;
      fireBlastDamagedPlayer = false;
      laserBlastDamagedPlayer = false;
      laserBlastIsGroundMiss = false;
      carameloEyeLaserTimer = 0;
      carameloEyeLaserMissed = false;
      leadCaramelo?.setEyeLaserState('idle', 0);
      wheelieShoulderZoomBlend = 0;
      liberatedSoulState.active = false;
      liberatedSoulRig.root.visible = false;
      carameloWarnRig.root.visible = false;
      dangerGroundStrip.root.visible = false;
      brawlFinaleRig.root.visible = false;

      // Somente roda o tutorial na primeira vez no modo Fácil; desativado em Médio, Difícil, Infinito e Hardcore/Inferno
      tutorialCarRef = null;
      tutorialPhase = isTutorialDisabled() ? 'complete' : 'approaching';
      tutorialTimeScale = 1.0;
      tutorialSlowMoClock = 0;
      tutorialBannerTimer = 0;

      specialEndSequence = 'none';
      hardcoreFinaleAct = null;
      Object.assign(hardcoreCutsceneState, createInitialHardcoreCutsceneState());
      hardcoreClimaxMusicTriggered = false;
      hardcoreGameplayMeteorsActive = false;
      hardcoreFadeLight01 = 0;
      hardcoreFadeBlack01 = 0;
      hardcoreEvilSpeechVisible = false;
      hardcoreEvilSpeechAnchor = { xPct: 50, yPct: 24 };
      hardcoreFinaleDialogueSpeaker = null;
      hardcoreFinaleDialogueBeat = 0;
      hardcoreSealTitleVisible = false;
      hardcoreHeavenMix = 0;
      if (meteorFlashLight) meteorFlashLight.intensity = 0;
      cristoSilhouette.reset(corcovadoVista);
      if (hardcoreBeachStage) {
        hardcoreBeachStage.group.visible = false;
        hardcoreBeachStage.group.position.set(0, 0, 0);
      }
      roadMesh.visible = true;
      roadMesh.position.set(0, 0, praiaGroundCenterZ);
      for (const gm of infernoGroundMeshes) {
        gm.visible = true;
        gm.position.y = Number(gm.userData.baseY ?? gm.position.y);
        gm.position.z = Number(gm.userData.baseZ ?? gm.position.z);
      }
      if (infernoSkyTex) {
        dynamicSky.material.uniforms.uDayTex.value = infernoSkyTex;
        dynamicSky.material.uniforms.uSunsetTex.value = goldenHeavenSkyTex;
      }
      if (cutsceneWalkerMotoboy) {
        cutsceneWalkerMotoboy.setCutsceneCinematicPose('idle', 0, 0);
        cutsceneWalkerMotoboy.root.visible = false;
      }
      playerMotoInstance?.setRiderVisible(true);
      hardcoreFinaleRig?.reset();
      corcovadoVista.scale.setScalar(mountainPlacement.scale);
      corcovadoVista.position.set(
        mountainPlacement.x,
        isPraia ? 3.6 : mountainPlacement.y,
        mountainPlacement.z,
      );
      corcovadoVista.rotation.y = 0.16;
      corcovadoVista.updateMatrix();
      corcovadoVista.updateMatrixWorld(true);
      corcovadoVista.visible = !isInferno;
      horizonSkyline.group.visible = !isInferno;
      worldCurveUniforms.uInfernoMapMix.value = isInferno ? 1.0 : 0.0;
      if (infernoCeilingMountains) {
        infernoCeilingMountains.group.position.set(0, 0, 0);
        infernoCeilingMountains.group.visible = isInferno;
      }
      if (infernoFlankingVolcanoes) {
        infernoFlankingVolcanoes.resetDestruction();
        infernoFlankingVolcanoes.group.position.set(0, 0, 0);
        infernoFlankingVolcanoes.group.rotation.set(0, 0, 0);
        infernoFlankingVolcanoes.group.scale.setScalar(1);
        infernoFlankingVolcanoes.group.visible = isInferno;
      }
      const resetHouseY = isPraia || isInferno ? 0 : 0.22;
      const expectedLeftRotY = isPraia || isInferno ? 0 : Math.PI / 2;
      const expectedRightRotY = isPraia || isInferno ? 0 : -Math.PI / 2;
      const resetHouseXLeft = isPraia || isInferno ? 0 : -12.0;
      const resetHouseXRight = isPraia || isInferno ? 0 : 12.0;
      for (let i = 0; i < activeHouseSlots.length; i++) {
        const slot = activeHouseSlots[i];
        slot.z = 12.0 - i * HOUSE_SLOT_STEP_Z;
        slot.leftMesh.userData.baseRotY = expectedLeftRotY;
        slot.rightMesh.userData.baseRotY = expectedRightRotY;
        slot.leftMesh.rotation.set(0, expectedLeftRotY, 0);
        slot.rightMesh.rotation.set(0, expectedRightRotY, 0);
        slot.leftMesh.scale.setScalar(1);
        slot.rightMesh.scale.setScalar(1);
        slot.leftMesh.position.set(resetHouseXLeft, resetHouseY, slot.z);
        slot.rightMesh.position.set(resetHouseXRight, resetHouseY, slot.z);
      }
      if (infernoHorizonExitPortal) infernoHorizonExitPortal.group.visible = isInferno;
      if (infernoFlyingCreatures) infernoFlyingCreatures.group.visible = isInferno;
      specialEndClock = 0;
      specialEndReason = '';
      escapeBikeZ = 0;
      escapeBikeStartX = 0;
      escapeDogStartZ = 0.95;
      escapeSadWhimperPlayed = false;

      pizzasLeft = getPizzaMissionGoal(difficultyRef.current);
      pizzasDelivered = 0;
      inDeliveryZone = false;
      deliveryZoneSide = null;
      activeDeliveryZoneIdx = -1;
      lastPizzaDeliveredNonce = 0;
      pizzaChallengeClock = 0;
      pizzaChallengeMarker = 0.5;
      pizzaChallengeResult = null;
      pickupComboCount = 0;
      pickupComboTimer = 0;
      pickupComboCooldownTimer = 0;
      pickupComboNonce = 0;
      vehicleHitsTaken = 0;
      dogBitesTaken = 0;
      matchDurationSec = 0;
      magnetBuffTimer = 0;
      activeMagnetMaxDuration = MAGNET_BUFF_DURATION;
      magnetPickupNonce = 0;
      immunityPowerTimer = 0;
      reviveRebirthTimer = 0;
      reviveRebirthNonce = 0;
      revivesUsedInRun = 0;
      reviveSparkTimer = 0;
      cutsceneHudThrottleTimer = 0;
      reviveRebirthGroup.visible = false;
      syncSpectralGhostForRoot(playerMotoInstance?.root, false, 0, 0);
      syncSpectralGhostForRoot(leadCaramelo?.root, false, 0, 0);
      if (appliedMenuSessionNonce !== menuSessionNonceRef.current) {
        usedPowersInRun = createFreshUsedPowersInRun();
        powersUsedInRunCount = 0;
        appliedMenuSessionNonce = menuSessionNonceRef.current;
      }
      heliStage = 'inactive';
      heliStageClock = 0;
      heliFlightTimer = 0;
      heliRopeExt01 = 0;
      heliHookClamped01 = 0;
      heliCameraBlend = 0;
      rescueHeliRig.root.visible = false;
      immunityShieldRig.root.visible = false;
      sound.stopHelicopterRescueAudio();
      comboBreakEvent = null;
      carameloAttackCycle = 0;

      riderDamageFlashTimer = 0;
      motoboyBurnTimer = 0;
      motoboyBurnEmberCooldown = 0;
      fireBlastDamagedPlayer = false;
      fireBlastIsGroundMiss = false;
      diaboFireMissTimer = 0;
      clearGroundFireScorches();
      playerMotoInstance?.setRiderBurning(0);
      thermalVisionBlend = 0;
      carameloBitePhase = 'pursuing';
      precisionClock = 0;
      precisionMarkerPhase = 0;
      precisionMarkerValue = 0;
      bitePrepBlend = 0;
      biteStrikeTimer = 0;
      biteLastResult = null;
      impactReactTimer = 0;
      brawlClock = 0;

      bonesCollectedRun = 0;
      maxPickupComboRun = 0;
      perfectBitesRun = 0;
      carameloStamina = 100;
      meatBoostTimer = 0;
      biteCooldownTimer = 0;
      carameloBiteLungeTimer = 0;
      isBiteCurrentlyReady = false;
      aiMotoLane = 0;
      aiMotoX = 0;
      aiMotoVelX = 0;
      aiMotoZ = -12.6;
      aiMotoEscapeVel = 0;
      aiMotoHp = aiMotoMaxHp;
      aiEscapeDistanceMeters = 0;
      aiEscapeGoalMeters = getCarameloEscapeGoalMeters(difficultyRef.current);
      infernoEndBlackoutMix = 0;
      infernoEndProgressMix = 0;
      realisticSun.group.visible = !isInferno;
      motoboysDefeated = 0;
      chasePressure = 0.25;
      aiMotoEscapeTimer = 0;
      aiMotoRespawnTimer = 0;
      aiDecisionCooldown = 0;
      aiSmoothTargetX = 0;
      aiCurbScrapeMeter = 0;
      aiCurbScrapeSide = 1;
      aiCurbWobbleClock = 0;
      aiCurbFallTimer = 0;
      aiCurbSparkCooldown = 0;
      aiCurbTipRoll = 0;
      aiCurbBarWobble = 0;

      if (playerMotoInstance) {
        playerMotoInstance.setRiderDamageFlash(0);
        playerMotoInstance.setRiderThermalVision(0);
        playerMotoInstance.setRiderKnockoutFall(0);
        playerMotoInstance.setPizzaBoxCount(difficultyRef.current === 'infinite' ? 0 : pizzasLeft);
      }
      const desiredDogId = resolveActivePursuerDogId(equippedCarameloRef.current || 'caramelo_default');
      if (!leadCaramelo || currentLoadedDogId !== desiredDogId) {
        loadLeadCaramelo(desiredDogId);
      }
      if (leadCaramelo) {
        leadCaramelo.setBitePrepFactor(0);
        leadCaramelo.setDefeatPose(0);
        leadCaramelo.setSadSitPose(0);
        leadCaramelo.setFireBreathState('idle', 0);
      }

      // Item 12: O mapa da Praia sempre começa durante o dia ensolarado e evolui naturalmente para o entardecer e noite!
      dayNightCycleProgress = isPraia ? 0.04 : presetToCyclePhase(skyPresetRef.current);
      keysDown.left = false;
      keysDown.right = false;
      keysDown.wheelie = false;
      keysDown.jump = false;
      isCrashing = false;
      crashTimer = 0;
      activeCrashReason = '';
      explosionGroup.visible = false;
      clearBikeParticles();
      clearCashPickupBurst();
      clearMagnetTrails();
      clearHeadBanknotes();
      clearWaterSplashParticles();
      for (let i = 0; i < heartPickupPool.length; i++) {
        eraseHeartPickup(heartPickupPool[i]);
      }
      for (let i = 0; i < magnetPickupPool.length; i++) {
        eraseMagnetPickup(magnetPickupPool[i]);
      }
      magnetAuraGroup.visible = false;
      magnetSpawnTimer = 14.0 + Math.random() * 8.0;
      hardcoreHeartsSpawned = 0;
      heartSpawnTimer = difficultyRef.current === 'extreme' ? 18.0 : 12.0;
      headlightGlareIntensity = 0;
      trafficWaveCounter = 0;
      if (isBrasil) {
        // tráfego e obstáculos deste mapa são gerados pelo Brasil World
      } else if (phaseRef.current === 'title') {
        seedStaticMenuParkedCars();
      } else {
        menuParkedCarsSeeded = false;
        seedInitialStreetTraffic();
      }
      seedInitialCashStacks();
      seedInitialDogCollectibles();
      seedInitialManholes();
      seedInitialPizzaZones();
      const isPlayingOrPaused = phaseRef.current === 'playing' || phaseRef.current === 'paused';
      if (phaseRef.current === 'playing') {
        isIntroCutscene = true;
        introCutsceneClock = 0;
        introBarkPlayed = false;
        introGrowlPlayed = false;
        onIntroCutsceneChangeRef.current?.(true);
        if (playModeRef.current === 'moto') {
          sound.startProceduralBikeEngine();
        } else {
          sound.stopProceduralBikeEngine();
        }

        // Item 5: Na Cutscene de Entrada, posiciona casas, favelas, postes e rua atrás dos personagens (+Z)
        // para que o cenário traseiro apareça completo enquanto a câmera estiver virada para eles!
        for (let i = 0; i < activeHouseSlots.length; i++) {
          const slot = activeHouseSlots[i];
          slot.z = 58.8 - i * HOUSE_SLOT_STEP_Z;
          slot.leftMesh.position.z = slot.z;
          slot.rightMesh.position.z = slot.z;
        }
        for (let f = 0; f < favelaPairs.length; f++) {
          const fp = favelaPairs[f];
          fp.z = 56.0 - f * FAVELA_STEP_Z;
          fp.leftFavela.position.z = fp.z;
          fp.rightFavela.position.z = fp.z;
        }
        for (let p = 0; p < polePairs.length; p++) {
          const pp = polePairs[p];
          pp.z = 58.8 - p * POLE_STEP_Z;
          pp.leftPole.position.z = pp.z;
          pp.rightPole.position.z = pp.z;
        }
        for (let r = 0; r < streetMotionRows.length; r++) {
          const row = streetMotionRows[r];
          row.z = 56.0 - r * STREET_MOTION_STEP_Z;
        }
        if (isPraia) {
          for (let c = 0; c < condoSlots.length; c++) {
            const cs = condoSlots[c];
            cs.z = 56.0 - c * CONDO_STEP_Z;
            cs.mesh.position.z = cs.z;
          }
        }
      } else {
        isIntroCutscene = false;
        introCutsceneClock = 0;
        onIntroCutsceneChangeRef.current?.(false);
      }
      if (playerMotoInstance) {
        playerMotoInstance.root.visible = isPlayingOrPaused;
      }
      if (leadCaramelo) {
        leadCaramelo.root.visible = isPlayingOrPaused;
      }
      emitHud(true);
    };

    resetRunRef.current = resetRun;
    startPrewarmRef.current = () => {
      lastStartedPrewarmNonceRef.current = prewarmRequestNonceRef.current;
      prewarmBotState = createPrewarmBotState(true);
      prewarmBotGroup.visible = true;
      ewmaFrameMs = 16.6;
      adaptiveGraceFrames = deviceProfile.isMobile ? 16 : 60;
      lastAdaptiveAdjustMs = 0;
      if (!shadersWarmedUp || !hasWarmedGpuBuffers || hasPendingLazyScene() || lazyCompiledDirty) {
        warmupTexQueue = null;
        warmupTexCursor = 0;
        shadersWarmedUp = false;
        shadersWarmupPending = false;
      }
      resumeTickRef.current?.();
      onPrewarmProgressRef.current?.(Math.round(prewarmBotState.progress), false);
    };
    resetRun();
    if (prewarmRequestNonceRef.current > lastStartedPrewarmNonceRef.current) {
      startPrewarmRef.current();
    }

    // Item 2: Resolve o desvio com Jato de Água durante a câmera lenta do tutorial inicial!
    const completeTutorialSlowMoDodge = (dodgeDir: -1 | 1) => {
      if (tutorialPhase !== 'slowmo') return;
      tutorialPhase = 'complete';
      markEasyTutorialSeen();
      tutorialTimeScale = 1.0;
      tutorialBannerTimer = 2.8;
      sound.playSlowMoTransition(false);
      sound.playWaterGeyserBurst();
      sound.boostGameplayMusicIntensity(0.32, 1.4);
      emitDirectionalWaterSplash(
        playerState.x,
        playerState.y + 0.55,
        0,
        playerState.speed,
        dodgeDir * 6.5,
        20
      );
      if (!isInferno) {
        onWaterJetSplashRef.current?.(0.75);
      }
      cameraTrauma = Math.max(cameraTrauma, 0.35);
      emitHud(true);
    };

    // Item 8: Executa o arremesso fluido com uma mão da Caixa de Pizza para o cliente na calçada!
    const triggerPizzaThrowToZone = (zoneIdx: number) => {
      if (difficultyRef.current === 'infinite') return;
      if (zoneIdx < 0 || zoneIdx >= pizzaZonePool.length) return;
      const pz = pizzaZonePool[zoneIdx];
      if (pz.delivered || pizzasLeft <= 0 || flyingPizzaState.active) return;

      pz.delivered = true;
      inDeliveryZone = false;
      deliveryZoneSide = null;
      activeDeliveryZoneIdx = -1;

      pizzasLeft = Math.max(0, pizzasLeft - 1);
      playerMotoInstance?.setPizzaBoxCount(pizzasLeft);
      const sideSign: -1 | 1 = pz.side === 'left' ? -1 : 1;
      playerMotoInstance?.setPizzaAiming(false, sideSign);
      playerMotoInstance?.triggerPizzaThrow(sideSign);
      sound.playPizzaThrowWhoosh();
      sound.playSlowMoTransition(true);

      // Item 1: Ativa breve câmera lenta cinematográfica no arremesso da pizza + burst cômico na mão!
      pizzaSlowMoTimer = 0.68;

      const targetSurf = sampleRoadSurfaceTransform(pz.z);
      flyingPizzaState.active = true;
      flyingPizzaState.age = 0;
      flyingPizzaState.trailTimer = 0;
      flyingPizzaState.duration = 0.48;
      flyingPizzaState.sideSign = sideSign;
      flyingPizzaState.startX = playerState.x + sideSign * 0.62;
      flyingPizzaState.startY = playerState.y + 1.36;
      flyingPizzaState.startZ = -0.14;
      flyingPizzaState.endX = sideSign * 5.45 + targetSurf.xOffset;
      flyingPizzaState.endY = 1.24 + targetSurf.yOffset;
      flyingPizzaState.endZ = pz.z;
      flyingPizzaState.targetZoneIdx = zoneIdx;
      triggerCustomColorBurst(
        flyingPizzaState.startX,
        flyingPizzaState.startY,
        flyingPizzaState.startZ,
        0xfef08a,
        0xf97316,
        12,
      );
      flyingPizzaBoxMesh.position.set(
        flyingPizzaState.startX,
        flyingPizzaState.startY,
        flyingPizzaState.startZ
      );
      flyingPizzaBoxMesh.visible = true;
      emitHud(true);
    };

    const doThrowPizza = () => {
      if (phaseRef.current !== 'playing' || isCrashing || specialEndSequence !== 'none') return;
      if (playModeRef.current !== 'moto' || difficultyRef.current === 'infinite') return;
      if (activeDeliveryZoneIdx >= 0 && pizzasLeft > 0 && !flyingPizzaState.active) {
        // Sistema de Arremesso Rápido por Clique Instantâneo: clicou/apertou na zona, joga a pizza na hora com sucesso garantido!
        pizzaChallengeResultNonce += 1;
        pizzaChallengeResult = {
          success: true,
          nonce: pizzaChallengeResultNonce,
        };
        triggerPizzaThrowToZone(activeDeliveryZoneIdx);
      }
    };

    // 15. Camera Lane & Movement Controls + Sistema de Mordida no Modo Caramelo
    const triggerLaneShiftFeedback = () => {
      const nowMs = performance.now();
      if (nowMs - lastLaneShiftSfxAt > 140) {
        lastLaneShiftSfxAt = nowMs;
        sound.playLaneShiftSfx(playModeRef.current === 'moto');
      }
    };

    const doShiftLeft = () => {
      if (phaseRef.current !== 'playing' || isCrashing || specialEndSequence !== 'none') return;
      const prevLane = playerState.lane;
      const prevX = playerState.x;
      const stepM =
        tutorialPhase === 'slowmo'
          ? 2.05
          : playModeRef.current === 'caramelo'
          ? 0.78
          : 0.95;
      playerState = shiftLane(playerState, -1, stepM);
      if (playerState.lane !== prevLane || Math.abs((playerState.freeTargetX ?? prevX) - prevX) > 0.1) {
        camRollImpulse = 0.032;
        triggerLaneShiftFeedback();
      }
      if (tutorialPhase === 'slowmo') {
        if (playerState.lane === 0) {
          playerState = shiftLane(playerState, -1, 2.05);
        }
        completeTutorialSlowMoDodge(-1);
      }
    };

    const doShiftRight = () => {
      if (phaseRef.current !== 'playing' || isCrashing || specialEndSequence !== 'none') return;
      const prevLane = playerState.lane;
      const prevX = playerState.x;
      const stepM =
        tutorialPhase === 'slowmo'
          ? 2.05
          : playModeRef.current === 'caramelo'
          ? 0.78
          : 0.95;
      playerState = shiftLane(playerState, 1, stepM);
      if (playerState.lane !== prevLane || Math.abs((playerState.freeTargetX ?? prevX) - prevX) > 0.1) {
        camRollImpulse = -0.032;
        triggerLaneShiftFeedback();
      }
      if (tutorialPhase === 'slowmo') {
        if (playerState.lane === 0) {
          playerState = shiftLane(playerState, 1, 2.05);
        }
        completeTutorialSlowMoDodge(1);
      }
    };

    const doJump = () => {
      if (phaseRef.current !== 'playing' || isCrashing || specialEndSequence !== 'none') return;
      if (tutorialPhase === 'slowmo') {
        const safeDir: -1 | 1 = Math.random() < 0.5 ? -1 : 1;
        playerState = shiftLane(playerState, safeDir);
        playerState = triggerJump(playerState);
        jumpBufferTimer = 0;
        if (playModeRef.current === 'caramelo') {
          sound.playBoing();
        } else {
          sound.playMotoJumpSfx();
        }
        completeTutorialSlowMoDodge(safeDir);
        return;
      }
      const isMoto = playModeRef.current !== 'caramelo';
      const tapRes = triggerSingleTapJump(playerState);
      if (tapRes.jumped) {
        playerState = tapRes.state;
        jumpBufferTimer = 0;
        wheelieHoldElapsed = 0;
        if (!isMoto) {
          sound.playBoing();
        } else {
          sound.playMotoJumpSfx();
        }
      } else {
        jumpBufferTimer = JUMP_BUFFER_MAX_SECONDS;
      }
    };

    const doRoll = () => {
      if (phaseRef.current !== 'playing' || isCrashing || specialEndSequence !== 'none') return;
      if (tutorialPhase === 'slowmo') {
        const safeDir: -1 | 1 = -1;
        playerState = shiftLane(playerState, safeDir);
        completeTutorialSlowMoDodge(safeDir);
        return;
      }
      playerState = triggerRoll(playerState);
    };

    // Avalia a região exata na Barra de Precisão da Mordida (Item 3: Vermelho | Laranja | Amarelo | VERDE)
    const evaluatePrecisionQuality = (markerPos01: number): BitePrecisionQuality => {
      if (markerPos01 >= 0.41 && markerPos01 <= 0.59) return 'perfect'; // Verde Central (18%)
      if ((markerPos01 >= 0.30 && markerPos01 < 0.41) || (markerPos01 > 0.59 && markerPos01 <= 0.70)) {
        return 'good'; // Amarelo (22%)
      }
      if ((markerPos01 >= 0.16 && markerPos01 < 0.30) || (markerPos01 > 0.70 && markerPos01 <= 0.84)) {
        return 'weak'; // Laranja (28%)
      }
      return 'miss'; // Vermelho nas pontas (32%)
    };

    const triggerCarameloVictoryFinale = (playBoing = true) => {
      carameloBitePhase = 'brawl_leap';
      brawlClock = 0;
      brawlStartX = playerState.x;
      brawlStartZ = 0;
      brawlCenterX = aiMotoX * 0.65;
      brawlCenterZ = THREE.MathUtils.clamp(aiMotoZ - 1.35, -5.2, -3.4);
      if (playBoing) {
        sound.playBoing();
      }
      // Limpa perigos imediatos próximos à câmera para o grand finale brilhar sem interrupção
      for (let i = 0; i < trafficPool.length; i++) {
        if (trafficPool[i].inUse && trafficPool[i].z > -38) {
          eraseVehicleFromScene(trafficPool[i]);
        }
      }
      for (let i = 0; i < manholePool.length; i++) {
        if (manholePool[i].inUse && manholePool[i].z > -32) {
          eraseManhole(manholePool[i]);
        }
      }
    };

    const resolveCarameloPrecisionBite = (quality: BitePrecisionQuality) => {
      const isSuperDog = leadCaramelo?.spec.id === 'caramelo_super';
      const isDiaboDog = isDiaboCarameloId(leadCaramelo?.spec.id);
      leadCaramelo?.setBitePrepFactor(0);
      biteResultNonce += 1;
      const attackVariant: 'snap_bite' | 'spin_whip' | 'alpha_pounce' =
        quality === 'perfect'
          ? 'alpha_pounce'
          : carameloAttackCycle++ % 2 === 0
            ? 'snap_bite'
            : 'spin_whip';
      biteLastResult = {
        quality,
        nonce: biteResultNonce,
        variant: quality === 'miss' ? undefined : attackVariant,
      };
      isBiteCurrentlyReady = false;

      if (quality === 'miss') {
        // Vermelho -> Erro: mordida falha (Super Caramelo acerta o chão c/ laser; Caramelo Diabo incendeia o asfalto!), quebra combo!
        if (isSuperDog || isDiaboDog) {
          const missGroundX = THREE.MathUtils.clamp(
            aiMotoX + (aiMotoX >= playerState.x ? -0.95 : 0.95),
            -4.2,
            4.2,
          );
          const missZ = isDiaboDog ? -3.4 : -3.6;
          const missSurf = sampleRoadSurfaceTransform(missZ);
          if (isSuperDog) {
            carameloEyeLaserMissed = true;
            carameloEyeLaserTimer = CARAMELO_EYE_LASER_DUR;
            _carameloEyeLaserTarget.set(missGroundX + missSurf.xOffset, missSurf.yOffset + 0.04, missZ);
            sound.playSuperLaserSfx(false);
            cameraTrauma = Math.max(cameraTrauma, 0.34);
            triggerCustomColorBurst(_carameloEyeLaserTarget.x, _carameloEyeLaserTarget.y + 0.14, missZ, 0xef4444, 0xfca5a5, 16);
          } else {
            diaboFireMissTimer = 0.68;
            _carameloFireTarget.set(missGroundX + missSurf.xOffset, missSurf.yOffset + 0.05, missZ);
            sound.playDemonFireBreathSfx();
            cameraTrauma = Math.max(cameraTrauma, 0.42);
            triggerGroundFireScorch(_carameloFireTarget.x, _carameloFireTarget.y, missZ, 1.18);
            triggerCustomColorBurst(_carameloFireTarget.x, _carameloFireTarget.y + 0.22, missZ, 0xff5500, 0xfef08a, 22);
          }
        }
        sound.playBitePrecisionConfirm('miss', isSuperDog);
        triggerSequentialComboBreak();
        biteCooldownTimer = 1.65;
        carameloBitePhase = 'escaping';
        aiMotoEscapeVel = 1.5;
        aiMotoEscapeTimer = 1.65;
        chasePressure = 0.05;
        emitHud(true);
        return;
      }

      // Item 11: Super Caramelo dispara Visão Laser pelos olhos sem pular; Caramelo Diabo incendeia o Motoboy; demais cães mordem!
      aiCurbScrapeMeter = 0;
      aiCurbFallTimer = 0;
      aiCurbTipRoll = 0;
      aiCurbBarWobble = 0;
      playerMotoInstance?.setRiderKnockoutFall(0);
      biteCooldownTimer = BITE_COOLDOWN_MAX;
      biteStrikeTimer = 0.34;
      if (quality === 'perfect') {
        perfectBitesRun += 1;
      }
      if (isSuperDog) {
        carameloEyeLaserMissed = false;
        carameloEyeLaserTimer = CARAMELO_EYE_LASER_DUR;
        _carameloEyeLaserTarget.set(aiMotoX, 0.96, aiMotoZ + 0.22);
        sound.playSuperLaserSfx(true);
      } else if (isDiaboDog) {
        diaboFireMissTimer = 0;
        _carameloFireTarget.set(aiMotoX, 0.96, aiMotoZ + 0.20);
        motoboyBurnTimer = quality === 'perfect' ? 3.2 : 2.55;
        sound.playDemonFireBreathSfx();
      } else {
        leadCaramelo?.triggerBiteChomp(attackVariant);
        sound.playCustomBark();
      }
      sound.playBitePrecisionConfirm(quality, isSuperDog);

      const squashPower = quality === 'perfect' ? 1.18 : quality === 'good' ? 0.90 : 0.64;
      const burstCount = quality === 'perfect' ? 28 : quality === 'good' ? 20 : 12;
      const accentColor = isSuperDog
        ? 0xef4444
        : attackVariant === 'alpha_pounce'
          ? 0x4ade80
          : attackVariant === 'spin_whip'
            ? 0x38bdf8
            : 0xfacc15;

      playerMotoInstance?.triggerRiderSquash(squashPower);
      triggerCustomColorBurst(aiMotoX, 0.86, aiMotoZ + 0.32, isSuperDog ? 0xff1e2d : 0xf97316, accentColor, burstCount);
      triggerCustomColorBurst(playerState.x, playerState.y + 0.65, -0.35, isSuperDog ? 0xff4444 : 0xfef08a, accentColor, 10);
      riderDamageFlashTimer = 0.58;
      damageScreenFlashNonce += 1;
      cameraTrauma = Math.max(
        cameraTrauma,
        quality === 'perfect' ? 0.90 : quality === 'good' ? 0.70 : 0.54,
      );

      // Cada mordida confirmada no Modo Caramelo retira 1 coração do Motoboy (carros em trânsito tiram 2!)
      const hpDamage = 1;
      aiMotoHp = Math.max(0, aiMotoHp - hpDamage);
      chasePressure = 0;

      const nextCombo = Math.min(10, playerState.combo + 1);
      const scoreGain =
        (quality === 'perfect' ? 480 : quality === 'good' ? 310 : 190) * nextCombo;
      const coinGain = quality === 'perfect' ? 4 : quality === 'good' ? 3 : 2;
      const cashBonus =
        difficultyRef.current === 'infinite'
          ? 50
          : quality === 'perfect'
            ? 180
            : quality === 'good'
              ? 120
              : 75;

      playerState = {
        ...playerState,
        coins: playerState.coins + coinGain,
        combo: nextCombo,
        score: playerState.score + scoreGain,
      };
      onBoneCollectedRef.current?.(cashBonus, 'bite');

      if (aiMotoHp <= 0) {
        triggerCarameloVictoryFinale(!isSuperDog);
      } else {
        // Item 4: Reage primeiro ao impacto (achatado) e em seguida acelera progressivamente fugindo!
        carameloBitePhase = 'impact_react';
        impactReactTimer = 0.28;
        aiMotoEscapeVel = 0;
        aiMotoEscapeTimer = 1.85;
      }

      emitHud(true);
    };

    // Ação de Mordida ("MORDER") em 2 Etapas no Modo Caramelo (Item 2 & Item 3):
    // 1º Toque: Aproximação suave c/ postura de preparação + abre Barra de Precisão!
    // 2º Toque: Trava o marcador em movimento e executa a mordida!
    const doCarameloBite = () => {
      if (phaseRef.current !== 'playing' || isCrashing) return;
      if (playModeRef.current !== 'caramelo') return;
      if (carameloBitePhase === 'brawl_leap' || carameloBitePhase === 'brawl_cloud') return;

      if (carameloBitePhase === 'curb_fall') {
        resolveCarameloPrecisionBite('perfect');
        return;
      }

      if (carameloBitePhase === 'precision') {
        const quality = evaluatePrecisionQuality(precisionMarkerValue);
        resolveCarameloPrecisionBite(quality);
        return;
      }

      if (carameloBitePhase !== 'pursuing') return;
      if (!isBiteCurrentlyReady || biteCooldownTimer > 0 || aiMotoRespawnTimer > 0) return;

      carameloBitePhase = 'precision';
      precisionClock = 0;
      precisionMarkerPhase = 0;
      precisionMarkerValue = 0;
      if (leadCaramelo?.spec.id === 'caramelo_super') {
        sound.playSuperLaserChargeSfx();
      } else {
        sound.playAttackWarning();
      }
      emitHud(true);
    };

    const triggerWheelieAudio = () => {
      const nowMs = performance.now();
      if (!playerState.isJumping && !playerState.isRolling && wheelieAngle < 0.08 && nowMs - lastWheelieSfxAt > 550) {
        lastWheelieSfxAt = nowMs;
        sound.playWheelieSfx();
      }
    };

    const doWheelie = () => {
      if (phaseRef.current !== 'playing' || isCrashing || specialEndSequence !== 'none') return;
      if (playModeRef.current === 'caramelo') {
        doCarameloBite();
      }
      // Grau exige segurar o botão/tecla continuamente; toque rápido não trava mais a empinada.
    };

    const triggerPizzaVictorySequence = () => {
      if (difficultyRef.current === 'infinite' || pizzasLeft > 0 || specialEndSequence !== 'none') return;
      const isMotoModeNow = playModeRef.current === 'moto';
      const useHardcoreFinale = isMotoModeNow && (isInferno || difficultyRef.current === 'extreme');
      specialEndSequence = useHardcoreFinale ? 'hardcore_moto_victory' : 'pizza_escape';
      specialEndClock = 0;
      escapeBikeZ = 0;
      escapeBikeStartX = playerState.x;
      escapeDogStartZ = 1.15;
      escapeSadWhimperPlayed = false;
      if (isIntroCutscene) {
        isIntroCutscene = false;
        angerVeinRig.visible = false;
        onIntroCutsceneChangeRef.current?.(false);
      }
      if (useHardcoreFinale) {
        if (heliStage !== 'inactive') {
          heliStage = 'inactive';
          heliCameraBlend = 0;
          rescueHeliRig.root.visible = false;
          sound.stopHelicopterRescueAudio();
        }
        magnetBuffTimer = 0;
        magnetAuraGroup.visible = false;
        immunityPowerTimer = 0;
        syncSpectralGhostForRoot(playerMotoInstance?.root, false, 0, 0);
        syncSpectralGhostForRoot(leadCaramelo?.root, false, 0, 0);
        hardcoreFinaleAct = 'inferno_front_chase';
        hardcoreGameplayMeteorsActive = false;
        hardcoreFadeLight01 = 0;
        hardcoreFadeBlack01 = 0;
        hardcoreEvilSpeechVisible = false;
        hardcoreEvilSpeechAnchor = { xPct: 50, yPct: 24 };
        hardcoreFinaleDialogueSpeaker = null;
        hardcoreFinaleDialogueBeat = 0;
        hardcoreSealTitleVisible = false;
        Object.assign(hardcoreCutsceneState, createInitialHardcoreCutsceneState());
        if (!hardcoreClimaxMusicTriggered) {
          hardcoreClimaxMusicTriggered = true;
          sound.startHardcoreUnifiedFinaleMusic();
        }
        sound.setHardcoreFinaleMusicStage('climax');
        playerState = { ...playerState, x: -0.78, lane: 0, y: 0, vy: 0, isRolling: false };
        if (playerMotoInstance) {
          playerMotoInstance.root.visible = true;
          playerMotoInstance.setRiderVisible(true);
          playerMotoInstance.root.position.set(-0.78, 0, -1.6);
          playerMotoInstance.root.rotation.set(0, 0, 0);
        }
        if (leadCaramelo) {
          leadCaramelo.root.visible = true;
        }
        if (hardcoreBeachStage) {
          hardcoreBeachStage.group.visible = false;
        }
        for (let i = 0; i < trafficPool.length; i++) {
          trafficPool[i].inUse = false;
          trafficPool[i].root.visible = false;
        }
        for (let i = 0; i < manholePool.length; i++) {
          manholePool[i].inUse = false;
          manholePool[i].rig.root.visible = false;
        }
        for (let i = 0; i < cashStackPool.length; i++) {
          cashStackPool[i].inUse = false;
          cashStackPool[i].visible = false;
        }
        for (let i = 0; i < heartPickupPool.length; i++) {
          heartPickupPool[i].inUse = false;
          heartPickupPool[i].root.visible = false;
        }
        for (let i = 0; i < magnetPickupPool.length; i++) {
          eraseMagnetPickup(magnetPickupPool[i]);
        }
        for (let i = 0; i < pizzaZonePool.length; i++) {
          pizzaZonePool[i].rig.root.visible = false;
        }
        clearGroundFireScorches();
        specialEndReason = 'MISSÃO CONCLUÍDA! PORTAL DO INFERNO FECHADO & ALMAS LIBERTADAS!';
      } else {
        specialEndReason = 'MISSÃO CONCLUÍDA! Todas as Pizzas Entregues!';
      }
      sound.playCartoonDodgeSuccess();
      emitHud(true);
    };

    const deliverFortyPizzasBatch = (): { remainingPizzas: number; triggeredFinale: boolean } => {
      if (
        playModeRef.current !== 'moto' ||
        difficultyRef.current === 'infinite' ||
        isCrashing ||
        specialEndSequence !== 'none'
      ) {
        return { remainingPizzas: pizzasLeft, triggeredFinale: false };
      }
      const batch = Math.min(40, Math.max(0, pizzasLeft));
      if (batch <= 0) {
        return { remainingPizzas: 0, triggeredFinale: false };
      }
      pizzasLeft = Math.max(0, pizzasLeft - batch);
      pizzasDelivered += batch;
      lastPizzaDeliveredNonce += 1;
      inDeliveryZone = false;
      flyingPizzaState.active = false;
      flyingPizzaBoxMesh.visible = false;
      playerMotoInstance?.setPizzaBoxCount(pizzasLeft);
      playerMotoInstance?.setPizzaAiming(false);

      const nextCombo = Math.min(10, playerState.combo + 1);
      playerState = {
        ...playerState,
        coins: playerState.coins + batch * 3,
        combo: nextCombo,
        score: playerState.score + batch * 350,
      };
      onCashCollectedRef.current?.(batch * 150, 100);
      sound.playPizzaDeliveredChime();

      if (
        (isInferno || difficultyRef.current === 'extreme') &&
        pizzasDelivered >= 50 &&
        pizzasLeft > 0
      ) {
        hardcoreGameplayMeteorsActive = true;
        if (!hardcoreClimaxMusicTriggered) {
          hardcoreClimaxMusicTriggered = true;
          sound.startHardcoreUnifiedFinaleMusic();
        }
      }

      if (pizzasLeft <= 0) {
        triggerPizzaVictorySequence();
        return { remainingPizzas: 0, triggeredFinale: true };
      }

      emitHud(true);
      return { remainingPizzas: pizzasLeft, triggeredFinale: false };
    };

    const tryConsumeAutoRevive = (): boolean => {
      if ((powerInventoryRef.current.revive ?? 0) <= 0) return false;
      powerInventoryRef.current = {
        ...powerInventoryRef.current,
        revive: Math.max(0, (powerInventoryRef.current.revive ?? 0) - 1),
      };
      revivesUsedInRun += 1;
      reviveRebirthNonce += 1;
      reviveRebirthTimer = REVIVE_REBIRTH_DURATION;
      reviveSparkTimer = 0;
      onPowerConsumedRef.current?.('revive');
      sound.playRebirthSfx();

      const restoredHp = Math.max(2, playerState.maxHp);
      isCrashing = false;
      crashTimer = 0;
      explosionGroup.visible = false;
      motoboyBurnTimer = 0;
      riderDamageFlashTimer = 0;
      motoDogAttackPhase = 'stalking';
      motoDogAttackTimer = 4.6;
      chaseDogVelX = 0;
      leadCaramelo?.setBitePrepFactor(0);
      leadCaramelo?.setEyeLaserState('idle', 0);
      leadCaramelo?.setFireBreathState('idle', 0);
      cameraTrauma = Math.max(cameraTrauma, 0.92);

      // Limpa perigos muito próximos para renascimento limpo e seguro na pista
      for (let vi = 0; vi < trafficPool.length; vi++) {
        const tv = trafficPool[vi];
        if (tv.inUse && tv.z > -18 && tv.z < 5) {
          tv.inUse = false;
          tv.root.visible = false;
        }
      }
      for (let mi = 0; mi < manholePool.length; mi++) {
        const mh = manholePool[mi];
        if (mh.inUse && mh.z > -16 && mh.z < 4) {
          mh.damagedPlayer = true;
        }
      }

      triggerCustomColorBurst(
        playerState.x,
        Math.max(0.65, playerState.y + 0.9),
        0,
        0xfde047,
        0xffffff,
        26,
      );
      playerState = {
        ...playerState,
        hp: restoredHp,
        invulnerableTimer: 4.2,
        vy: Math.max(playerState.vy, 6.2),
        isJumping: true,
        isRolling: false,
      };
      if (playerMotoInstance) {
        playerMotoInstance.root.visible = true;
        playerMotoInstance.setRiderVisible(true);
        playerMotoInstance.setRiderDamageFlash(0);
        playerMotoInstance.setRiderBurning(0);
      }
      if (leadCaramelo) {
        leadCaramelo.root.visible = true;
      }
      emitHud(true);
      return true;
    };

    const tryActivatePower = (powerId: PowerUpId): boolean => {
      const eligibility = getPowerActivationEligibility({
        powerId,
        stock: powerInventoryRef.current,
        usedInRun: usedPowersInRun,
        powersUsedCount: powersUsedInRunCount,
        isInfernoMap: isInferno || difficultyRef.current === 'extreme',
        immunityActive: immunityPowerTimer > 0.05,
        magnetActive: magnetBuffTimer > 0.05,
        helicopterActive: heliStage !== 'inactive',
        playMode: playModeRef.current,
        isGameplayReady:
          phaseRef.current === 'playing' &&
          !isCrashing &&
          !isIntroCutscene &&
          specialEndSequence === 'none' &&
          carameloBitePhase !== 'brawl_leap' &&
          carameloBitePhase !== 'brawl_cloud',
      });
      if (!eligibility.canActivate) return false;

      usedPowersInRun = { ...usedPowersInRun, [powerId]: true };
      powersUsedInRunCount += 1;
      powerInventoryRef.current = {
        ...powerInventoryRef.current,
        [powerId]: Math.max(0, (powerInventoryRef.current[powerId] ?? 0) - 1),
      };
      onPowerConsumedRef.current?.(powerId);
      sound.playPowerActivateSfx(powerId);

      if (powerId === 'immunity') {
        immunityPowerTimer = STORE_POWER_DURATION;
        triggerCustomColorBurst(playerState.x, playerState.y + 0.9, 0, 0x38bdf8, 0x93c5fd, 18);
      } else if (powerId === 'magnet') {
        activeMagnetMaxDuration = STORE_POWER_DURATION;
        magnetBuffTimer = STORE_POWER_DURATION;
        magnetPickupNonce += 1;
        sound.playMagnetPickup();
        triggerCustomColorBurst(playerState.x, playerState.y + 0.85, 0, 0xef4444, 0x38bdf8, 16);
      } else if (powerId === 'helicopter') {
        const entryX = (Math.random() - 0.5) * 3.8;
        const exitX = (Math.random() - 0.5) * 4.2;
        heliStartPos.set(entryX, 29.0 + Math.random() * 4.5, -94.0);
        heliExitPos.set(exitX, 31.0, -102.0);
        heliPos.copy(heliStartPos);
        heliPrevX = heliStartPos.x;
        heliStage = 'approaching';
        heliStageClock = 0;
        heliFlightTimer = HELI_POWER_DURATION;
        heliRopeExt01 = 0;
        heliHookClamped01 = 0;
        heliBankRoll = 0;
        heliPitchTilt = -0.18;
        heliYawAngle = Math.atan2(-(playerState.x - heliStartPos.x), -(0 - heliStartPos.z));
        rescueHeliRig.root.visible = true;
        rescueHeliRig.root.position.copy(heliPos);
        sound.startHelicopterRescueAudio();
      }

      emitHud(true);
      return true;
    };

    controlTriggerRef.current = {
      left: doShiftLeft,
      right: doShiftRight,
      jump: doJump,
      roll: doRoll,
      wheelie: doWheelie,
      bite: doCarameloBite,
      throwPizza: doThrowPizza,
      activatePower: tryActivatePower,
      deliverFortyPizzas: deliverFortyPizzasBatch,
      setHoldLeft: (down: boolean) => {
        keysDown.left = down;
        if (down) doShiftLeft();
      },
      setHoldRight: (down: boolean) => {
        keysDown.right = down;
        if (down) doShiftRight();
      },
      setHoldWheelie: (down: boolean) => {
        if (playModeRef.current === 'caramelo') {
          keysDown.wheelie = false;
          wheelieHoldElapsed = 0;
          if (down) doCarameloBite();
          return;
        }
        keysDown.wheelie = down;
        if (!down) {
          wheelieHoldElapsed = 0;
        }
      },
      setHoldJump: (down: boolean) => {
        keysDown.jump = down;
        if (down) {
          doJump();
        }
      },
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (phaseRef.current === 'playing' && !isCrashing && specialEndSequence === 'none') {
        if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
          e.preventDefault();
          keysDown.left = true;
          if (!e.repeat) doShiftLeft();
        } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
          e.preventDefault();
          keysDown.right = true;
          if (!e.repeat) doShiftRight();
        } else if (e.code === 'KeyF' || e.code === 'Enter') {
          e.preventDefault();
          if (!e.repeat) doThrowPizza();
        } else if (e.code === 'KeyQ') {
          // Tecla Q é EXCLUSIVA para JOGAR A PIZZA (ou morder no Modo Caramelo)!
          e.preventDefault();
          if (playModeRef.current === 'caramelo') {
            if (!e.repeat) doCarameloBite();
          } else {
            if (!e.repeat) doThrowPizza();
          }
        } else if (e.code === 'KeyE') {
          e.preventDefault();
          if (playModeRef.current === 'caramelo') {
            if (!e.repeat) doCarameloBite();
          } else {
            keysDown.wheelie = true;
          }
        } else if (e.code === 'Space') {
          // Tecla Espaço executa 1 pulo por toque e prolonga o arco suavemente ao segurar (sem quicar em loop)
          e.preventDefault();
          if (
            playModeRef.current === 'caramelo' &&
            (carameloBitePhase === 'precision' || isBiteCurrentlyReady)
          ) {
            if (!e.repeat) doCarameloBite();
          } else {
            keysDown.jump = true;
            if (!e.repeat) doJump();
          }
        } else if (e.code === 'KeyW') {
          e.preventDefault();
          if (playModeRef.current === 'moto') {
            // Item 3: A tecla W controla a empinada da motocicleta (segurar para dar Grau)!
            keysDown.wheelie = true;
          } else {
            keysDown.jump = true;
            if (!e.repeat) doJump();
          }
        } else if (e.code === 'ArrowUp') {
          e.preventDefault();
          keysDown.jump = true;
          if (!e.repeat) doJump();
        } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
          if (!e.repeat) {
            e.preventDefault();
            doRoll();
          }
        } else if (e.code === 'Digit1' || e.code === 'Numpad1') {
          if (!e.repeat) {
            tryActivatePower('immunity');
          }
        } else if (e.code === 'Digit2' || e.code === 'Numpad2') {
          if (!e.repeat) {
            tryActivatePower('magnet');
          }
        } else if (e.code === 'Digit3' || e.code === 'Numpad3') {
          if (!e.repeat) {
            tryActivatePower('helicopter');
          }
        }
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        keysDown.left = false;
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        keysDown.right = false;
      } else if (e.code === 'KeyQ' || e.code === 'KeyE') {
        keysDown.wheelie = false;
        wheelieHoldElapsed = 0;
      } else if (e.code === 'KeyW') {
        keysDown.wheelie = false;
        keysDown.jump = false;
        wheelieHoldElapsed = 0;
      } else if (e.code === 'Space' || e.code === 'ArrowUp') {
        keysDown.jump = false;
      }
    };

    let activeSwipePointerId: number | null = null;
    let continuousDragState: ContinuousDragState | null = null;
    let touchStartX = 0;
    let touchStartY = 0;
    let dragInitialTargetX = 0;
    let swipeConsumed = false;
    let lastSwipeStepAtMs = 0;

    const canAcceptGameplayPointer = (): boolean =>
      phaseRef.current === 'playing' &&
      !isCrashing &&
      specialEndSequence === 'none' &&
      carameloBitePhase !== 'brawl_leap' &&
      carameloBitePhase !== 'brawl_cloud';

    const isInteractiveControlTarget = (target: EventTarget | null): boolean => {
      const el = target as HTMLElement | null;
      if (!el || typeof el.closest !== 'function') return false;
      return Boolean(
        el.closest('button, a, input, select, textarea, [role="button"], [data-no-drag-steer="true"]')
      );
    };

    const resetSwipeSession = (applySmoothRelease: boolean) => {
      if (applySmoothRelease && controlSchemeRef.current === 'drag' && continuousDragState) {
        playerState.freeTargetX = computeGentleDragReleaseTargetX(
          playerState.x,
          playerState.vx ?? 0,
          ROAD_PLAYABLE_HALF_WIDTH
        );
      }
      if (activeSwipePointerId !== null) {
        try {
          if (canvasEl.hasPointerCapture?.(activeSwipePointerId)) {
            canvasEl.releasePointerCapture(activeSwipePointerId);
          }
        } catch {
          // Ignore environments without pointer capture
        }
      }
      activeSwipePointerId = null;
      continuousDragState = null;
      swipeConsumed = false;
    };

    const dispatchSwipeDirection = (dx: number, dy: number): boolean => {
      if (!canAcceptGameplayPointer()) {
        return false;
      }
      if (Math.abs(dx) < 18 && Math.abs(dy) < 18) return false;
      if (Math.abs(dx) > Math.abs(dy)) {
        const goLeft = invertTouchRef.current ? dx > 0 : dx < 0;
        if (goLeft) doShiftLeft();
        else doShiftRight();
      } else {
        if (dy < 0) doJump();
        else doRoll();
      }
      return true;
    };

    const onPointerDown = (e: PointerEvent) => {
      if (isInteractiveControlTarget(e.target)) return;
      // Isolamento multitoque: mantém o primeiro dedo ativo na área de arraste mesmo se outro dedo tocar botões
      if (activeSwipePointerId !== null && activeSwipePointerId !== e.pointerId) return;

      activeSwipePointerId = e.pointerId;
      touchStartX = e.clientX;
      touchStartY = e.clientY;
      dragInitialTargetX = playerState.freeTargetX ?? playerState.x;
      swipeConsumed = false;
      continuousDragState = createContinuousDragState(
        e.pointerId,
        e.clientX,
        e.clientY,
        dragInitialTargetX
      );
      try {
        canvasEl.setPointerCapture?.(e.pointerId);
      } catch {
        // Ignore synthetic pointer capture limitations
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      if (activeSwipePointerId === null || e.pointerId !== activeSwipePointerId) return;
      if (!canAcceptGameplayPointer()) return;

      if (controlSchemeRef.current === 'drag') {
        if (!continuousDragState) {
          continuousDragState = createContinuousDragState(
            e.pointerId,
            touchStartX,
            touchStartY,
            playerState.freeTargetX ?? playerState.x
          );
        }
        const prevTargetX = playerState.freeTargetX ?? playerState.x;
        const prevLaneBucket = Math.max(-1, Math.min(1, Math.round(prevTargetX / LANE_WIDTH)));
        // Mantém alvo continuamente sincronizado caso mude externamente
        continuousDragState.targetX = prevTargetX;

        const stepRes = stepContinuousDragState(continuousDragState, {
          clientX: e.clientX,
          clientY: e.clientY,
          viewportWidth: window.innerWidth || initW || 390,
          roadHalfWidth: ROAD_PLAYABLE_HALF_WIDTH,
          nowMs: performance.now(),
          invertTouch: invertTouchRef.current,
          sensitivity: 1.15,
          deadzonePx: 5,
        });

        if (stepRes.didSteer) {
          playerState.freeTargetX = stepRes.nextTargetX;
          const nextLaneBucket = Math.max(
            -1,
            Math.min(1, Math.round(stepRes.nextTargetX / LANE_WIDTH))
          );
          if (nextLaneBucket !== prevLaneBucket) {
            const steerRightVisual = stepRes.nextTargetX > prevTargetX;
            camRollImpulse = steerRightVisual ? -0.024 : 0.024;
            triggerLaneShiftFeedback();
          }

          if (tutorialPhase === 'slowmo' && Math.abs(stepRes.nextTargetX - dragInitialTargetX) >= 0.78) {
            const dodgeDir: -1 | 1 = stepRes.nextTargetX >= dragInitialTargetX ? 1 : -1;
            completeTutorialSlowMoDodge(dodgeDir);
          }
        }

        if (stepRes.triggerJump) doJump();
        if (stepRes.triggerRoll) doRoll();
        return;
      }

      const dx = e.clientX - touchStartX;
      const dy = e.clientY - touchStartY;
      if (!swipeConsumed) {
        if (dispatchSwipeDirection(dx, dy)) {
          swipeConsumed = true;
          touchStartX = e.clientX;
          touchStartY = e.clientY;
          lastSwipeStepAtMs = performance.now();
        }
      } else if (Math.abs(dx) >= 44 && Math.abs(dx) > Math.abs(dy) * 1.35) {
        // Permite trocar mais de 1 faixa em um arrasto contínuo sem precisar soltar o dedo
        const nowMs = performance.now();
        if (nowMs - lastSwipeStepAtMs >= 95) {
          const goLeft = invertTouchRef.current ? dx > 0 : dx < 0;
          if (goLeft) doShiftLeft();
          else doShiftRight();
          touchStartX = e.clientX;
          touchStartY = e.clientY;
          lastSwipeStepAtMs = nowMs;
        }
      }
    };

    const onPointerUp = (e: PointerEvent) => {
      if (activeSwipePointerId !== null && e.pointerId !== activeSwipePointerId) return;
      if (controlSchemeRef.current !== 'drag' && !swipeConsumed) {
        dispatchSwipeDirection(e.clientX - touchStartX, e.clientY - touchStartY);
      } else if (controlSchemeRef.current === 'drag' && continuousDragState && !continuousDragState.movedSinceDown) {
        const dy = e.clientY - touchStartY;
        if (Math.abs(dy) >= 24 && Math.abs(dy) >= Math.abs(e.clientX - touchStartX)) {
          if (dy < 0) doJump();
          else doRoll();
        }
      }
      resetSwipeSession(true);
    };

    const onPointerCancel = (e: PointerEvent) => {
      if (activeSwipePointerId === null || e.pointerId === activeSwipePointerId) {
        resetSwipeSession(true);
      }
    };

    const onWindowBlurForTouch = () => {
      keysDown.left = false;
      keysDown.right = false;
      keysDown.wheelie = false;
      keysDown.jump = false;
      wheelieHoldElapsed = 0;
      resetSwipeSession(false);
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    const canvasEl = renderer.domElement;
    let isDisposed = false;
    let flareViewportW = initW;
    let flareViewportH = initH;
    const _flareSunPos = new THREE.Vector3();
    const _flareProj = new THREE.Vector3();
    let flareOpacityCur = 0;
    let flareSunXCur = initW * 0.5;
    let flareSunYCur = initH * 0.25;
    let flareHasAnchored = false;
    let flareDomVisible = false;

    const updateSolarLensFlare = (dtVal: number, elapsedVal: number) => {
      const layer = lensFlareLayerRef.current;
      if (!layer) return;

      const curPhase = phaseRef.current;
      let targetOp = 0;
      const flashDamp = 1 - THREE.MathUtils.clamp((hardcoreFadeLight01 - 0.15) / 0.45, 0, 1);

      if (
        !isDisposed &&
        inspectedHouseRef.current === null &&
        curPhase !== 'gameover' &&
        flashDamp > 0.02
      ) {
        if (
          specialEndSequence === 'hardcore_moto_victory' &&
          hardcoreCutsceneState.act === 'beach_portal_leap_slowmo' &&
          hardcoreBeachStage
        ) {
          _flareSunPos.set(-52, 8.6, -162);
          const beachElapsed = Math.max(0, hardcoreCutsceneState.clock - 8.4);
          const rampIn = THREE.MathUtils.smoothstep(beachElapsed, 0.24, 0.72);
          targetOp = rampIn * (1 - hardcoreFadeBlack01) * 0.62 * flashDamp;
        } else if (!isInferno && realisticSun.group.visible) {
          _flareSunPos.copy(realisticSun.group.position);
          const sunOp = THREE.MathUtils.clamp(worldCurveUniforms.uSunActiveOpacity.value, 0, 1);
          const mapStrength = isPraia ? 0.64 : 0.48;
          const phaseDim = curPhase === 'title' ? 0.65 : curPhase === 'paused' ? 0.55 : 1.0;
          targetOp = sunOp * mapStrength * phaseDim * flashDamp;
        }
      }

      if (targetOp > 0.012) {
        _flareProj.copy(_flareSunPos).project(camera);
        if (_flareProj.z < -1 || _flareProj.z > 1) {
          targetOp = 0;
        } else {
          const sxPct = (_flareProj.x * 0.5 + 0.5) * 100;
          const syPct = (-_flareProj.y * 0.5 + 0.5) * 100;
          const edgeX =
            THREE.MathUtils.smoothstep(sxPct, -22, 12) *
            (1 - THREE.MathUtils.smoothstep(sxPct, 88, 122));
          const edgeY =
            THREE.MathUtils.smoothstep(syPct, -30, 12) *
            (1 - THREE.MathUtils.smoothstep(syPct, 88, 118));
          targetOp *= edgeX * edgeY;

          if (targetOp > 0.012) {
            const rawX = sxPct * 0.01 * flareViewportW;
            const rawY = syPct * 0.01 * flareViewportH;
            if (!flareHasAnchored) {
              flareSunXCur = rawX;
              flareSunYCur = rawY;
              flareHasAnchored = true;
            } else {
              const posLerp = 1 - Math.exp(-16 * Math.max(0.008, dtVal));
              flareSunXCur += (rawX - flareSunXCur) * posLerp;
              flareSunYCur += (rawY - flareSunYCur) * posLerp;
            }
          }
        }
      }

      const opLerp = 1 - Math.exp(-9 * Math.max(0.008, dtVal));
      flareOpacityCur += (targetOp - flareOpacityCur) * opLerp;

      if (flareOpacityCur < 0.006 && targetOp <= 0.012) {
        flareOpacityCur = 0;
        flareHasAnchored = false;
        if (flareDomVisible) {
          layer.style.display = 'none';
          layer.style.opacity = '0';
          flareDomVisible = false;
        }
        return;
      }

      if (!flareDomVisible) {
        layer.style.display = 'block';
        flareDomVisible = true;
      }
      layer.style.opacity = (isFirefoxEngine ? flareOpacityCur * 0.78 : flareOpacityCur).toFixed(3);

      const cx = flareViewportW * 0.5;
      const cy = flareViewportH * 0.5;
      const dx = cx - flareSunXCur;
      const dy = cy - flareSunYCur;
      const ghosts = lensFlareGhostsRef.current;

      const halo = ghosts[0];
      if (halo) {
        const pulse = (0.96 + 0.06 * Math.sin(elapsedVal * 1.15)).toFixed(3);
        halo.style.transform = `translate3d(${flareSunXCur.toFixed(1)}px, ${flareSunYCur.toFixed(1)}px, 0) scale(${pulse})`;
      }
      const burst = ghosts[1];
      if (burst) {
        const deg = (dx * 0.035 + dy * 0.025 + Math.sin(elapsedVal * 0.45) * 4).toFixed(1);
        burst.style.transform = `translate3d(${flareSunXCur.toFixed(1)}px, ${flareSunYCur.toFixed(1)}px, 0) rotate(${deg}deg)`;
      }
      const ghostFactors = [0.34, 0.72, 1.08, 1.54];
      for (let gi = 0; gi < ghostFactors.length; gi++) {
        const gEl = ghosts[gi + 2];
        if (!gEl) continue;
        const f = ghostFactors[gi];
        const gx = flareSunXCur + dx * f;
        const gy = flareSunYCur + dy * f;
        gEl.style.transform = `translate3d(${gx.toFixed(1)}px, ${gy.toFixed(1)}px, 0)`;
      }
    };

    canvasEl.style.touchAction = 'none';
    canvasEl.addEventListener('pointerdown', onPointerDown, { passive: true });
    canvasEl.addEventListener('pointermove', onPointerMove, { passive: true });
    canvasEl.addEventListener('lostpointercapture', onPointerCancel, { passive: true });
    window.addEventListener('pointerup', onPointerUp, { passive: true });
    window.addEventListener('pointercancel', onPointerCancel, { passive: true });
    window.addEventListener('blur', onWindowBlurForTouch);

    const onContextLost = (e: Event) => {
      e.preventDefault();
      isContextLost = true;
    };
    const onContextRestored = () => {
      isContextLost = false;
      shadersWarmedUp = false;
      shadersWarmupPending = false;
      hasWarmedGpuBuffers = false;
      warmupTexQueue = null;
      warmupTexCursor = 0;
      applyGraphicsConfig();
    };
    canvasEl.addEventListener('webglcontextlost', onContextLost);
    canvasEl.addEventListener('webglcontextrestored', onContextRestored);

    let lastResizeW = initW;
    let lastResizeH = initH;
    const onResize = () => {
      if (!container) return;
      const w = Math.max(2, container.clientWidth || window.innerWidth);
      const h = Math.max(2, container.clientHeight || window.innerHeight);
      if (w === lastResizeW && h === lastResizeH) return;
      lastResizeW = w;
      lastResizeH = h;
      flareViewportW = w;
      flareViewportH = h;
      camera.aspect = w / h;
      if (phaseRef.current === 'title') {
        camera.fov = getAspectBaseFov();
      }
      camera.updateProjectionMatrix();
      renderer.setSize(w, h, false);
      renderer.domElement.style.width = '100%';
      renderer.domElement.style.height = '100%';
      renderer.render(scene, camera);
      updateSolarLensFlare(0.016, 0);
    };
    window.addEventListener('resize', onResize);
    window.visualViewport?.addEventListener('resize', onResize);
    let containerResizeObserver: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      containerResizeObserver = new ResizeObserver(() => {
        onResize();
      });
      containerResizeObserver.observe(container);
    }

    // 16. Main Simulation & Render Loop with Software-WebGL `afterDraw` Pacing + FPS Limiter
    let frameId = 0;
    let lastTime = performance.now();
    let lastRenderTime = performance.now();
    let titleStaticLodApplied = false;
    const _projScreenMatrix = new THREE.Matrix4();
    const _camFrustum = new THREE.Frustum();
    const _camForwardVec = new THREE.Vector3(0, 0, -1);
    const _cullSphere = new THREE.Sphere();
    const _cullBox = new THREE.Box3();
    const _lastMenuCullPos = new THREE.Vector3(9999, 9999, 9999);
    const _lastMenuCullLook = new THREE.Vector3(9999, 9999, 9999);
    let lastMenuCullFov = -1;
    let backdropCullingActive = false;
    let introFacingBackward = false;
    let titleFrustumReady = false;
    const startTime = performance.now();
    const _camTargetPos = new THREE.Vector3();
    const _camLookAt = new THREE.Vector3();
    let currentCamLook = new THREE.Vector3(0, 2.15, -32);

    function afterDraw(cb: () => void) {
      if (isDisposed) return;
      const gl = renderer.getContext() as WebGL2RenderingContext;
      if (!gl || typeof gl.fenceSync !== 'function') {
        frameId = window.setTimeout(cb, 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (isDisposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    let suspendTimeoutId = 0;
    const scheduleResumedTick = () => {
      if (isDisposed) return;
      if (suspendTimeoutId) {
        window.clearTimeout(suspendTimeoutId);
        suspendTimeoutId = 0;
        lastTime = performance.now();
        frameId = requestAnimationFrame(tick);
      }
    };
    resumeTickRef.current = scheduleResumedTick;

    let lazyCompiledDirty = false;
    const totalInitialLazyItems = Math.max(
      1,
      Math.max(0, totalLeftHouses - syncLeftCount) +
        Math.max(0, totalRightHouses - syncRightCount) +
        (isPraia ? Math.max(0, NUM_CONDO_SLOTS - syncCondoCount) : 0) +
        (!isPraia && !isInferno && !isBrasil ? Math.max(0, NUM_FAVELA_PAIRS - syncFavelaCount) : 0),
    );
    const getLazyBuildCompletedRatio = (): number => {
      const remaining =
        Math.max(0, totalLeftHouses - lazyLeftHouseIdx) +
        Math.max(0, totalRightHouses - lazyRightHouseIdx) +
        (isPraia ? Math.max(0, NUM_CONDO_SLOTS - lazyCondoIdx) : 0) +
        (!isPraia && !isInferno && !isBrasil ? Math.max(0, NUM_FAVELA_PAIRS - lazyFavelaIdx) : 0);
      return Math.max(0, Math.min(1, 1 - remaining / totalInitialLazyItems));
    };
    const hasPendingLazyScene = (): boolean =>
      lazyLeftHouseIdx < totalLeftHouses ||
      lazyRightHouseIdx < totalRightHouses ||
      (isPraia && lazyCondoIdx < NUM_CONDO_SLOTS) ||
      (!isPraia && !isInferno && !isBrasil && lazyFavelaIdx < NUM_FAVELA_PAIRS);

    const stepOneLazySceneItem = (): boolean => {
      if (lazyLeftHouseIdx < totalLeftHouses) {
        const g = brasilWorld
          ? brasilWorld.buildSlot(lazyLeftHouseIdx, 'left')
          : isInferno
          ? buildInfernoBurningRuinedHouseSlot(lazyLeftHouseIdx * 2, 'left', maxAniso)
          : buildBrazilianHouse(HOUSE_VARIATIONS[lazyLeftHouseIdx], 'left', maxAniso);
        leftHousePool.push(prewarmFadeableGroup(g));
        leftFreeQueue.push([g]);
        lazyLeftHouseIdx++;
        lazyCompiledDirty = true;
        return true;
      }
      if (lazyRightHouseIdx < totalRightHouses) {
        const g = brasilWorld
          ? brasilWorld.buildSlot(lazyRightHouseIdx, 'right')
          : isInferno
          ? buildInfernoBurningRuinedHouseSlot(lazyRightHouseIdx * 2 + 1, 'right', maxAniso)
          : buildBrazilianHouse(HOUSE_VARIATIONS[lazyRightHouseIdx], 'right', maxAniso);
        rightHousePool.push(prewarmFadeableGroup(g));
        rightFreeQueue.push([g]);
        lazyRightHouseIdx++;
        lazyCompiledDirty = true;
        return true;
      }
      if (isPraia && lazyCondoIdx < NUM_CONDO_SLOTS) {
        const tailZ = condoSlots[condoSlots.length - 1]?.z ?? 4.0;
        const z = tailZ - CONDO_STEP_Z;
        const condoMesh = prewarmFadeableGroup(
          buildCoastalCondominiumBuilding(lazyCondoIdx, maxAniso),
        );
        const hScale = 0.94 - (lazyCondoIdx % 3) * 0.06;
        condoMesh.scale.set(0.94, hScale, 0.94);
        condoMesh.position.set(-25.5, 2.2, z);
        scene.add(condoMesh);
        condoSlots.push({ z, mesh: condoMesh });
        lazyCondoIdx++;
        lazyCompiledDirty = true;
        return true;
      }
      if (!isPraia && !isInferno && !isBrasil && lazyFavelaIdx < NUM_FAVELA_PAIRS) {
        const tailZ = favelaPairs[favelaPairs.length - 1]?.z ?? 12.0;
        const z = tailZ - FAVELA_STEP_Z;
        const leftFavela = buildHillsideFavelaCluster(lazyFavelaIdx * 2, 'left', maxAniso);
        const rightFavela = buildHillsideFavelaCluster(lazyFavelaIdx * 2 + 1, 'right', maxAniso);
        leftFavela.position.set(-15.2, 1.8, z);
        rightFavela.position.set(15.2, 1.8, z);
        applyFavelaDistanceOpacity(leftFavela, 1.0, 1.0);
        applyFavelaDistanceOpacity(rightFavela, 1.0, 1.0);
        freezeStaticSubtreeMatrices(leftFavela, true);
        freezeStaticSubtreeMatrices(rightFavela, true);
        scene.add(leftFavela, rightFavela);
        favelaPairs.push({ z, leftFavela, rightFavela });
        lazyFavelaIdx++;
        lazyCompiledDirty = true;
        return true;
      }
      return false;
    };

    const flushPendingLazyScene = () => {
      let builtAny = false;
      while (stepOneLazySceneItem()) {
        builtAny = true;
      }
      if ((builtAny || lazyCompiledDirty) && !isSoftwareGl) {
        shadersWarmedUp = false;
        hasWarmedGpuBuffers = false;
        warmupTexQueue = null;
        warmupTexCursor = 0;
        lazyCompiledDirty = false;
      }
    };

    function tick() {
      if (isDisposed) return;
      if (brasilCfg) {
        const brPhase = phaseRef.current;
        if (brPhase === 'playing') brasilAmbience.start(brasilCfg.ambience);
        else if (brPhase !== 'paused') brasilAmbience.stop();
      }
      if (isContextLost) {
        frameId = requestAnimationFrame(tick);
        return;
      }
      const now = performance.now();

      // Economia extrema de GPU/CPU quando um modal opaco cobre o Menu (Garagem, Mapas, Config, Ranking)
      if (suspendRenderRef.current && phaseRef.current === 'title') {
        suspendTimeoutId = window.setTimeout(() => {
          suspendTimeoutId = 0;
          if (!isDisposed) {
            frameId = requestAnimationFrame(tick);
          }
        }, 160);
        return;
      }

      // Carrega todo o cenário imediatamente antes de liberar a tela inicial; depois disso, só preenche no Menu/Pausa (NUNCA em cutscenes ou corrida ativa)
      const allowLazyBuildThisFrame =
        !hasNotifiedSceneReady || (!isIntroCutscene && phaseRef.current !== 'playing');
      if (allowLazyBuildThisFrame && hasPendingLazyScene()) {
        const lazyStartMs = performance.now();
        const maxItemsPerFrame = !hasNotifiedSceneReady ? 24 : 3;
        const maxBudgetMs = !hasNotifiedSceneReady ? 14 : 4.2;
        let itemsBuilt = 0;
        while (itemsBuilt < maxItemsPerFrame && performance.now() - lazyStartMs < maxBudgetMs) {
          if (!stepOneLazySceneItem()) break;
          itemsBuilt++;
        }
      } else if (
        phaseRef.current === 'playing' &&
        !isIntroCutscene &&
        hasPendingLazyScene()
      ) {
        flushPendingLazyScene();
      }

      // Controle de limite de FPS configurável pelo jogador + Economia de GPU no Menu (30 FPS no fundo do Menu)
      const capFps = fpsLimitRef.current;
      if (capFps > 0 && !isSoftwareGl) {
        const minFrameMs = 1000 / capFps;
        if (now - lastRenderTime < minFrameMs - 2.6) {
          frameId = requestAnimationFrame(tick);
          return;
        }
      }
      lastRenderTime = now;
      const perfFrameIntervalMs = Math.max(0.5, now - perfPrevRenderNowMs);
      perfPrevRenderNowMs = now;
      perfHudEmitMsThisFrame = 0;
      perfLodCullMsThisFrame = 0;

      const rawDt = Math.max(0, (now - lastTime) / 1000);
      lastTime = now;
      const dt = Math.min(rawDt, 0.05);
      const elapsed = Math.max(0, (now - startTime) / 1000);
      const activePhase = phaseRef.current;

      if (isInferno) {
        updateInfernalVehicleEffects(elapsed);
      }

      if (
        !isSoftwareGl &&
        (activePhase === 'playing' || activePhase === 'title') &&
        !isIntroCutscene
      ) {
        if (adaptiveGraceFrames > 0) {
          adaptiveGraceFrames--;
          consecutiveSlowAdaptiveFrames = 0;
          ewmaFrameMs = 16.6;
        } else {
          const frameMs = Math.max(4, rawDt * 1000);
          const clampedFrameMs = Math.min(28, frameMs);
          ewmaFrameMs = ewmaFrameMs * 0.96 + clampedFrameMs * 0.04;
          if (frameMs > 22.0) {
            consecutiveSlowAdaptiveFrames++;
          } else if (frameMs < 19.0) {
            consecutiveSlowAdaptiveFrames = Math.max(0, consecutiveSlowAdaptiveFrames - 2);
          }
          const allowDprResize = deviceProfile.isMobile || baseTargetPixelRatio > 1.05;
          const minAdaptive = deviceProfile.isMobile
            ? activeAdaptiveConfig.minAdaptiveDpr
            : Math.max(
                activeAdaptiveConfig.minAdaptiveDpr,
                1.0 / Math.max(1.0, baseTargetPixelRatio)
              );
          const slowFramesNeeded = deviceProfile.isMobile ? 12 : 32;
          const sustainedSlow = consecutiveSlowAdaptiveFrames >= slowFramesNeeded;
          const adjustCooldownMs = deviceProfile.isMobile ? 2200 : 6000;
          if (allowDprResize) {
            const desiredMult =
              sustainedSlow && (deviceProfile.tier === 'low' || ewmaFrameMs > 24.5)
                ? minAdaptive
                : sustainedSlow && ewmaFrameMs > 21.5
                ? Math.max(minAdaptive, 0.82)
                : ewmaFrameMs < 18.0 && consecutiveSlowAdaptiveFrames === 0
                ? 1.0
                : adaptiveDprMult;
            if (
              Math.abs(desiredMult - adaptiveDprMult) >= 0.10 &&
              now - lastAdaptiveAdjustMs >= adjustCooldownMs
            ) {
              lastAdaptiveAdjustMs = now;
              adaptiveDprMult = desiredMult;
              const adaptiveFloor = !deviceProfile.isMobile
                ? 1.0
                : graphicsPresetRef.current === 'low' || deviceProfile.tier === 'low'
                ? 0.78
                : (window.devicePixelRatio || 1) >= 1.5
                ? 0.96
                : 0.82;
              renderer.setPixelRatio(
                Math.max(adaptiveFloor, baseTargetPixelRatio * adaptiveDprMult)
              );
            }
          }
          // Em sobrecarga severa contínua, desliga sombras projetadas 1 vez na corrida (sem alternar e recompilar shader!)
          if (
            activeAdaptiveConfig.enableProjectedShadows &&
            sustainedSlow &&
            ewmaFrameMs > 30 &&
            now - lastAdaptiveAdjustMs >= 3000 &&
            sunLight.castShadow
          ) {
            sunLight.castShadow = false;
          }
        }
      }

      // Ciclo Fluido Dia -> Pôr do Sol -> Noite c/ Estrelas, Lua, Postes Acesos, Nuvens Coloridas, Fog & Aurora Boreal!
      const isActivelyRunning =
        activePhase === 'playing' &&
        hitstopTimer <= 0 &&
        !isCrashing &&
        specialEndSequence === 'none';
      const isMotoMode = playModeRef.current === 'moto';

      // Item 4: Gerenciamento da Câmera Lenta Cinematográfica do Carro após a Câmera Virar na Cutscene de Entrada
      if (activePhase === 'playing') {
        if (tutorialBannerTimer > 0) {
          tutorialBannerTimer = Math.max(0, tutorialBannerTimer - dt);
          if (tutorialBannerTimer <= 0) {
            emitHud(true);
          }
        }
        if (
          !isIntroCutscene &&
          !isTutorialDisabled() &&
          tutorialPhase === 'approaching' &&
          tutorialCarRef &&
          tutorialCarRef.inUse
        ) {
          if (
            tutorialCarRef.z >= -20.5 &&
            tutorialCarRef.z <= -4.5 &&
            Math.abs(playerState.x - tutorialCarRef.x) < 1.65
          ) {
            tutorialPhase = 'slowmo';
            markEasyTutorialSeen();
            tutorialSlowMoClock = 0;
            if (!isInferno && difficultyRef.current !== 'extreme') {
              sound.playVehicleHonk(false, 0.38);
            }
            sound.playSlowMoTransition(true);
            emitHud(true);
          } else if (tutorialCarRef.z > -4.5) {
            tutorialPhase = 'complete';
            markEasyTutorialSeen();
            tutorialCarRef = null;
          }
        }
        if (tutorialPhase === 'slowmo') {
          tutorialSlowMoClock += dt;
          tutorialTimeScale = THREE.MathUtils.lerp(tutorialTimeScale, 0.14, 1 - Math.exp(-14 * dt));
          // Se o jogador demorar mais de 3.1s na câmera lenta, desvia automaticamente para nunca morrer no tutorial
          if (tutorialSlowMoClock >= 3.1) {
            if (playerState.lane <= 0) {
              doShiftRight();
            } else {
              doShiftLeft();
            }
          }
        } else {
          tutorialTimeScale = THREE.MathUtils.lerp(tutorialTimeScale, 1.0, 1 - Math.exp(-12 * dt));
        }
      } else {
        tutorialTimeScale = 1.0;
      }

      // Item 1 & 7: Escala de tempo cinematográfica para o Arremesso de Pizza e Cutscene de Entrada
      let pizzaTimeScale = 1.0;
      if (pizzaSlowMoTimer > 0 && activePhase === 'playing' && !isCrashing) {
        pizzaSlowMoTimer = Math.max(0, pizzaSlowMoTimer - dt);
        const u = 1.0 - pizzaSlowMoTimer / 0.68;
        if (u < 0.16) {
          pizzaTimeScale = THREE.MathUtils.lerp(1.0, 0.30, u / 0.16);
        } else if (u < 0.66) {
          pizzaTimeScale = 0.30;
        } else {
          pizzaTimeScale = THREE.MathUtils.lerp(0.30, 1.0, (u - 0.66) / 0.34);
        }
      }
      let introTimeScale = 1.0;
      if (isIntroCutscene && activePhase === 'playing') {
        const ip = introCutsceneClock / INTRO_CUTSCENE_DURATION;
        if (ip > 0.24 && ip < 0.66) {
          const mid = Math.sin(((ip - 0.24) / 0.42) * Math.PI);
          introTimeScale = THREE.MathUtils.lerp(1.0, 0.46, mid);
        }
      }
      const simDt = dt * tutorialTimeScale * pizzaTimeScale * introTimeScale;

      if (isActivelyRunning) {
        dayNightCycleProgress = (dayNightCycleProgress + simDt / 64.0) % 1.0;
      } else if (activePhase === 'title') {
        dayNightCycleProgress = (dayNightCycleProgress + dt / 115.0) % 1.0;
      }

      if (isInferno) {
        let endProgress = 0;
        if (playModeRef.current !== 'moto') {
          endProgress = aiEscapeGoalMeters > 0 ? aiEscapeDistanceMeters / aiEscapeGoalMeters : 0;
        } else {
          const goalP = getPizzaMissionGoal(difficultyRef.current);
          endProgress =
            goalP > 0 && goalP < 999999
              ? (goalP - Math.max(0, pizzasLeft)) / goalP
              : Math.min(1, playerState.distance / 1850);
        }
        const inEndSeq =
          specialEndSequence === 'pizza_escape' || specialEndSequence === 'caramelo_flop';
        const targetBlackout =
          activePhase === 'title' ? 0 : computeHardcoreEndBlackoutMix(endProgress, inEndSeq);
        infernoEndProgressMix =
          activePhase === 'title' ? 0 : THREE.MathUtils.clamp(endProgress, 0, 1);
        infernoEndBlackoutMix = THREE.MathUtils.lerp(
          infernoEndBlackoutMix,
          targetBlackout,
          1 - Math.exp(-3.4 * dt),
        );
      } else {
        infernoEndBlackoutMix = 0;
        infernoEndProgressMix = 0;
      }

      if (specialEndSequence !== 'hardcore_moto_victory') {
        applyDayNightAtmosphere(elapsed, simDt, playerState.speed, isActivelyRunning);
      }
      if (horizonSkyline.group.visible && !introFacingBackward) {
        horizonSkyline.update(elapsed, playerState.x);
      }

      // Keep World Horizon Curvature Uniforms 100% static so distant mountains & skyline buildings never bob, pulse, or sway!
      let effectiveGroundSpeed = playerState.speed;
      worldCurveUniforms.uHorizonFogPulse.value = 0.0;
      worldCurveUniforms.uPalmWindTime.value = elapsed;
      const inspectedId = inspectedHouseRef.current;
      if (inspectedId !== null) {
        worldCurveUniforms.uWorldCurveY.value = 0.0008;
        worldCurveUniforms.uWorldCurveX.value = 0.0;
        worldCurveUniforms.uLadeiraSlope.value = 0.0;
        worldCurveUniforms.uRoadWindPhase.value = 0.0;
      } else {
        worldCurveUniforms.uWorldCurveY.value = DEFAULT_WORLD_CURVE_Y;
        worldCurveUniforms.uWorldCurveX.value = 0.0;
        worldCurveUniforms.uLadeiraSlope.value = isPraia ? 1.0 : 0.0;
        worldCurveUniforms.uRoadWindPhase.value = isPraia
          ? 0.38 + playerState.distance * 0.015 + Math.sin(elapsed * 0.34) * 0.24
          : 0.0;
      }

      // Handle 30-House Catalog Inspector Showcase if active
      if (inspectedId !== lastInspectedId) {
        if (inspectedShowcaseMesh) {
          scene.remove(inspectedShowcaseMesh);
          disposeFadeableEntries(inspectedShowcaseMesh, new Set());
          inspectedShowcaseMesh = null;
        }
        lastInspectedId = inspectedId;
        const isInspecting = inspectedId !== null;
        if (isInspecting) {
          const spec = HOUSE_VARIATIONS.find((h) => h.id === inspectedId) || HOUSE_VARIATIONS[0];
          inspectedShowcaseMesh = buildBrazilianHouse(spec, 'left', maxAniso);
          inspectedShowcaseMesh.rotation.y = 0;
          inspectedShowcaseMesh.position.set(0, 0.22, -13.0);
          scene.add(inspectedShowcaseMesh);
        }
      }

      if (inspectedShowcaseMesh && inspectedId !== null) {
        atmosGroup.visible = false;
        exhaustInstanced.visible = false;
        waterSplashInstanced.visible = false;
        mudSplashInstanced.visible = false;
        cameraLizardRig.visible = false;
        macawGroup.visible = false;
        carameloWarnRig.root.visible = false;
        dangerGroundStrip.root.visible = false;
        brawlFinaleRig.root.visible = false;
        if (playerMotoInstance) playerMotoInstance.root.visible = false;
        if (leadCaramelo) leadCaramelo.root.visible = false;
        inspectedShowcaseMesh.rotation.y = Math.sin(elapsed * 0.75) * 0.36;
        _camTargetPos.set(0, 3.4, -1.8);
        _camLookAt.set(0, 2.6, -13.0);
        const camDamp = 1 - Math.exp(-10 * dt);
        camera.position.lerp(_camTargetPos, camDamp);
        currentCamLook.lerp(_camLookAt, camDamp);
        camera.lookAt(currentCamLook);
        camera.rotation.z = 0;
        if (Math.abs(camera.fov - 68) > 0.05) {
          camera.fov = THREE.MathUtils.lerp(camera.fov, 68, camDamp);
          camera.updateProjectionMatrix();
        }
      } else if (activePhase === 'title') {
        titleZoomClock += dt;
        atmosGroup.visible = false;
        exhaustInstanced.visible = false;
        waterSplashInstanced.visible = false;
        carameloWarnRig.root.visible = false;
        dangerGroundStrip.root.visible = false;
        brawlFinaleRig.root.visible = false;
        flyingPizzaBoxMesh.visible = false;
        for (let i = 0; i < pizzaZonePool.length; i++) {
          pizzaZonePool[i].rig.root.visible = false;
        }
        if (playerMotoInstance) playerMotoInstance.root.visible = false;
        if (leadCaramelo) leadCaramelo.root.visible = false;
        for (let i = 0; i < cashStackPool.length; i++) {
          if (cashStackPool[i].inUse) cashStackPool[i].visible = false;
        }
        for (let i = 0; i < heartPickupPool.length; i++) {
          if (heartPickupPool[i].inUse) heartPickupPool[i].root.visible = false;
        }
        for (let i = 0; i < magnetPickupPool.length; i++) {
          if (magnetPickupPool[i].inUse) magnetPickupPool[i].root.visible = false;
        }
        magnetAuraGroup.visible = false;
        magnetTrailInstanced.visible = false;
        for (let i = 0; i < whiteBonePool.length; i++) {
          if (whiteBonePool[i].inUse) whiteBonePool[i].visible = false;
        }
        for (let i = 0; i < redMeatPool.length; i++) {
          if (redMeatPool[i].inUse) redMeatPool[i].root.visible = false;
        }
        for (let i = 0; i < manholePool.length; i++) {
          if (manholePool[i].inUse) manholePool[i].rig.root.visible = false;
        }

        // Mantém carros parados estaticamente lá embaixo na avenida enquanto a câmera aponta estaticamente para o Cristo Redentor!
        sound.stopProceduralBikeEngine();
        if (!isBrasil && (!menuParkedCarsSeeded || trafficPool.some((v) => v.inUse && v.speedMs > 0))) {
          seedStaticMenuParkedCars();
        }
        for (let i = 0; i < trafficPool.length; i++) {
          const veh = trafficPool[i];
          if (!veh.inUse) continue;
          const surf = sampleRoadSurfaceTransform(veh.z);
          veh.root.position.set(veh.x + surf.xOffset, surf.yOffset, veh.z);
          veh.root.rotation.set(
            veh.lane < 0 ? -surf.pitchX : surf.pitchX,
            veh.lane < 0 ? Math.PI + surf.yawY : surf.yawY,
            0
          );
          const vehVisibleInMenu =
            veh.z >= -138.0 &&
            (!titleFrustumReady ||
              isWorldSphereVisibleInCamera({
                frustum: _camFrustum,
                sphere: _cullSphere,
                worldX: veh.x + surf.xOffset,
                worldY: surf.yOffset + 1.2,
                worldZ: veh.z,
                radius: veh.halfLength + 1.8,
                camPosZ: camera.position.z,
                behindMargin: 2.0,
                maxDistanceAhead: 138.0,
                camForwardZ: _camForwardVec.z,
              }));
          veh.root.visible = vehVisibleInMenu;
          if (vehVisibleInMenu) {
            const distAhead = Math.max(0, -veh.z);
            veh.setVehicleLod(distAhead <= 54 ? 0 : distAhead <= 98 ? 1 : 2);
            veh.contactShadow.visible = showContactShadows;
            veh.setHeadlightIntensity(0.22 + currentNightMix * 0.45);
          }
        }

        if (prewarmBotState.active) {
          prewarmBotState = stepPrewarmBot(
            prewarmBotState,
            Math.min(0.05, Math.max(0.008, rawDt)),
            shadersWarmedUp,
            isSoftwareGl,
          );
          prewarmBotGroup.visible = !prewarmBotState.done;
          prewarmBotGroup.position.set(
            prewarmBotState.botX,
            prewarmBotState.botY,
            prewarmBotState.botZ,
          );
          prewarmBotGroup.rotation.y = prewarmBotState.botYaw;
          prewarmRingMesh.rotation.y += rawDt * 6.5;
          prewarmRingMesh.rotation.x = Math.sin(elapsed * 4.2) * 0.35;
          prewarmBeamMesh.rotation.y -= rawDt * 4.0;

          _camTargetPos.set(prewarmBotState.camX, prewarmBotState.camY, prewarmBotState.camZ);
          _camLookAt.set(prewarmBotState.lookX, prewarmBotState.lookY, prewarmBotState.lookZ);
          camera.position.copy(_camTargetPos);
          currentCamLook.copy(_camLookAt);
          camera.up.set(0, 1, 0);
          camera.lookAt(currentCamLook);
          camera.rotation.z = 0;
          const scanFov = getAspectBaseFov();
          if (Math.abs(camera.fov - scanFov) > 0.05) {
            camera.fov = scanFov;
            camera.updateProjectionMatrix();
          }

          onPrewarmProgressRef.current?.(Math.round(prewarmBotState.progress), false);
          if (prewarmBotState.done) {
            prewarmBotGroup.visible = false;
            prewarmBotState = { ...prewarmBotState, active: false };
            ewmaFrameMs = 16.6;
            adaptiveGraceFrames = deviceProfile.isMobile ? 16 : 60;
            consecutiveSlowAdaptiveFrames = 0;
            lastAdaptiveAdjustMs = 0;
            onPrewarmProgressRef.current?.(100, true);
          }
        } else {
          prewarmBotGroup.visible = false;
          // Câmera estática apontada para o Cristo Redentor no topo e exibindo os carros parados na rua logo abaixo
          const cristoAimX = isInferno ? 0 : cristoMenuTarget.x;
          const cristoAimY = isInferno ? 4.8 : cristoMenuTarget.y;

          _camTargetPos.set(
            isInferno ? 0 : cristoAimX * 0.14,
            isInferno ? 4.2 : isPraia ? 4.4 : 4.6,
            isInferno ? -3.5 : -4.8,
          );
          _camLookAt.set(
            isInferno ? 0 : cristoAimX * 0.78,
            isInferno ? 4.6 : Math.min(28.5, cristoAimY * 0.46),
            isInferno ? -68 : -142,
          );
          camera.position.copy(_camTargetPos);
          currentCamLook.copy(_camLookAt);
          camera.up.set(0, 1, 0);
          camera.lookAt(currentCamLook);
          camera.rotation.z = 0;
          const targetTitleFov = isInferno
            ? Math.max(46, getAspectBaseFov() - 4)
            : Math.min(54, Math.max(44, getAspectBaseFov() - 6));
          if (Math.abs(camera.fov - targetTitleFov) > 0.03) {
            camera.fov = targetTitleFov;
            camera.updateProjectionMatrix();
          }
        }
        camera.updateMatrixWorld();
        camera.getWorldDirection(_camForwardVec);
        _projScreenMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
        _camFrustum.setFromProjectionMatrix(_projScreenMatrix);
        titleFrustumReady = true;
      } else if (activePhase === 'playing') {
        menuParkedCarsSeeded = false;
        prewarmBotGroup.visible = false;
        titleZoomClock = 0;
        if (isCrashing) {
          sound.stopProceduralBikeEngine();
          sound.stopSuperLaserChargeSfx();
          // Sequência Cinematográfica de Explosão Cartoon 3D (1.18s) -> Transição SE LASCOU! (Intacta para batidas de carro!)
          atmosGroup.visible = false;
          exhaustInstanced.visible = false;
          waterSplashInstanced.visible = false;
          carameloWarnRig.root.visible = false;
          dangerGroundStrip.root.visible = false;
          brawlFinaleRig.root.visible = false;
          flyingPizzaBoxMesh.visible = false;
          clearHeadBanknotes();
          if (playerMotoInstance) {
            playerMotoInstance.setRiderDamageFlash(0);
            playerMotoInstance.setRiderThermalVision(0);
          }
          if (leadCaramelo) leadCaramelo.root.visible = false;
          crashTimer -= dt;
          const crashProgress = 1 - Math.max(0, crashTimer) / CRASH_SEQUENCE_DURATION;
          updateCartoonExplosion(dt, crashProgress);

          // Desacelera suavemente os outros veículos distantes durante a explosão
          for (let i = 0; i < trafficPool.length; i++) {
            const veh = trafficPool[i];
            if (!veh.inUse) continue;
            if (Math.abs(veh.z) > 4.5) {
              const slowSpeed = veh.speedMs * Math.max(0, 1 - crashProgress * 1.1) * 0.35;
              veh.z += slowSpeed * dt;
              const surf = sampleRoadSurfaceTransform(veh.z);
              veh.root.position.set(veh.x + surf.xOffset, surf.yOffset, veh.z);
              veh.root.rotation.set(surf.pitchX, surf.yawY, 0);
              veh.spinWheels(dt, slowSpeed);
            }
          }

          cameraTrauma = Math.max(0, cameraTrauma - 1.28 * dt);
          const shake = cameraTrauma * cameraTrauma;
          const shakeX = (Math.random() - 0.5) * shake * 0.92;
          const shakeY = (Math.random() - 0.5) * shake * 0.72;

          _camTargetPos.set(
            explosionOriginX * 0.65 + shakeX,
            2.45 + shakeY,
            4.95 + crashProgress * 0.55,
          );
          _camLookAt.set(explosionOriginX * 0.85, 1.05, 0.0);
          const camDamp = 1 - Math.exp(-9.0 * dt);
          camera.position.lerp(_camTargetPos, camDamp);
          currentCamLook.lerp(_camLookAt, camDamp);
          camera.lookAt(currentCamLook);
          camera.rotation.z = 0;

          if (crashTimer <= 0) {
            isCrashing = false;
            explosionGroup.visible = false;
            const finalSnap = buildHudSnapshot();
            onHudUpdateRef.current(finalSnap);
            onGameOverRef.current(finalSnap, localizeCrashOrEndReason(activeCrashReason, getLanguage()));
          }
        } else if (specialEndSequence !== 'none') {
          // =========================================================================
          // SEQUÊNCIAS ESPECIAIS DE FINALIZAÇÃO (ITENS 6, 7 & 9):
          // - 'wheelie_brawl': Caiu no Grau -> Caramelo pula em cima -> Nuvem de Pancadaria c/ POW! BAM! BIF!
          // - 'motoboy_backfall': Motoboy derrotado (0 vidas) cai de costas no chão c/ braços e pernas abertos
          // - 'caramelo_flop': Caramelo derrotado (0 vidas) rola cômico de barriga pra cima abanando as patinhas
          // - 'pizza_escape': Fim das Pizzas (8/8 entregues) -> Motoboy acelera e foge deixando o Caramelo pra trás!
          // =========================================================================
          const cutsceneClockStep =
            specialEndSequence === 'hardcore_moto_victory' ? Math.min(rawDt, 0.18) : dt;
          specialEndClock += cutsceneClockStep;
          sound.stopProceduralBikeEngine();
          atmosGroup.visible = false;
          carameloWarnRig.root.visible = false;
          dangerGroundStrip.root.visible = false;
          flyingPizzaBoxMesh.visible = false;
          clearHeadBanknotes();

          if (specialEndSequence === 'wheelie_brawl') {
            exhaustInstanced.visible = false;
            if (playerMotoInstance) playerMotoInstance.root.visible = false;
            if (leadCaramelo) leadCaramelo.root.visible = false;
            brawlFinaleRig.root.visible = inspectedId === null;
            brawlFinaleRig.root.position.set(playerState.x, 0, 0);

            const cloudGrowth = THREE.MathUtils.lerp(
              0.62,
              1.68,
              Math.min(1, specialEndClock / 1.35),
            );
            const cloudFade = 1.0 - THREE.MathUtils.smoothstep(specialEndClock, 1.95, 2.35);
            brawlFinaleRig.dustCloudGroup.scale.setScalar(cloudGrowth);

            for (let p = 0; p < brawlFinaleRig.dustPuffs.length; p++) {
              const puff = brawlFinaleRig.dustPuffs[p];
              const ang = puff.orbitAngle + specialEndClock * puff.speed;
              const wobbleR = puff.orbitRadius * (0.85 + 0.25 * Math.sin(specialEndClock * 15.0 + p));
              puff.group.position.set(
                Math.cos(ang) * wobbleR,
                puff.orbitHeight + Math.abs(Math.sin(specialEndClock * 16.0 + p * 1.3)) * 0.28,
                Math.sin(ang) * wobbleR * 0.82,
              );
              const sPulse = puff.baseScale * (0.92 + 0.22 * Math.sin(specialEndClock * 20.0 + p));
              puff.group.scale.setScalar(sPulse);
              puff.mat.opacity = cloudFade;
              puff.outMat.opacity = cloudFade;
            }
            for (let s = 0; s < brawlFinaleRig.comicSpikes.length; s++) {
              const sp = brawlFinaleRig.comicSpikes[s];
              const sAng = (s / brawlFinaleRig.comicSpikes.length) * Math.PI * 2 + specialEndClock * 6.5;
              const pop = Math.max(0, Math.sin(specialEndClock * 18.0 + s * 2.1)) * cloudFade;
              sp.position.set(
                Math.cos(sAng) * 1.15,
                0.75 + Math.sin(specialEndClock * 12.0 + s) * 0.38,
                Math.sin(sAng) * 0.95,
              );
              sp.rotation.set(specialEndClock * 9.0, sAng, specialEndClock * 7.0);
              sp.scale.setScalar(0.5 + pop * 1.35);
            }
            for (let k = 0; k < brawlFinaleRig.flyingParts.length; k++) {
              const part = brawlFinaleRig.flyingParts[k];
              const st = brawlPartState[k];
              if (!st.launched) {
                if (specialEndClock >= st.launchDelay) {
                  st.launched = true;
                  part.group.visible = true;
                  cameraTrauma = Math.max(cameraTrauma, 0.35);
                } else {
                  continue;
                }
              }
              st.vy -= 21.5 * dt;
              st.x += st.vx * dt;
              st.y += st.vy * dt;
              st.z += st.vz * dt;
              if (st.y < part.radius) {
                st.y = part.radius;
                st.vy = Math.abs(st.vy) * part.restitution;
                st.vx *= 0.85;
                st.vz *= 0.85;
              }
              part.group.position.set(st.x, st.y, st.z);
              part.group.rotation.x += st.rx * dt;
              part.group.rotation.y += st.ry * dt;
              part.group.rotation.z += st.rz * dt;
            }

            _camTargetPos.set(playerState.x * 0.55, 2.25, 3.15);
            _camLookAt.set(playerState.x * 0.85, 0.92, 0);
            camera.position.lerp(_camTargetPos, 1 - Math.exp(-8 * dt));
            currentCamLook.lerp(_camLookAt, 1 - Math.exp(-8 * dt));
            camera.lookAt(currentCamLook);

            if (specialEndClock >= 2.35) {
              brawlFinaleRig.root.visible = false;
              specialEndSequence = 'none';
              const finalSnap = buildHudSnapshot();
              onHudUpdateRef.current(finalSnap);
              onGameOverRef.current(finalSnap, localizeCrashOrEndReason(specialEndReason, getLanguage()));
            }
          } else if (specialEndSequence === 'motoboy_backfall') {
            // Item 7: Motoboy cai esparramado de costas no chão com braços e pernas abertos (Referência 2!)
            exhaustInstanced.visible = false;
            brawlFinaleRig.root.visible = false;
            const fallProgress = Math.min(1, specialEndClock / 0.42);
            if (playerMotoInstance) {
              playerMotoInstance.root.visible = true;
              playerMotoInstance.root.position.set(playerState.x, 0, 0);
              playerMotoInstance.setRiderDamageFlash(0);
              playerMotoInstance.setRiderKnockoutFall(fallProgress);
            }
            if (leadCaramelo) {
              leadCaramelo.root.visible = true;
              leadCaramelo.root.position.set(
                playerState.x + 1.15,
                Math.abs(Math.sin(specialEndClock * 11.0)) * 0.22,
                0.65,
              );
              leadCaramelo.update(dt, 4.0, 0, 0, false);
            }
            _camTargetPos.set(playerState.x * 0.65, 2.55, 2.85);
            _camLookAt.set(playerState.x * 0.85, 0.45, 0.45);
            camera.position.lerp(_camTargetPos, 1 - Math.exp(-8 * dt));
            currentCamLook.lerp(_camLookAt, 1 - Math.exp(-8 * dt));
            camera.lookAt(currentCamLook);

            if (specialEndClock >= 1.95) {
              playerMotoInstance?.setRiderKnockoutFall(0);
              specialEndSequence = 'none';
              const finalSnap = buildHudSnapshot();
              onHudUpdateRef.current(finalSnap);
              onGameOverRef.current(finalSnap, localizeCrashOrEndReason(specialEndReason, getLanguage()));
            }
          } else if (specialEndSequence === 'caramelo_flop') {
            // Item 7: Derrota cômica própria e exclusiva do Caramelo (nunca reutiliza a do Motoboy!)
            exhaustInstanced.visible = false;
            brawlFinaleRig.root.visible = false;
            if (playerMotoInstance) {
              playerMotoInstance.root.visible = true;
              aiMotoZ -= 14.0 * dt;
              playerMotoInstance.root.position.set(aiMotoX, 0, aiMotoZ);
            }
            if (leadCaramelo) {
              leadCaramelo.root.visible = true;
              leadCaramelo.root.position.set(playerState.x, 0, 0);
              leadCaramelo.setDefeatPose(Math.min(1, specialEndClock / 0.38));
              leadCaramelo.update(dt, 0, 0, 0, false);
            }
            _camTargetPos.set(playerState.x * 0.65, 1.95, 2.55);
            _camLookAt.set(playerState.x * 0.85, 0.42, 0.0);
            camera.position.lerp(_camTargetPos, 1 - Math.exp(-8 * dt));
            currentCamLook.lerp(_camLookAt, 1 - Math.exp(-8 * dt));
            camera.lookAt(currentCamLook);

            if (specialEndClock >= 1.9) {
              leadCaramelo?.setDefeatPose(0);
              leadCaramelo?.setSadSitPose(0);
              specialEndSequence = 'none';
              const finalSnap = buildHudSnapshot();
              onHudUpdateRef.current(finalSnap);
              onGameOverRef.current(finalSnap, localizeCrashOrEndReason(specialEndReason, getLanguage()));
            }
          } else if (specialEndSequence === 'pizza_escape') {
            // Cutscene de Fuga do Motoboy / Derrota do Caramelo:
            // SEM poeira e SEM o Caramelo caindo! O Motoboy dispara lá na frente e o Caramelo desacelera,
            // para no asfalto e senta no chão ficando triste (com câmera suave enquadrando ele sentado!).
            angerVeinRig.visible = false;
            brawlFinaleRig.root.visible = false;
            for (let k = 0; k < brawlFinaleRig.flyingParts.length; k++) {
              brawlFinaleRig.flyingParts[k].group.visible = false;
            }

            // Desaceleração suave do asfalto e do Caramelo até parar completamente no chão
            const stopBlend = THREE.MathUtils.smoothstep(specialEndClock, 0.08, 0.92);
            const roadSpeed = playerState.speed * Math.pow(1.0 - stopBlend, 1.65);
            const escapeRoadMove = roadSpeed * dt;
            roadTex.offset.y = (roadTex.offset.y + computeRoadTextureOffsetDelta(escapeRoadMove, 15.0)) % 1;
            roadBumpTex.offset.y = roadTex.offset.y;
            sidewalkTex.offset.y =
              (sidewalkTex.offset.y + computeRoadTextureOffsetDelta(escapeRoadMove, 150.0 / 18.0)) % 1;

            // Motoboy acelera forte lá na frente e foge sumindo pela avenida
            const accelSpeed = THREE.MathUtils.lerp(14.5, 34.0, Math.min(1, specialEndClock / 0.85));
            escapeBikeZ -= accelSpeed * dt;
            const escapeWheelie =
              Math.min(0.42, specialEndClock * 1.45) * Math.max(0, 1 - specialEndClock * 0.34);
            const desperateWeave = Math.sin(specialEndClock * 7.5) * 0.14 * (1 - Math.min(1, specialEndClock * 0.5));

            const escSurf = sampleRoadSurfaceTransform(escapeBikeZ);
            const bikeLaneX = THREE.MathUtils.lerp(escapeBikeStartX, 0, Math.min(1, specialEndClock * 0.75));
            const bikeWorldX = bikeLaneX + escSurf.xOffset + desperateWeave * 0.12;
            const bikeWorldY = escSurf.yOffset;

            if (playerMotoInstance) {
              playerMotoInstance.root.visible = escapeBikeZ > -95;
              playerMotoInstance.setPizzaAiming(false);
              playerMotoInstance.root.position.set(bikeWorldX, bikeWorldY, escapeBikeZ);
              playerMotoInstance.root.rotation.set(escSurf.pitchX, escSurf.yawY, 0);
              playerMotoInstance.update(dt, playerState.speed * 1.9, desperateWeave, escapeWheelie);
            }

            // Sem fumaça/poeira sobre o Caramelo: limpa o rastro rapidamente conforme a moto some à frente
            if (specialEndClock < 0.72) {
              exhaustInstanced.visible = true;
              updateBikeExhaustAndDirt(
                dt,
                bikeWorldX,
                bikeWorldY,
                playerState.speed * 1.8,
                desperateWeave,
                0,
                escapeWheelie,
                true,
                false
              );
            } else {
              exhaustInstanced.visible = false;
            }

            // Caramelo desacelera suavemente no asfalto, para e senta triste no chão olhando o Motoboy fugir
            const dogChaseZ = THREE.MathUtils.lerp(
              escapeDogStartZ,
              escapeDogStartZ - 0.55,
              THREE.MathUtils.smoothstep(specialEndClock, 0.0, 0.92)
            );
            const dogSurf = sampleRoadSurfaceTransform(dogChaseZ);
            const dogChaseX = playerState.x + dogSurf.xOffset;
            const sadSitBlend = THREE.MathUtils.smoothstep(specialEndClock, 0.72, 1.58);

            if (!escapeSadWhimperPlayed && specialEndClock >= 0.82) {
              escapeSadWhimperPlayed = true;
              sound.playCarameloSadWhimper();
            }

            if (leadCaramelo) {
              leadCaramelo.root.visible = inspectedId === null;
              leadCaramelo.setBitePrepFactor(0);
              leadCaramelo.setDefeatPose(0);
              leadCaramelo.setFireBreathState('idle', 0);
              leadCaramelo.setEyeLaserState('idle', 0);
              leadCaramelo.setSadSitPose(sadSitBlend);
              leadCaramelo.root.position.set(dogChaseX, dogSurf.yOffset, dogChaseZ);
              leadCaramelo.root.rotation.set(dogSurf.pitchX, dogSurf.yawY, 0);
              leadCaramelo.update(dt, roadSpeed, 0, 0, false);
            }

            // Câmera cinematográfica desliza suavemente pelo lado aberto da pista até um close 3/4 frontal do Caramelo sentado triste
            const camOrbitBlend = THREE.MathUtils.smoothstep(specialEndClock, 0.55, 2.25);
            const orbitSide = dogChaseX > 0.35 ? -1 : 1;
            const orbitArcSin = Math.sin(camOrbitBlend * Math.PI);
            const targetFov = THREE.MathUtils.lerp(56, 44, camOrbitBlend);
            if (Math.abs(camera.fov - targetFov) > 0.05) {
              camera.fov = targetFov;
              camera.updateProjectionMatrix();
            }

            const camStartX = dogChaseX + orbitSide * 0.78;
            const camEndX = dogChaseX + orbitSide * 1.28;
            const camStartZ = dogChaseZ + 3.25;
            const camEndZ = dogChaseZ - 1.55;
            _camTargetPos.set(
              THREE.MathUtils.lerp(camStartX, camEndX, camOrbitBlend) + orbitSide * orbitArcSin * 0.72,
              THREE.MathUtils.lerp(1.88, dogSurf.yOffset + 0.92, camOrbitBlend),
              THREE.MathUtils.lerp(camStartZ, camEndZ, camOrbitBlend)
            );
            _camLookAt.set(
              THREE.MathUtils.lerp(bikeWorldX * 0.45 + dogChaseX * 0.55, dogChaseX, camOrbitBlend),
              THREE.MathUtils.lerp(0.95, dogSurf.yOffset + 0.44, camOrbitBlend),
              THREE.MathUtils.lerp(Math.max(-14, escapeBikeZ * 0.4), dogChaseZ - 0.08, camOrbitBlend)
            );
            camera.position.lerp(_camTargetPos, 1 - Math.exp(-5.2 * dt));
            currentCamLook.lerp(_camLookAt, 1 - Math.exp(-5.8 * dt));
            camera.up.set(0, 1, 0);
            camera.lookAt(currentCamLook);

            if (specialEndClock >= 3.65) {
              camera.fov = 56;
              camera.updateProjectionMatrix();
              brawlFinaleRig.root.visible = false;
              leadCaramelo?.setBitePrepFactor(0);
              leadCaramelo?.setDefeatPose(0);
              leadCaramelo?.setSadSitPose(0);
              specialEndSequence = 'none';
              if (
                specialEndReason.includes('MISSÃO CONCLUÍDA') ||
                specialEndReason.includes('VITÓRIA')
              ) {
                sound.playWin();
              } else {
                sound.setGameOverMuffledVolume();
              }
              const finalSnap = buildHudSnapshot();
              onHudUpdateRef.current(finalSnap);
              onGameOverRef.current(finalSnap, localizeCrashOrEndReason(specialEndReason, getLanguage()));
            }
          } else if (specialEndSequence === 'hardcore_moto_victory') {
            // Cutscene Final Recriada do Modo Hardcore (2 Atos Focados, 13.0s):
            // 1) Câmera frontal filmando Motoboy + Caramelo do Mal sem trânsito, meteoros destruindo casas/rua ao fundo,
            //    balão de fala do Caramelo do Mal e passagem pelo Portal da Luz;
            // 2) Vista distante da praia, abertura súbita do Portal da Luz, salto diagonal do Motoboy, fechamento do portal e câmera lenta no ar.
            angerVeinRig.visible = false;
            brawlFinaleRig.root.visible = false;
            carameloWarnRig.root.visible = false;
            dangerGroundStrip.root.visible = false;
            flyingPizzaBoxMesh.visible = false;
            if (hardcoreFinaleRig) {
              hardcoreFinaleRig.root.visible = inspectedId === null;
            }
            hardcoreCutsceneState.clock = specialEndClock;

            let finaleResult: HardcoreCutsceneStepResult = {
              status: specialEndClock >= HARDCORE_CUTSCENE_TOTAL_DURATION ? 'completed' : 'running',
              fadeLight01: 0,
              fadeBlack01:
                specialEndClock >= HARDCORE_CUTSCENE_TOTAL_DURATION - 1.6
                  ? Math.min(1, (specialEndClock - (HARDCORE_CUTSCENE_TOTAL_DURATION - 1.6)) / 1.4)
                  : 0,
              showSealTitle: false,
              evilSpeechVisible: false,
              evilSpeechAnchor: { xPct: 50, yPct: 24 },
              finaleDialogueSpeaker: null,
              finaleDialogueBeat: 0,
            };
            try {
              if (hardcoreFinaleRig) {
                finaleResult = stepHardcoreEndingCutscene({
                  state: hardcoreCutsceneState,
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
                horizonSkylineGroup: horizonSkyline.group,
                realisticSunGroup: realisticSun.group,
                favelaVaultedCloudsMesh: favelaVaultedClouds.mesh,
                infernoCeilingMountains,
                infernoFlankingVolcanoes,
                infernoHorizonExitPortal,
                infernoFlyingCreatures,
                infernoGroundMeshes,
                activeHouseSlots,
                polePairs,
                numHousePairs: NUM_HOUSE_PAIRS,
                houseStepZ: HOUSE_SLOT_STEP_Z,
                numPolePairs: NUM_POLE_PAIRS,
                poleStepZ: POLE_STEP_Z,
                revealHouseSlot: (slot) => {
                  applyGroupLodState(slot.leftMesh, 0, false);
                  applyGroupLodState(slot.rightMesh, 0, false);
                  applyHouseDistanceOpacity(slot.leftMesh, 1.0, 0);
                  applyHouseDistanceOpacity(slot.rightMesh, 1.0, 0);
                },
                baseHouseY: isPraia || isInferno ? 0 : 0.22,
                roadTex,
                roadBumpTex,
                sidewalkTex,
                computeRoadOffsetDelta: computeRoadTextureOffsetDelta,
                dynamicSky,
                skyTextures: {
                  inferno: infernoSkyTex || beachDaySkyTex,
                  heavenGolden: goldenHeavenSkyTex,
                  beachMorning: beachDaySkyTex,
                },
                scene,
                fogColor,
                sunLight,
                hemiLight,
                rimLight,
                meteorFlashLight,
                worldCurveUniforms,
                setNightStreetLightIntensity,
                updateInfernoFireTime,
                setDaylightFactor: (val) => {
                  currentDaylightFactor = val;
                },
                updateBikeExhaustAndDirt,
                triggerCustomColorBurst,
                exhaustInstanced,
                sound,
                addCameraTrauma: (val) => {
                  cameraTrauma = Math.max(cameraTrauma, val);
                },
              });
              }
            } catch (err) {
              console.error('[HardcoreCutscene] erro durante atualização de ato:', err);
            }

            const prevAct = hardcoreFinaleAct;
            const prevLight = hardcoreFadeLight01;
            const prevFade = hardcoreFadeBlack01;
            const prevTitle = hardcoreSealTitleVisible;
            const prevSpeechVis = hardcoreEvilSpeechVisible;
            const prevSpeechX = hardcoreEvilSpeechAnchor.xPct;
            const prevSpeechY = hardcoreEvilSpeechAnchor.yPct;
            const prevSpeaker = hardcoreFinaleDialogueSpeaker;
            const prevBeat = hardcoreFinaleDialogueBeat;
            hardcoreFinaleAct = hardcoreCutsceneState.act;
            hardcoreFadeLight01 = finaleResult.fadeLight01;
            hardcoreFadeBlack01 = finaleResult.fadeBlack01;
            hardcoreSealTitleVisible = finaleResult.showSealTitle;
            hardcoreEvilSpeechVisible = finaleResult.evilSpeechVisible;
            hardcoreEvilSpeechAnchor = { ...finaleResult.evilSpeechAnchor };
            hardcoreFinaleDialogueSpeaker = finaleResult.finaleDialogueSpeaker;
            hardcoreFinaleDialogueBeat = finaleResult.finaleDialogueBeat;
            cutsceneHudThrottleTimer += dt;
            if (
              prevAct !== hardcoreFinaleAct ||
              prevTitle !== hardcoreSealTitleVisible ||
              prevSpeechVis !== hardcoreEvilSpeechVisible ||
              prevSpeaker !== hardcoreFinaleDialogueSpeaker ||
              prevBeat !== hardcoreFinaleDialogueBeat ||
              (hardcoreFadeLight01 === 0 && prevLight > 0) ||
              (hardcoreFadeLight01 >= 0.999 && prevLight < 0.999) ||
              (hardcoreFadeBlack01 === 0 && prevFade > 0) ||
              ((Math.abs(prevLight - hardcoreFadeLight01) > 0.04 ||
                Math.abs(prevFade - hardcoreFadeBlack01) > 0.04 ||
                ((hardcoreEvilSpeechVisible || hardcoreFinaleDialogueSpeaker !== null) &&
                  (Math.abs(prevSpeechX - hardcoreEvilSpeechAnchor.xPct) > 1.1 ||
                    Math.abs(prevSpeechY - hardcoreEvilSpeechAnchor.yPct) > 1.1))) &&
                cutsceneHudThrottleTimer >= 0.06)
            ) {
              cutsceneHudThrottleTimer = 0;
              emitHud(true);
            }

            if (finaleResult.status === 'completed') {
              specialEndSequence = 'none';
              hardcoreFinaleAct = null;
              hardcoreGameplayMeteorsActive = false;
              hardcoreFadeLight01 = 0;
              hardcoreEvilSpeechVisible = false;
              hardcoreFinaleDialogueSpeaker = null;
              hardcoreFinaleDialogueBeat = 0;
              sound.playWin();
              const finalSnap = buildHudSnapshot();
              onHudUpdateRef.current(finalSnap);
              onGameOverRef.current(finalSnap, localizeCrashOrEndReason(specialEndReason, getLanguage()));
            }
          }
        } else {
          waterSplashInstanced.visible = inspectedId === null;
          let effectiveGroundSpeed = playerState.speed;
          const inBrawlFinale =
            !isMotoMode &&
            (carameloBitePhase === 'brawl_leap' || carameloBitePhase === 'brawl_cloud');
          const isHeliCarryingNow =
            heliStage === 'lifting' || heliStage === 'flying' || heliStage === 'descending';
          const isPlayerPowerProtected = immunityPowerTimer > 0.05 || isHeliCarryingNow;
          let heliSwayRoll = 0;

          if (hitstopTimer > 0) {
            hitstopTimer = Math.max(0, hitstopTimer - dt);
          } else {
            // Atualiza Timers de Mordida, Piscar Vermelho de Dano, Turbo de Carne, Poderes Especiais e Helicóptero
            biteCooldownTimer = Math.max(0, biteCooldownTimer - simDt);
            carameloBiteLungeTimer = Math.max(0, carameloBiteLungeTimer - simDt);
            biteStrikeTimer = Math.max(0, biteStrikeTimer - simDt);
            diaboFireMissTimer = Math.max(0, diaboFireMissTimer - simDt);
            riderDamageFlashTimer = Math.max(0, riderDamageFlashTimer - simDt);
            motoboyBurnTimer = Math.max(0, motoboyBurnTimer - simDt);
            meatBoostTimer = Math.max(0, meatBoostTimer - simDt);
            aiMotoEscapeTimer = Math.max(0, aiMotoEscapeTimer - simDt);
            magnetBuffTimer = Math.max(0, magnetBuffTimer - simDt);
            if (magnetBuffTimer <= 0) {
              activeMagnetMaxDuration = MAGNET_BUFF_DURATION;
            }
            if (brasilSlowTimer > 0) {
              brasilSlowTimer = Math.max(0, brasilSlowTimer - simDt);
              if (brasilSlowTimer <= 0) brasilSlowFactor = 1.0;
            }
            if (immunityPowerTimer > 0 && isActivelyRunning && !isIntroCutscene && specialEndSequence === 'none') {
              const prevImm = immunityPowerTimer;
              immunityPowerTimer = Math.max(0, immunityPowerTimer - simDt);
              if (prevImm > 0 && immunityPowerTimer === 0) {
                sound.playImmunityExpiredSfx();
                emitHud(true);
              }
            }
            if (reviveRebirthTimer > 0 && isActivelyRunning) {
              const prevRev = reviveRebirthTimer;
              reviveRebirthTimer = Math.max(0, reviveRebirthTimer - simDt);
              reviveSparkTimer -= simDt;
              if (reviveSparkTimer <= 0) {
                reviveSparkTimer = 0.22;
                triggerCustomColorBurst(
                  playerState.x,
                  playerState.y + 0.85,
                  0,
                  0xfde047,
                  0x38bdf8,
                  10,
                );
              }
              if (prevRev > 0 && reviveRebirthTimer === 0) {
                emitHud(true);
              }
            }
            if (isActivelyRunning && !isIntroCutscene && specialEndSequence === 'none') {
              matchDurationSec += simDt;
            }

            if (playerMotoInstance) {
              const flashAmt =
                riderDamageFlashTimer > 0
                  ? Math.sin(riderDamageFlashTimer * 38.0) > -0.15
                    ? 1.0
                    : 0.22
                  : 0.0;
              playerMotoInstance.setRiderDamageFlash(flashAmt);
              const burnAmt = motoboyBurnTimer > 0 ? THREE.MathUtils.clamp(motoboyBurnTimer / 0.85, 0, 1) : 0;
              playerMotoInstance.setRiderBurning(burnAmt);
              if (motoboyBurnTimer > 0 && isActivelyRunning) {
                motoboyBurnEmberCooldown -= simDt;
                if (motoboyBurnEmberCooldown <= 0) {
                  motoboyBurnEmberCooldown = 0.085;
                  const burnX = isMotoMode ? playerState.x : aiMotoX;
                  const burnY = (isMotoMode ? playerState.y : 0) + 1.02;
                  const burnZ = isMotoMode ? 0.24 : aiMotoZ + 0.24;
                  triggerCustomColorBurst(burnX, burnY, burnZ, 0xff5500, 0xfef08a, 4);
                }
              }
            }

            // Item 2 & 3: Liberdade total de pilotagem lateral + giro mais calmo e fluido no Modo Caramelo
            const prevPosX = playerState.x;
            playerState.steerInput = inBrawlFinale
              ? 0
              : (keysDown.right ? 1 : 0) - (keysDown.left ? 1 : 0);
            stepPlayerPhysicsInPlace(
              playerState,
              simDt,
              difficultyRef.current,
              !isMotoMode,
              keysDown.jump
            );
            const curIsInAir = playerState.isJumping || playerState.y > 0.001;
            if (prevWasInAir && !curIsInAir && !isIntroCutscene && !isHeliCarryingNow) {
              const impactStrength = Math.min(1, Math.abs(prevVelY) / 14.0);
              const groundSurface: 'asphalt' | 'sand' | 'inferno' = isInferno
                ? 'inferno'
                : isPraia
                ? 'sand'
                : 'asphalt';
              sound.playLandingSfx(isMotoMode, groundSurface, impactStrength);
              landingCamDipVel -= (isMotoMode ? 1.55 : 2.1) * (0.45 + impactStrength * 0.55);
              if (!isMotoMode) {
                leadCaramelo?.triggerLandingDip(impactStrength);
              } else {
                forkDipVel = Math.max(-0.65, forkDipVel - impactStrength * 0.48);
              }
            }
            prevWasInAir = curIsInAir;
            prevVelY = playerState.vy;
            holdSteerTimer = 0;

            if (jumpBufferTimer > 0) {
              jumpBufferTimer = Math.max(0, jumpBufferTimer - simDt);
              if (
                isActivelyRunning &&
                !isIntroCutscene &&
                !isHeliCarryingNow &&
                !inBrawlFinale
              ) {
                const isMoto = playModeRef.current !== 'caramelo';
                const bufferedRes = triggerSingleTapJump(playerState);
                if (bufferedRes.jumped) {
                  playerState = bufferedRes.state;
                  jumpBufferTimer = 0;
                  wheelieHoldElapsed = 0;
                  if (!isMoto) {
                    sound.playBoing();
                  } else {
                    sound.playMotoJumpSfx();
                  }
                }
              }
            }

            const lateralVx = (playerState.x - prevPosX) / Math.max(0.001, dt);
            steerVelocityX = THREE.MathUtils.lerp(steerVelocityX, lateralVx, Math.min(1, 16.0 * dt));

            // Coreografia Cinematográfica do Resgate de Helicóptero Brasileiro (30s)
            const HELI_CRUISE_PLAYER_Y = 3.55;
            const HELI_ROPE_GAP_Y = 2.65;
            if (isCrashing || specialEndSequence !== 'none' || inBrawlFinale) {
              if (heliStage !== 'inactive') {
                heliStage = 'inactive';
                heliCameraBlend = 0;
                rescueHeliRig.root.visible = false;
                sound.stopHelicopterRescueAudio();
              }
              immunityShieldRig.root.visible = false;
            } else if (heliStage !== 'inactive' && isActivelyRunning) {
              heliStageClock += simDt;
              const hoverAnchorY = (heliStage === 'approaching' || heliStage === 'hooking') ? playerState.y : HELI_CRUISE_PLAYER_Y;
              const targetHoverX = playerState.x;
              const targetHoverZ = -0.25;

              if (heliStage === 'approaching') {
                const dur = 1.4;
                const u = Math.min(1, heliStageClock / dur);
                const ease = 1 - Math.pow(1 - u, 2.35);
                const destY = hoverAnchorY + HELI_ROPE_GAP_Y + 0.55;
                // Entra descendo em arco cinematográfico pelo corredor central acima do Cristo Redentor (nunca atravessa casas)
                const arcHeight = Math.sin(u * Math.PI) * 2.2;
                const skyCurveY = THREE.MathUtils.lerp(heliStartPos.y, destY, Math.pow(u, 1.38)) + arcHeight;
                heliPos.set(
                  THREE.MathUtils.lerp(heliStartPos.x, targetHoverX, ease),
                  Math.max(destY, skyCurveY),
                  THREE.MathUtils.lerp(heliStartPos.z, targetHoverZ - 1.2, ease),
                );
                const dxApproach = targetHoverX - heliPos.x;
                const dzApproach = targetHoverZ - heliPos.z;
                const targetYaw = Math.atan2(-dxApproach, -dzApproach);
                const yawLerp = THREE.MathUtils.lerp(heliYawAngle, 0, Math.pow(u, 2.1));
                heliYawAngle = u < 0.48 ? THREE.MathUtils.lerp(heliYawAngle, targetYaw, 1 - Math.exp(-5 * dt)) : yawLerp;
                heliPitchTilt = -0.28 * (1 - ease);
                heliBankRoll = THREE.MathUtils.clamp(Math.sin(u * Math.PI) * (heliStartPos.x >= 0 ? -0.18 : 0.18), -0.22, 0.22);
                heliRopeExt01 = u > 0.65 ? (u - 0.65) / 0.35 * 0.45 : 0;
                heliHookClamped01 = 0;
                heliCameraBlend = ease * 0.62;
                if (u >= 1) {
                  heliStage = 'hooking';
                  heliStageClock = 0;
                  sound.playHelicopterHookAttachSfx();
                }
              } else if (heliStage === 'hooking') {
                const dur = 0.56;
                const u = Math.min(1, heliStageClock / dur);
                const ease = u * u * (3 - 2 * u);
                heliPos.x = THREE.MathUtils.lerp(heliPos.x, targetHoverX, 1 - Math.exp(-11 * dt));
                heliPos.y = THREE.MathUtils.lerp(heliPos.y, playerState.y + HELI_ROPE_GAP_Y, 1 - Math.exp(-10 * dt));
                heliPos.z = THREE.MathUtils.lerp(heliPos.z, targetHoverZ, 1 - Math.exp(-11 * dt));
                heliYawAngle = THREE.MathUtils.lerp(heliYawAngle, 0, 1 - Math.exp(-10 * dt));
                heliPitchTilt = THREE.MathUtils.lerp(heliPitchTilt, 0.04, 1 - Math.exp(-8 * dt));
                heliBankRoll = THREE.MathUtils.lerp(heliBankRoll, 0, 1 - Math.exp(-8 * dt));
                heliRopeExt01 = THREE.MathUtils.lerp(0.45, 1.0, ease);
                heliHookClamped01 = u > 0.5 ? (u - 0.5) / 0.5 : 0;
                heliCameraBlend = THREE.MathUtils.lerp(0.62, 0.9, ease);
                if (u >= 1) {
                  heliStage = 'lifting';
                  heliStageClock = 0;
                  heliRopeExt01 = 1;
                  heliHookClamped01 = 1;
                  triggerCustomColorBurst(playerState.x, playerState.y + 0.95, 0, 0xfacc15, 0x22c55e, 14);
                }
              } else if (heliStage === 'lifting') {
                const dur = 0.65;
                const u = Math.min(1, heliStageClock / dur);
                const ease = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
                const liftedY = THREE.MathUtils.lerp(0, HELI_CRUISE_PLAYER_Y, ease);
                playerState = { ...playerState, y: liftedY, vy: 0, isJumping: false, isRolling: false };
                heliPos.x = THREE.MathUtils.lerp(heliPos.x, playerState.x, 1 - Math.exp(-11 * dt));
                heliPos.y = liftedY + HELI_ROPE_GAP_Y + Math.sin(elapsed * 3.0) * 0.06;
                heliPos.z = THREE.MathUtils.lerp(heliPos.z, -0.22, 1 - Math.exp(-10 * dt));
                heliSwayRoll = THREE.MathUtils.clamp((heliPos.x - playerState.x) * 0.14 - steerVelocityX * 0.018, -0.18, 0.18);
                heliYawAngle = THREE.MathUtils.lerp(heliYawAngle, steerVelocityX * 0.012, 1 - Math.exp(-6 * dt));
                heliBankRoll = THREE.MathUtils.lerp(heliBankRoll, -steerVelocityX * 0.025, 1 - Math.exp(-7 * dt));
                heliPitchTilt = -0.12;
                heliRopeExt01 = 1;
                heliHookClamped01 = 1;
                heliCameraBlend = THREE.MathUtils.lerp(0.9, 1.0, ease);
                if (u >= 1) {
                  heliStage = 'flying';
                  heliStageClock = 0;
                }
              } else if (heliStage === 'flying') {
                heliFlightTimer = Math.max(0, heliFlightTimer - simDt);
                const bobY = Math.sin(elapsed * 2.8) * 0.14;
                playerState = {
                  ...playerState,
                  y: HELI_CRUISE_PLAYER_Y + bobY,
                  vy: 0,
                  isJumping: false,
                  isRolling: false,
                };
                heliPos.x = THREE.MathUtils.lerp(heliPos.x, playerState.x, 1 - Math.exp(-8.5 * dt));
                heliPos.y = THREE.MathUtils.lerp(heliPos.y, playerState.y + HELI_ROPE_GAP_Y + Math.sin(elapsed * 3.2) * 0.08, 1 - Math.exp(-9 * dt));
                heliPos.z = -0.2;
                const heliLateralVel = (heliPos.x - heliPrevX) / Math.max(0.001, dt);
                heliSwayRoll = THREE.MathUtils.clamp((heliPos.x - playerState.x) * 0.24 - steerVelocityX * 0.022, -0.22, 0.22);
                heliBankRoll = THREE.MathUtils.lerp(heliBankRoll, THREE.MathUtils.clamp(-heliLateralVel * 0.032, -0.34, 0.34), 1 - Math.exp(-8 * dt));
                heliPitchTilt = THREE.MathUtils.lerp(heliPitchTilt, -0.15 - Math.abs(heliLateralVel) * 0.01, 1 - Math.exp(-6 * dt));
                heliYawAngle = THREE.MathUtils.lerp(heliYawAngle, THREE.MathUtils.clamp(-heliLateralVel * 0.02, -0.2, 0.2), 1 - Math.exp(-7 * dt));
                heliRopeExt01 = 1;
                heliHookClamped01 = 1;
                heliCameraBlend = 1;
                if (heliFlightTimer <= 0) {
                  heliStage = 'descending';
                  heliStageClock = 0;
                  emitHud(true);
                }
              } else if (heliStage === 'descending') {
                const dur = 0.92;
                const u = Math.min(1, heliStageClock / dur);
                const ease = u * u * (3 - 2 * u);
                const descY = THREE.MathUtils.lerp(HELI_CRUISE_PLAYER_Y, 0.04, ease);
                playerState = { ...playerState, y: descY, vy: 0, isJumping: false, isRolling: false };
                heliPos.x = THREE.MathUtils.lerp(heliPos.x, playerState.x, 1 - Math.exp(-10 * dt));
                heliPos.y = descY + HELI_ROPE_GAP_Y;
                heliPos.z = THREE.MathUtils.lerp(heliPos.z, -0.25, 1 - Math.exp(-10 * dt));
                heliSwayRoll = THREE.MathUtils.clamp((heliPos.x - playerState.x) * 0.12, -0.12, 0.12);
                heliBankRoll = THREE.MathUtils.lerp(heliBankRoll, -steerVelocityX * 0.018, 1 - Math.exp(-7 * dt));
                heliPitchTilt = THREE.MathUtils.lerp(heliPitchTilt, 0.06, 1 - Math.exp(-6 * dt));
                heliYawAngle = THREE.MathUtils.lerp(heliYawAngle, 0, 1 - Math.exp(-8 * dt));
                heliRopeExt01 = 1;
                heliHookClamped01 = 1;
                heliCameraBlend = THREE.MathUtils.lerp(1.0, 0.45, ease);
                // Abre espaço seguro na pista antes do pouso para nunca soltar o herói em cima de um carro
                if (u > 0.45) {
                  for (let vi = 0; vi < trafficPool.length; vi++) {
                    const veh = trafficPool[vi];
                    if (
                      veh.inUse &&
                      veh.z > -12.5 &&
                      veh.z < 4.5 &&
                      Math.abs(veh.x - playerState.x) < veh.halfWidth + 1.55
                    ) {
                      veh.z -= 16.0;
                    }
                  }
                }
                if (u >= 1) {
                  heliStage = 'releasing';
                  heliStageClock = 0;
                  playerState = {
                    ...playerState,
                    y: 0,
                    vy: 0,
                    isJumping: false,
                    isRolling: false,
                    invulnerableTimer: Math.max(playerState.invulnerableTimer, 1.8),
                  };
                  sound.playHelicopterRopeReleaseSfx();
                  triggerCustomColorBurst(playerState.x, 0.8, 0, 0xfef08a, 0x38bdf8, 12);
                }
              } else if (heliStage === 'releasing') {
                const dur = 0.28;
                const u = Math.min(1, heliStageClock / dur);
                heliPos.y = THREE.MathUtils.lerp(heliPos.y, 5.4, 1 - Math.exp(-7 * dt));
                heliRopeExt01 = Math.max(0, 1 - u);
                heliHookClamped01 = 0;
                heliPitchTilt = THREE.MathUtils.lerp(heliPitchTilt, -0.1, 1 - Math.exp(-6 * dt));
                heliCameraBlend = Math.max(0.18, THREE.MathUtils.lerp(0.45, 0.2, u));
                if (u >= 1) {
                  heliStage = 'exiting';
                  heliStageClock = 0;
                  heliRopeExt01 = 0;
                  heliExitStartPos.copy(heliPos);
                }
              } else if (heliStage === 'exiting') {
                const dur = 1.65;
                const u = Math.min(1, heliStageClock / dur);
                const horizEase = u * u * (3 - 2 * u);
                const forwardEase = u * u;
                const climbEase = Math.pow(u, 0.72);
                // Sobe bem alto e avança pelo corredor central indo para trás do Cristo Redentor sem cruzar casas!
                heliPos.x = THREE.MathUtils.lerp(heliExitStartPos.x, heliExitPos.x, horizEase);
                heliPos.y = THREE.MathUtils.lerp(heliExitStartPos.y, heliExitPos.y, climbEase);
                heliPos.z = THREE.MathUtils.lerp(heliExitStartPos.z, heliExitPos.z, forwardEase);
                heliBankRoll = THREE.MathUtils.lerp(heliBankRoll, Math.sin(u * Math.PI) * (heliExitPos.x >= 0 ? -0.16 : 0.16), 1 - Math.exp(-5 * dt));
                heliPitchTilt = THREE.MathUtils.lerp(heliPitchTilt, -0.34, 1 - Math.exp(-5 * dt));
                heliYawAngle = THREE.MathUtils.lerp(
                  heliYawAngle,
                  Math.atan2(-(heliExitPos.x - heliExitStartPos.x), -(heliExitPos.z - heliExitStartPos.z)),
                  1 - Math.exp(-5 * dt),
                );
                heliRopeExt01 = 0;
                heliHookClamped01 = 0;
                heliCameraBlend = Math.max(0, 0.2 * (1 - u));
                if (u >= 1) {
                  heliStage = 'inactive';
                  heliStageClock = 0;
                  heliCameraBlend = 0;
                  rescueHeliRig.root.visible = false;
                  sound.stopHelicopterRescueAudio();
                  emitHud(true);
                }
              }
              heliPrevX = heliPos.x;
              const distCam = Math.hypot(heliPos.x - playerState.x, heliPos.y - 3.5, heliPos.z - 6.0);
              sound.updateHelicopterRescueAudio(
                distCam,
                heliStage === 'approaching' || heliStage === 'exiting' ? 1.2 : 1.0,
                heliStage !== 'inactive',
              );
            } else {
              heliCameraBlend = Math.max(0, heliCameraBlend - dt * 3.0);
            }

            // Estamina e Turbo de Carne Vermelha no Modo Caramelo (desacelera de volta ao normal suavemente!)
            if (!isMotoMode) {
              if (meatBoostTimer > 0) {
                carameloStamina = 100;
              } else {
                carameloStamina = Math.max(18, carameloStamina - dt * 3.1);
              }
            }
            const meatSpeedBonus =
              !isMotoMode && meatBoostTimer > 0 ? 7.6 * Math.min(1, meatBoostTimer / 0.85) : 0;

            // Item 6: A partir de <= 5 vidas do Motoboy, aumenta moderada e gradualmente o ritmo da perseguição!
            const carameloEndgameFactor =
              !isMotoMode && aiMotoHp <= 5 ? (6 - Math.max(1, aiMotoHp)) / 5 : 0;
            const endgameSpeedBonus = !isMotoMode ? carameloEndgameFactor * 1.35 : 0;

            // Bônus leve de velocidade e pontuação enquanto sustenta o Grau na Moto!
            const grauSpeedBonus =
              isMotoMode && wheelieAngle > 0.18 ? 1.8 * Math.min(1, wheelieAngle / 0.56) : 0;
            if (isMotoMode && wheelieAngle > 0.2) {
              playerState.score += 18 * playerState.combo * dt;
            }
            const brawlBrakeFactor =
              !isMotoMode && carameloBitePhase === 'brawl_cloud'
                ? Math.max(0, 1.0 - brawlClock * 3.2)
                : !isMotoMode && carameloBitePhase === 'brawl_leap'
                ? 0.65
                : 1.0;
            const heliSpeedMult = isHeliCarryingNow ? 1.42 : 1.0;
            const brasilTerrainSpeedMult = brasilSlowTimer > 0 ? brasilSlowFactor : 1.0;
            effectiveGroundSpeed =
              (playerState.speed + grauSpeedBonus + meatSpeedBonus + endgameSpeedBonus) *
              brawlBrakeFactor *
              heliSpeedMult *
              brasilTerrainSpeedMult;
            const moveZ = effectiveGroundSpeed * simDt;

            // Movimento 1:1 cravado no asfalto e na calçada (15.0m exatos por tile da rua e 8.333m da calçada!)
            roadTex.offset.y = (roadTex.offset.y + computeRoadTextureOffsetDelta(moveZ, 15.0)) % 1;
            roadBumpTex.offset.y = roadTex.offset.y;
            sidewalkTex.offset.y =
              (sidewalkTex.offset.y + computeRoadTextureOffsetDelta(moveZ, 150.0 / 18.0)) % 1;
            if (isPraia && copacabanaTex) {
              copacabanaTex.offset.y =
                (copacabanaTex.offset.y + computeRoadTextureOffsetDelta(moveZ, 18.0)) % 1;
            }

            // Item 5: Desativa a ocultação traseira durante a Cutscene de Entrada e restaura gradualmente quando a câmera vira para frente!
            const activeBehindCullZ = isIntroCutscene
              ? THREE.MathUtils.lerp(
                  74.0,
                  BEHIND_GAMEPLAY_CULL_Z,
                  THREE.MathUtils.smoothstep(
                    introCutsceneClock / INTRO_CUTSCENE_DURATION,
                    0.56,
                    0.90,
                  ),
                )
              : BEHIND_GAMEPLAY_CULL_Z;

            // Recycle physical 3D lane reflector studs & curb joints immediately when passing gameplay
            for (const row of streetMotionRows) {
              row.z += moveZ;
              if (row.z > activeBehindCullZ) {
                row.z -= NUM_STREET_MOTION_ROWS * STREET_MOTION_STEP_Z;
              }
            }

            // Recycle the 30 Brazilian house variations (or coastal hillside + beachfront clusters + Inferno ruins) via circular pool
            for (const slot of activeHouseSlots) {
              slot.z += moveZ;
              if (slot.z > activeBehindCullZ) {
                releaseHouseSlotResources(slot);
                slot.z -= NUM_HOUSE_PAIRS * HOUSE_SLOT_STEP_Z;
                const leftIdx = nextHouseSeq % poolLen;
                const rightIdx = (nextHouseSeq + 1) % poolLen;
                const seqSnapshot = nextHouseSeq;
                nextHouseSeq += 2;
                assignHouseSlot(slot, leftIdx, rightIdx, seqSnapshot);
                slot.leftMesh.visible = false;
                slot.rightMesh.visible = false;
                mountSlotMeshes(slot);
                if (!isIntroCutscene) {
                  playerState.housesPassed += 2;
                }
              } else {
                slot.leftMesh.position.z = slot.z;
                slot.rightMesh.position.z = slot.z;
              }
            }

            // Recycle coastal condominium towers on the left hillside when in Praia map
            if (isPraia) {
              for (const cSlot of condoSlots) {
                cSlot.z += moveZ;
                if (cSlot.z > activeBehindCullZ + 10.0) {
                  cSlot.z -= NUM_CONDO_SLOTS * CONDO_STEP_Z;
                }
                cSlot.mesh.position.z = cSlot.z;
              }
            }

            // Recycle sidewalk utility poles when behind camera
            for (const pair of polePairs) {
              pair.z += moveZ;
              if (pair.z > activeBehindCullZ) {
                pair.z -= NUM_POLE_PAIRS * POLE_STEP_Z;
              }
              pair.leftPole.position.z = pair.z;
              pair.rightPole.position.z = pair.z;
            }

            // Recycle sparse sidewalk Brazilian Orelhões when behind camera (z > 14.5)
            for (const oPair of orelhaoPairs) {
              oPair.z += moveZ;
              if (oPair.z > activeBehindCullZ) {
                oPair.z -= NUM_ORELHAO_PAIRS * ORELHAO_STEP_Z;
              }
              oPair.leftOrelhao.position.z = oPair.z;
              oPair.rightOrelhao.position.z = oPair.z;
            }

            // Recycle roadside "SEU ANÚNCIO AQUI!" Outdoor Billboards independently per side when behind camera (z > 14.5)
            for (const bPair of billboardPairs) {
              bPair.leftZ += moveZ;
              if (bPair.leftZ > activeBehindCullZ) {
                bPair.leftZ -= NUM_BILLBOARD_PAIRS * BILLBOARD_STEP_Z;
              }
              bPair.rightZ += moveZ;
              if (bPair.rightZ > activeBehindCullZ) {
                bPair.rightZ -= NUM_BILLBOARD_PAIRS * BILLBOARD_STEP_Z;
              }
              bPair.leftBillboard.position.z = bPair.leftZ;
              bPair.rightBillboard.position.z = bPair.rightZ;
            }

            // Recycle sparse sidewalk Caramelos (Item 11: apenas 2 unidades isoladas, abanando o rabo!)
            for (let s = 0; s < sidewalkCaramelos.length; s++) {
              const sc = sidewalkCaramelos[s];
              sc.z += moveZ;
              if (sc.z > activeBehindCullZ) {
                sc.z -= NUM_SIDEWALK_DOGS * SIDEWALK_DOG_STEP_Z;
              }
              sc.root.position.z = sc.z;
              sc.tailPivot.rotation.z = Math.sin(elapsed * 7.8 + s * 2.1) * 0.36;
            }

            // Recycle hillside favela clusters when passing behind camera
            for (const fPair of favelaPairs) {
              fPair.z += moveZ;
              if (fPair.z > activeBehindCullZ) {
                fPair.z -= NUM_FAVELA_PAIRS * FAVELA_STEP_Z;
              }
              fPair.leftFavela.position.z = fPair.z;
              fPair.rightFavela.position.z = fPair.z;
            }

            // Atualiza Linhas de Velocidade Vivas (High/Ultra + Turbo de Carne)
            atmosGroup.visible =
              (showAtmosphericParticles || meatBoostTimer > 0) && inspectedId === null;
            if (atmosGroup.visible) {
              for (let i = 0; i < speedStreaks.length; i++) {
                const st = speedStreaks[i];
                st.z += moveZ * st.speedFactor * (meatBoostTimer > 0 ? 1.35 : 1.0);
                if (st.z > 6.5) {
                  st.z -= 76.0;
                }
                _streakDummy.position.set(st.x + playerState.x * 0.25, st.y, st.z);
                _streakDummy.updateMatrix();
                speedStreaksInstanced.setMatrixAt(i, _streakDummy.matrix);
              }
              speedStreaksInstanced.instanceMatrix.needsUpdate = true;
            }

            const curveY = worldCurveUniforms.uWorldCurveY.value;
            const maxVisibleVehicleZ = -138.0 * Math.max(0.82, activeCullScale);

            // Item 6: Decaimento do temporizador de combo sequencial -> Quebra com SLASH + Cooldown de espera até voltar os combos!
            if (pickupComboCooldownTimer > 0 && !isIntroCutscene) {
              pickupComboCooldownTimer = Math.max(0, pickupComboCooldownTimer - simDt);
            }
            if (pickupComboTimer > 0 && !isIntroCutscene) {
              pickupComboTimer -= simDt;
              if (pickupComboTimer <= 0) {
                triggerSequentialComboBreak();
              }
            }

            // =========================================================================
            // ITEM 3: COLETÁVEIS COM ATRAÇÃO MAGNÉTICA E SEM BARRAS/FAIXAS PRETAS!
            // =========================================================================
            if (isMotoMode || difficultyRef.current === 'infinite') {
              cashSpawnTimer -= simDt;
              if (cashSpawnTimer <= 0) {
                spawnStreetCashStack();
                cashSpawnTimer =
                  difficultyRef.current === 'infinite'
                    ? 0.42 + Math.random() * 0.28
                    : 0.62 + Math.random() * 0.45;
              }

              for (let i = 0; i < cashStackPool.length; i++) {
                const stack = cashStackPool[i];
                if (!stack.inUse) continue;
                if (difficultyRef.current === 'infinite' && stack.denomination !== 10 && stack.denomination !== 50) {
                  eraseCashStack(stack);
                  continue;
                }
                stack.z += moveZ;
                if (stack.z > 4.2 && !stack.attracting) {
                  eraseCashStack(stack);
                  continue;
                }

                if (
                  magnetBuffTimer > 0 &&
                  !stack.attracting &&
                  stack.z >= -16.5 &&
                  stack.z <= 2.4 &&
                  Math.abs(playerState.x - stack.x) < 6.8
                ) {
                  stack.attracting = true;
                }

                if (stack.attracting) {
                  const prevCx = stack.x;
                  const prevCy = stack.y;
                  const prevCz = stack.z;
                  const pullLerp = Math.min(1, 16.5 * simDt);
                  stack.x = THREE.MathUtils.lerp(stack.x, playerState.x, pullLerp);
                  stack.z = THREE.MathUtils.lerp(stack.z, 0.0, pullLerp);
                  stack.y = THREE.MathUtils.lerp(stack.y, playerState.y + 0.85, pullLerp);
                  if (magnetBuffTimer > 0 && Math.hypot(playerState.x - prevCx, prevCz) > 0.2) {
                    spawnMagnetTrailSegment(
                      prevCx,
                      prevCy + 0.42,
                      prevCz,
                      playerState.x,
                      playerState.y + 0.85,
                      0.0,
                      0xfde047,
                      0x38bdf8,
                      2
                    );
                  }
                } else {
                  stack.y = 0;
                }

                stack.visible = stack.z >= maxVisibleVehicleZ && inspectedId === null;
                stack.spinY += (stack.attracting ? 12.0 : 2.6) * simDt;
                stack.holderY = stack.attracting
                  ? 0.1
                  : 0.5 + Math.sin(elapsed * 4.4 + stack.phaseOffset) * 0.075;

                // Coleta estrita normal OU coleta magnética quando o Ímã 3D atrai a moeda até o corredor!
                const magnetPickupHit =
                  stack.attracting &&
                  Math.abs(playerState.x - stack.x) < 0.85 &&
                  Math.abs(stack.z) < 0.96;
                if (
                  magnetPickupHit ||
                  (Math.abs(playerState.x - stack.x) < 0.72 &&
                    Math.abs(stack.z) < 0.94 &&
                    playerState.y < 1.25)
                ) {
                  const rawDenom = stack.denomination;
                  const collectedDenom: CashDenomination =
                    difficultyRef.current === 'infinite'
                      ? rawDenom === 50
                        ? 50
                        : 10
                      : rawDenom;
                  const sx = stack.x;
                  const sz = stack.z;
                  eraseCashStack(stack);
                  registerSequentialPickup();
                  sound.playCashMagnetCollect(collectedDenom);
                  triggerCashPickupBurst(sx, 0.68, sz, collectedDenom);
                  if (isMotoMode) {
                    playerMotoInstance?.triggerRiderCashFlash(getDenomVisualHex(collectedDenom), 0.75);
                  } else {
                    leadCaramelo?.triggerBonePuff();
                  }
                  cameraTrauma = Math.max(cameraTrauma, collectedDenom >= 100 ? 0.09 : 0.04);
                  playerState = {
                    ...playerState,
                    coins: playerState.coins + 1,
                    score: playerState.score + collectedDenom * 2 * Math.max(playerState.combo, pickupComboCount),
                  };
                  onCashCollectedRef.current?.(collectedDenom, collectedDenom);
                  emitHud(true);
                }
              }
            }

            if (isMotoMode) {

              // Corações 3D Cartoon Girando na Pista (recupera +1 vida; espaçados e máx 2-3 no Modo Hardcore!)
              heartSpawnTimer -= simDt;
              if (heartSpawnTimer <= 0) {
                const isExtremeMode = difficultyRef.current === 'extreme';
                const canSpawnHeart = !isExtremeMode || hardcoreHeartsSpawned < 3;
                if (canSpawnHeart) {
                  const freeHeart = heartPickupPool.find((h) => !h.inUse);
                  if (freeHeart) {
                    const chosenLane = ALL_LANES[Math.floor(Math.random() * ALL_LANES.length)];
                    const spawnZ = -84 - Math.random() * 18;
                    const blockedByVehicle = isTrafficBlockingLane(
                      chosenLane,
                      spawnZ - 11.5,
                      spawnZ + 11.5,
                    );
                    if (!blockedByVehicle) {
                      freeHeart.lane = chosenLane;
                      freeHeart.x = laneToX(chosenLane);
                      freeHeart.z = spawnZ;
                      freeHeart.root.position.set(freeHeart.x, 0, freeHeart.z);
                      attachHeartPickup(freeHeart);
                      if (isExtremeMode) {
                        hardcoreHeartsSpawned += 1;
                      }
                    }
                  }
                }
                heartSpawnTimer = isExtremeMode
                  ? 25.0 + Math.random() * 10.0
                  : 18.0 + Math.random() * 8.0;
              }

              for (let i = 0; i < heartPickupPool.length; i++) {
                const heart = heartPickupPool[i];
                if (!heart.inUse) continue;
                heart.z += moveZ;
                if (heart.z > 4.2) {
                  eraseHeartPickup(heart);
                  continue;
                }
                const surf = sampleRoadSurfaceTransform(heart.z);
                heart.root.position.set(heart.x + surf.xOffset, surf.yOffset, heart.z);
                heart.root.visible = heart.z >= maxVisibleVehicleZ && inspectedId === null;
                heart.spinVisual.rotation.y += 2.8 * simDt;
                heart.spinVisual.position.y =
                  0.68 + Math.sin(elapsed * 4.2 + heart.phaseOffset) * 0.08;

                if (
                  Math.abs(playerState.x - heart.x) < 0.82 &&
                  Math.abs(heart.z) < 0.98 &&
                  playerState.y < 1.35
                ) {
                  const hx = heart.x;
                  const hz = heart.z;
                  eraseHeartPickup(heart);
                  sound.playHeartHealSfx();
                  triggerCustomColorBurst(hx, 0.72, hz, 0xef4444, 0xfde047, 4);
                  playerState = {
                    ...playerState,
                    hp: Math.min(playerState.maxHp, playerState.hp + 1),
                    score: playerState.score + 250,
                  };
                  emitHud(true);
                }
              }

              // =========================================================================
              // ITEM 8 & 9: ZONAS VERDES DE ENTREGA DE PIZZA NAS CASAS DOS DOIS LADOS
              // =========================================================================
              let foundZoneIdx = -1;
              let foundZoneSide: 'left' | 'right' | null = null;

              for (let i = 0; i < pizzaZonePool.length; i++) {
                const pz = pizzaZonePool[i];
                pz.z += moveZ;
                if (pz.z > BEHIND_GAMEPLAY_CULL_Z) {
                  pz.z -= pizzaZonePool.length * PIZZA_ZONE_STEP_Z;
                  pz.delivered = false;
                  pz.happyJumpTimer = 0;
                  pz.rig.orderBadgeMesh.visible = true;
                  pz.rig.deliveredBadgeMesh.visible = false;
                  pz.rig.floorZoneGroup.visible = true;
                }

                pz.rig.root.position.set(0, 0, pz.z);
                pz.rig.root.rotation.x = 0;
                pz.rig.root.visible =
                  difficultyRef.current !== 'infinite' &&
                  pz.z >= maxVisibleVehicleZ &&
                  inspectedId === null &&
                  pizzasLeft > 0;

                // Pulso luminoso da área verde no chão
                const greenPulse = 0.5 + 0.5 * Math.sin(elapsed * 8.5 + i * 1.4);
                pz.rig.floorFillMat.opacity = pz.delivered ? 0.12 : 0.34 + greenPulse * 0.34;
                pz.rig.floorBorderMat.opacity = pz.delivered ? 0.25 : 0.65 + greenPulse * 0.35;

                // Animação do cliente NPC (ou Fantasma no Mapa Inferno) acenando, esticando os braços para receber a pizza e comemorando!
                const isIncomingPizzaTarget =
                  flyingPizzaState.active && flyingPizzaState.targetZoneIdx === i;
                if (pz.ghostRig) {
                  // Animação sobrenatural flutuante do Fantasma Cartoon no Mapa Inferno (voando alegremente ao receber a pizza!)
                  if (pz.happyJumpTimer > 0) {
                    pz.happyJumpTimer = Math.max(0, pz.happyJumpTimer - simDt);
                  }
                  const celebrateProgress =
                    pz.happyJumpTimer > 0 ? 1.0 - pz.happyJumpTimer / 1.38 : 0;
                  const flyUpOffset =
                    pz.happyJumpTimer > 0 ? Math.sin(celebrateProgress * Math.PI) * 1.45 : 0;
                  pz.ghostRig.update(elapsed + i * 0.9, flyUpOffset);
                  pz.rig.npcGroup.position.y = 0.28 + flyUpOffset;
                  pz.ghostRig.wavingArmPivot.rotation.z =
                    (pz.side === 'left' ? -1 : 1) * (1.85 + Math.sin(elapsed * 7.5 + i) * 0.35);
                  pz.ghostRig.catchingArmPivot.rotation.x = isIncomingPizzaTarget ? -1.15 : -0.45;
                  pz.ghostRig.auraRing.rotation.z = elapsed * 2.8;
                } else if (pz.happyJumpTimer > 0) {
                  pz.happyJumpTimer = Math.max(0, pz.happyJumpTimer - simDt);
                  const celebrateBounce = Math.abs(Math.sin(pz.happyJumpTimer * 16.5));
                  pz.rig.npcGroup.position.y = 0.22 + celebrateBounce * 0.46;
                  pz.rig.npcGroup.rotation.y =
                    (pz.side === 'left' ? Math.PI * 0.35 : -Math.PI * 0.35) +
                    Math.sin(pz.happyJumpTimer * 14.0) * 0.35;
                  pz.rig.wavingArmPivot.rotation.z =
                    (pz.side === 'left' ? -1 : 1) * (2.65 + Math.sin(elapsed * 24.0) * 0.35);
                  pz.rig.catchingArmPivot.rotation.x = -1.45 + Math.sin(elapsed * 22.0) * 0.28;
                } else if (isIncomingPizzaTarget) {
                  // Estica ambos os braços na direção da pizza voando para recebê-la nas mãos!
                  pz.rig.npcGroup.position.y = 0.24;
                  pz.rig.npcGroup.rotation.y =
                    pz.side === 'left' ? Math.PI * 0.45 : -Math.PI * 0.45;
                  pz.rig.wavingArmPivot.rotation.z = (pz.side === 'left' ? -1 : 1) * 1.35;
                  pz.rig.catchingArmPivot.rotation.x = -1.15;
                } else {
                  pz.rig.npcGroup.position.y = 0.22;
                  pz.rig.npcGroup.rotation.y =
                    pz.side === 'left' ? Math.PI * 0.35 : -Math.PI * 0.35;
                  pz.rig.wavingArmPivot.rotation.z =
                    (pz.side === 'left' ? -1 : 1) * (2.15 + Math.sin(elapsed * 6.5 + i) * 0.32);
                  pz.rig.catchingArmPivot.rotation.x = 0;
                }

                // Verifica se o Motoboy está na área de entrega (janela ampla para arremesso rápido clicando!)
                if (
                  !pz.delivered &&
                  pizzasLeft > 0 &&
                  pz.z >= -24.0 &&
                  pz.z <= 4.8 &&
                  Math.abs(playerState.x - pz.x) < 4.4
                ) {
                  foundZoneIdx = i;
                  foundZoneSide = pz.side;
                }
              }

              const prevInZone = inDeliveryZone;
              inDeliveryZone = foundZoneIdx >= 0 && !flyingPizzaState.active && pizzasLeft > 0;
              deliveryZoneSide = foundZoneSide;
              if (heliStage !== 'inactive' && inDeliveryZone && foundZoneIdx >= 0) {
                // Durante o Resgate do Helicóptero, arremessa as pizzas automaticamente ao passar pela zona sem precisar clicar
                pizzaChallengeResultNonce += 1;
                pizzaChallengeResult = {
                  success: true,
                  nonce: pizzaChallengeResultNonce,
                };
                triggerPizzaThrowToZone(foundZoneIdx);
              } else {
                if (inDeliveryZone) {
                  if (!prevInZone || activeDeliveryZoneIdx !== foundZoneIdx) {
                    pizzaChallengeClock = 0;
                  }
                  pizzaChallengeClock += dt * 7.5;
                  pizzaChallengeMarker = 0.5;
                }
                playerMotoInstance?.setPizzaAiming(
                  inDeliveryZone,
                  deliveryZoneSide === 'left'
                    ? -1
                    : deliveryZoneSide === 'right'
                    ? 1
                    : undefined
                );
                activeDeliveryZoneIdx = foundZoneIdx;
                if (prevInZone !== inDeliveryZone || inDeliveryZone) {
                  emitHud(prevInZone !== inDeliveryZone);
                }
              }

              // Item 4: Trajetória física sincronizada em tempo real com a posição real do NPC na calçada!
              if (flyingPizzaState.active) {
                flyingPizzaState.age += simDt;
                const u = Math.min(1, flyingPizzaState.age / flyingPizzaState.duration);
                const liveTargetZone = pizzaZonePool[flyingPizzaState.targetZoneIdx];
                if (liveTargetZone) {
                  const liveSurf = sampleRoadSurfaceTransform(liveTargetZone.z);
                  flyingPizzaState.endX =
                    flyingPizzaState.sideSign * 5.45 + liveSurf.xOffset;
                  flyingPizzaState.endY = 1.24 + liveSurf.yOffset;
                  flyingPizzaState.endZ = liveTargetZone.z;
                }
                const curX = THREE.MathUtils.lerp(
                  flyingPizzaState.startX,
                  flyingPizzaState.endX,
                  u,
                );
                const curZ = THREE.MathUtils.lerp(
                  flyingPizzaState.startZ,
                  flyingPizzaState.endZ,
                  u,
                );
                const curY =
                  THREE.MathUtils.lerp(flyingPizzaState.startY, flyingPizzaState.endY, u) +
                  Math.sin(u * Math.PI) * 1.42;
                flyingPizzaBoxMesh.position.set(curX, curY, curZ);
                flyingPizzaBoxMesh.rotation.y += 14.0 * simDt;
                flyingPizzaBoxMesh.rotation.z =
                  (flyingPizzaState.endX < 0 ? 1 : -1) * Math.sin(u * Math.PI) * 0.42;
                flyingPizzaState.trailTimer -= dt;
                if (flyingPizzaState.trailTimer <= 0 && u < 0.92) {
                  flyingPizzaState.trailTimer = 0.045;
                  triggerCustomColorBurst(curX, curY, curZ, 0xfef08a, 0xf97316, 2);
                }

                if (u >= 1) {
                  flyingPizzaState.active = false;
                  flyingPizzaBoxMesh.visible = false;
                  const targetZone = pizzaZonePool[flyingPizzaState.targetZoneIdx];
                  if (targetZone) {
                    targetZone.happyJumpTimer = 1.38;
                    targetZone.rig.orderBadgeMesh.visible = false;
                    targetZone.rig.deliveredBadgeMesh.visible = true;
                  }
                  pizzasDelivered += 1;
                  lastPizzaDeliveredNonce += 1;
                  sound.playPizzaDeliveredChime();
                  if (
                    isMotoMode &&
                    (isInferno || difficultyRef.current === 'extreme') &&
                    pizzasDelivered >= 50 &&
                    !hardcoreClimaxMusicTriggered
                  ) {
                    hardcoreClimaxMusicTriggered = true;
                    hardcoreGameplayMeteorsActive = true;
                    sound.startHardcoreUnifiedFinaleMusic();
                  }
                  if (isInferno) {
                    // Item 9: Fantasma recebe a pizza -> inicia animação de Libertação da Alma!
                    // A alma sai do corpo, atravessa a região central da câmera e sobe ao céu desaparecendo gradualmente!
                    sound.playSoulLiberationSfx();
                    soulLiberatedNonce += 1;
                    liberatedSoulState.active = true;
                    liberatedSoulState.age = 0;
                    liberatedSoulState.startX = flyingPizzaState.endX;
                    liberatedSoulState.startY = flyingPizzaState.endY + 0.55;
                    liberatedSoulState.startZ = flyingPizzaState.endZ;
                    liberatedSoulRig.root.visible = true;
                    triggerCustomColorBurst(
                      flyingPizzaState.endX,
                      flyingPizzaState.endY + 0.55,
                      flyingPizzaState.endZ,
                      0x38bdf8,
                      0xfef08a,
                      26,
                    );
                  } else {
                    triggerCustomColorBurst(
                      flyingPizzaState.endX,
                      flyingPizzaState.endY + 0.4,
                      flyingPizzaState.endZ,
                      0x22c55e,
                      0xfacc15,
                      18,
                    );
                  }
                  const nextCombo = Math.min(10, playerState.combo + 1);
                  playerState = {
                    ...playerState,
                    coins: playerState.coins + 3,
                    combo: nextCombo,
                    score: playerState.score + 350 * nextCombo,
                  };
                  onCashCollectedRef.current?.(150, 100);
                  if (difficultyRef.current === 'infinite') {
                    pizzasLeft = 999999;
                    playerMotoInstance?.setPizzaBoxCount(12);
                    if (pizzasDelivered % 5 === 0) {
                      onCashCollectedRef.current?.(350, 200);
                    }
                  }
                  emitHud(true);

                  // Item 9: Quando as pizzas acabam (0 restantes), inicia a Fuga Cinematográfica ou Final Hardcore!
                  if (
                    difficultyRef.current !== 'infinite' &&
                    pizzasLeft <= 0 &&
                    specialEndSequence === 'none'
                  ) {
                    triggerPizzaVictorySequence();
                  }
                }
              }

              // Animação da Alma / Fantasma Cartoon Libertado no Mapa Inferno: sai do corpo do Fantasma -> atravessa o centro da câmera -> voa lá pra cima em direção ao céu!
              if (liberatedSoulState.active) {
                liberatedSoulState.age += dt;
                const soulU = Math.min(1, liberatedSoulState.age / liberatedSoulState.duration);
                if (soulU >= 1) {
                  liberatedSoulState.active = false;
                  liberatedSoulRig.root.visible = false;
                } else {
                  liberatedSoulRig.update(soulU, elapsed);
                  const centerBlend = THREE.MathUtils.smoothstep(soulU, 0.0, 0.38);
                  const skyAscend = Math.pow(Math.max(0, (soulU - 0.16) / 0.84), 1.35);
                  const sx =
                    THREE.MathUtils.lerp(liberatedSoulState.startX, playerState.x * 0.45, centerBlend) +
                    Math.sin(soulU * Math.PI * 3.2) * 0.55 * (1.0 - soulU * 0.35);
                  const sy =
                    THREE.MathUtils.lerp(liberatedSoulState.startY, 2.35, centerBlend) +
                    skyAscend * 15.5;
                  const sz = THREE.MathUtils.lerp(
                    Math.max(-11.0, liberatedSoulState.startZ),
                    -2.9 - skyAscend * 5.8,
                    centerBlend,
                  );
                  liberatedSoulRig.root.position.set(sx, sy, sz);
                  liberatedSoulRig.root.rotation.set(
                    -0.18 * skyAscend,
                    Math.sin(soulU * Math.PI * 2.5) * 0.28,
                    Math.cos(soulU * Math.PI * 3.0) * 0.14
                  );
                  const soulScale =
                    THREE.MathUtils.lerp(0.85, 1.38, Math.min(1, soulU / 0.28)) *
                    (1.0 - Math.max(0, (soulU - 0.78) / 0.22) * 0.35);
                  liberatedSoulRig.root.scale.setScalar(soulScale);
                }
              }
            } else {
              // Oculta zonas de pizza no Modo Caramelo
              flyingPizzaBoxMesh.visible = false;
              for (let i = 0; i < pizzaZonePool.length; i++) {
                pizzaZonePool[i].rig.root.visible = false;
              }

              // Modo Caramelo: Ossos Brancos Cartoon com Atração Magnética + Carne Vermelha Estratégica!
              boneSpawnTimer -= simDt;
              if (boneSpawnTimer <= 0) {
                spawnStreetWhiteBones();
                boneSpawnTimer =
                  difficultyRef.current === 'infinite'
                    ? 0.36 + Math.random() * 0.25
                    : 0.62 + Math.random() * 0.44;
              }

              for (let i = 0; i < whiteBonePool.length; i++) {
                const b = whiteBonePool[i];
                if (!b.inUse) continue;
                b.z += moveZ;
                if (b.z > 4.2 && !b.attracting) {
                  eraseWhiteBone(b);
                  continue;
                }

                const magnetPullActive = magnetBuffTimer > 0;
                const boneTriggerZ = magnetPullActive ? -18.0 : -5.6;
                const boneTriggerX = magnetPullActive ? 7.2 : 2.35;
                if (
                  !b.attracting &&
                  b.z >= boneTriggerZ &&
                  b.z <= 2.4 &&
                  Math.abs(playerState.x - b.x) < boneTriggerX &&
                  (magnetPullActive || playerState.y < 1.8)
                ) {
                  b.attracting = true;
                }

                if (b.attracting) {
                  const prevBx = b.x;
                  const prevBy = b.y;
                  const prevBz = b.z;
                  const pullLerp = Math.min(1, (magnetPullActive ? 22.0 : 18.5) * simDt);
                  b.x = THREE.MathUtils.lerp(b.x, playerState.x, pullLerp);
                  b.z = THREE.MathUtils.lerp(b.z, 0.0, pullLerp);
                  b.y = THREE.MathUtils.lerp(b.y, playerState.y + 0.62, pullLerp);
                  if (magnetPullActive && Math.hypot(playerState.x - prevBx, prevBz) > 0.2) {
                    spawnMagnetTrailSegment(
                      prevBx,
                      prevBy + 0.36,
                      prevBz,
                      playerState.x,
                      playerState.y + 0.62,
                      0.0,
                      0xfffbeb,
                      0x38bdf8,
                      2
                    );
                  }
                }

                const rY = b.attracting ? b.y : 0;
                b.visible = b.z >= maxVisibleVehicleZ && inspectedId === null;
                b.spinY += (b.attracting ? 15.0 : 2.8) * simDt;
                b.spinYOffset = b.attracting
                  ? 0.12
                  : 0.5 + Math.sin(elapsed * 4.6 + b.phaseOffset) * 0.08;

                // Coleta magnética do Osso Branco: desaparece com partículas + som específico!
                if (
                  (b.attracting &&
                    Math.abs(playerState.x - b.x) < 0.75 &&
                    Math.abs(b.z) < 0.95) ||
                  (Math.abs(playerState.x - b.x) < 1.25 &&
                    Math.abs(b.z) < 1.45 &&
                    playerState.y < 1.6)
                ) {
                  const bx = b.x;
                  const bz = b.z;
                  eraseWhiteBone(b);
                  registerSequentialPickup();
                  sound.playBoneMagnetCollect();
                  leadCaramelo?.triggerBonePuff();
                  triggerCustomColorBurst(bx, 0.56, bz, 0xfefce8, 0xfde047, 12);
                  bonesCollectedRun += 1;
                  carameloStamina = Math.min(100, carameloStamina + 7);
                  chasePressure = Math.min(1, chasePressure + 0.06);
                  playerState = {
                    ...playerState,
                    coins: playerState.coins + 1,
                    score: playerState.score + 85 * Math.max(playerState.combo, pickupComboCount),
                  };
                  onBoneCollectedRef.current?.(
                    difficultyRef.current === 'infinite' ? 10 : 40,
                    'bone',
                  );
                  emitHud(true);
                }
              }

              meatSpawnTimer -= simDt;
              if (meatSpawnTimer <= 0) {
                spawnStreetRedMeat();
                meatSpawnTimer = 9.2 + Math.random() * 4.5;
              }

              for (let i = 0; i < redMeatPool.length; i++) {
                const m = redMeatPool[i];
                if (!m.inUse) continue;
                m.z += moveZ;
                if (m.z > 4.2) {
                  eraseRedMeat(m);
                  continue;
                }

                m.root.position.set(m.x, 0, m.z);
                m.root.rotation.x = 0;
                m.root.visible = m.z >= maxVisibleVehicleZ && inspectedId === null;

                m.spinVisual.rotation.y = elapsed * 2.2 + m.phaseOffset;
                m.spinVisual.position.y =
                  0.55 + Math.sin(elapsed * 4.0 + m.phaseOffset) * 0.09;

                // Coleta da Carne Vermelha: Estamina 100% + Forte Aumento Temporário de Velocidade!
                if (
                  Math.abs(playerState.x - m.x) < 1.32 &&
                  Math.abs(m.z) < 1.5 &&
                  playerState.y < 1.65
                ) {
                  const mx = m.x;
                  const mz = m.z;
                  eraseRedMeat(m);
                  registerSequentialPickup();
                  carameloStamina = 100;
                  meatBoostTimer = 4.2;
                  chasePressure = Math.min(1, chasePressure + 0.36);
                  sound.playMeatPowerup();
                  triggerCustomColorBurst(mx, 0.62, mz, 0xdc2626, 0xfde047, 16);
                  cameraTrauma = Math.max(cameraTrauma, 0.28);
                  playerState = {
                    ...playerState,
                    coins: playerState.coins + 2,
                    score: playerState.score + 220 * Math.max(playerState.combo, pickupComboCount),
                  };
                  onBoneCollectedRef.current?.(
                    difficultyRef.current === 'infinite' ? 50 : 90,
                    'meat',
                  );
                  emitHud(true);
                }
              }
            }

            updateCashPickupBurst(simDt);
            updateMagnetTrails(simDt);
            clearHeadBanknotes();

            // Ímã 3D Cartoon Raro (succiona moedas/ossos por 9s em ambos os modos, espaçado para não aparecer toda hora!)
            if (isActivelyRunning && !isIntroCutscene && specialEndSequence === 'none') {
              magnetSpawnTimer -= simDt;
              if (magnetSpawnTimer <= 0) {
                const freeMag = magnetPickupPool.find((m) => !m.inUse);
                if (freeMag) {
                  const chosenLane = ALL_LANES[Math.floor(Math.random() * ALL_LANES.length)];
                  const spawnZ = -88 - Math.random() * 18;
                  const blocked = isTrafficBlockingLane(
                    chosenLane,
                    spawnZ - 12.0,
                    spawnZ + 12.0,
                  );
                  if (!blocked) {
                    freeMag.lane = chosenLane;
                    freeMag.x = laneToX(chosenLane);
                    freeMag.z = spawnZ;
                    freeMag.root.position.set(freeMag.x, 0, freeMag.z);
                    attachMagnetPickup(freeMag);
                    magnetSpawnTimer = 26.0 + Math.random() * 14.0;
                  } else {
                    magnetSpawnTimer = 3.5;
                  }
                } else {
                  magnetSpawnTimer = 26.0 + Math.random() * 14.0;
                }
              }
            }

            for (let i = 0; i < magnetPickupPool.length; i++) {
              const mag = magnetPickupPool[i];
              if (!mag.inUse) continue;
              mag.z += moveZ;
              if (mag.z > 4.2) {
                eraseMagnetPickup(mag);
                continue;
              }
              const surf = sampleRoadSurfaceTransform(mag.z);
              mag.root.position.set(mag.x + surf.xOffset, surf.yOffset, mag.z);
              mag.root.visible = mag.z >= maxVisibleVehicleZ && inspectedId === null;
              mag.spinVisual.rotation.y += 3.1 * simDt;
              mag.spinVisual.position.y =
                0.74 + Math.sin(elapsed * 4.5 + mag.phaseOffset) * 0.1;

              if (
                Math.abs(playerState.x - mag.x) < 0.94 &&
                Math.abs(mag.z) < 1.1 &&
                playerState.y < 1.55
              ) {
                const mx = mag.x;
                const mz = mag.z;
                eraseMagnetPickup(mag);
                magnetBuffTimer = Math.max(magnetBuffTimer, MAGNET_BUFF_DURATION);
                activeMagnetMaxDuration =
                  magnetBuffTimer > MAGNET_BUFF_DURATION ? STORE_POWER_DURATION : MAGNET_BUFF_DURATION;
                magnetPickupNonce += 1;
                sound.playMagnetPickup();
                triggerCustomColorBurst(mx, 0.78, mz, 0x38bdf8, 0xfde047, 14);
                playerState = {
                  ...playerState,
                  score: playerState.score + 300,
                };
                emitHud(true);
              }
            }

            if (magnetBuffTimer > 0 && isActivelyRunning && inspectedId === null) {
              const pSurf = sampleRoadSurfaceTransform(0);
              magnetAuraGroup.visible = true;
              magnetAuraGroup.position.set(
                playerState.x + pSurf.xOffset,
                0.08 + pSurf.yOffset + playerState.y,
                0.05
              );
              magnetAuraUniforms.uTime.value = elapsed;
              magnetAuraUniforms.uIntensity.value = THREE.MathUtils.clamp(0.65 + magnetBuffTimer * 0.14, 0.55, 1.0);
              const auraPulse = 1.0 + Math.sin(elapsed * 8.5) * 0.055;
              magnetAuraGroup.scale.setScalar(auraPulse);
              magnetBubbleMesh.rotation.y = elapsed * 1.45;
              magnetRippleMesh.rotation.y = -elapsed * 2.2;
            } else {
              magnetAuraGroup.visible = false;
            }

            // BRASIL WORLD: obstáculos, veículos, animais e eventos especiais do mapa regional
            if (brasilWorld && inspectedId === null) {
              const canHitBr = !inBrawlFinale && !isPlayerPowerProtected && !devGodModeRef.current;
              const brEvents = brasilWorld.update(simDt, moveZ, playerState, elapsed, canHitBr);
              for (let bi = 0; bi < brEvents.length; bi++) {
                const be = brEvents[bi];
                if (be.type === 'hit') {
                  vehicleHitsTaken += 1;
                  damageScreenFlashNonce += 1;
                  const nextHpBr = be.fatal ? 0 : Math.max(0, playerState.hp - be.dmg);
                  if (nextHpBr <= 0) {
                    if (tryConsumeAutoRevive()) continue;
                    playerState = { ...playerState, hp: 0 };
                    specialEndSequence = isMotoMode ? 'motoboy_backfall' : 'caramelo_flop';
                    specialEndClock = 0;
                    specialEndReason = be.reason;
                    cameraTrauma = 1.25;
                    clearBikeParticles();
                    if (isMotoMode) sound.playMotoboyFunnyScream();
                    else sound.playCarameloComicalDefeat();
                    sound.setGameOverMuffledVolume();
                    emitHud(true);
                    break;
                  } else {
                    riderDamageFlashTimer = 0.72;
                    triggerSequentialComboBreak();
                    playerState = { ...playerState, hp: nextHpBr, combo: 1, invulnerableTimer: 1.5 };
                    cameraTrauma = Math.max(cameraTrauma, 0.7);
                    sound.playStumble();
                    emitHud(true);
                  }
                } else if (be.type === 'splash') {
                  emitDirectionalWaterSplash(playerState.x, 0.45, -0.4, effectiveGroundSpeed * 0.4, 0, 12);
                  sound.playSplash();
                  cameraTrauma = Math.max(cameraTrauma, 0.28);
                  onWaterJetSplashRef.current?.(0.6 * be.intensity);
                  if (be.intensity >= 1.1) {
                    mudSplashBurstTimer = 1.4;
                    carameloMudLevel = Math.min(0.92, carameloMudLevel + 0.26);
                    emitMudClump(playerState.x, 0.2, 0.35, effectiveGroundSpeed, steerVelocityX, 14);
                  } else {
                    carameloMudLevel = Math.max(mapId === 'amazonia' ? 0.14 : 0, carameloMudLevel - 0.16);
                  }
                } else if (be.type === 'bonus') {
                  playerState = { ...playerState, score: playerState.score + be.score };
                  triggerCustomColorBurst(playerState.x, 1.4, 0, 0xfde047, 0x22c55e, 12);
                  emitHud(true);
                } else if (be.type === 'sfx') {
                  brasilAmbience.sfx(be.name, be.pan ?? 0, be.gain ?? 1);
                } else if (be.type === 'trauma') {
                  cameraTrauma = Math.max(cameraTrauma, be.amount);
                } else if (be.type === 'bounce') {
                  if (isMotoMode) sound.playMotoJumpSfx();
                  else sound.playWhoosh();
                  triggerCustomColorBurst(playerState.x, 0.55, 0, be.color ?? 0xf6eed6, 0xfde047, 10);
                  cameraTrauma = Math.max(cameraTrauma, 0.16);
                } else if (be.type === 'slow') {
                  brasilSlowFactor = Math.min(brasilSlowFactor, be.factor);
                  brasilSlowTimer = Math.max(brasilSlowTimer, be.duration);
                  if (be.factor <= 0.78) {
                    mudSplashBurstTimer = Math.max(mudSplashBurstTimer, 1.65);
                    carameloMudLevel = Math.min(0.92, carameloMudLevel + 0.28);
                  }
                } else if (be.type === 'knock') {
                  triggerCustomColorBurst(be.x, be.y, be.z, be.color ?? 0xf59e0b, 0xffffff, 10);
                } else if (be.type === 'leaf_ambush') {
                  triggerLeafAmbushWithLizard(be.intensity);
                }
              }
            }

            // Spawn, Animação e Colisão das Tampas de Bueiro Explosivas (! Vermelho -> Tampa Voa -> Jato de Água Cinematográfico!)
            if (playerState.invulnerableTimer > 0) {
              playerState.invulnerableTimer = Math.max(0, playerState.invulnerableTimer - simDt);
            }

            manholeSpawnTimer -= simDt;
            if (manholeSpawnTimer <= 0) {
              if (!isBrasil) spawnStreetManholeHazard();
              const diffInterval =
                difficultyRef.current === 'extreme'
                  ? 3.2
                  : difficultyRef.current === 'hard'
                  ? 3.8
                  : difficultyRef.current === 'medium'
                  ? 4.8
                  : 6.0;
              manholeSpawnTimer = diffInterval + Math.random() * 2.2;
            }

            for (let i = 0; i < manholePool.length; i++) {
              const mh = manholePool[i];
              if (!mh.inUse) continue;
              mh.z += moveZ;

              if (mh.z > 5.0) {
                eraseManhole(mh);
                continue;
              }

              const mhSurf = sampleRoadSurfaceTransform(mh.z);
              const mhRoadY = mhSurf.yOffset;
              mh.rig.root.position.set(mh.x, 0, mh.z);
              mh.rig.root.rotation.x = 0;
              mh.rig.root.visible = mh.z >= maxVisibleVehicleZ && inspectedId === null;

              // Quando o motoboy/Caramelo chega perto (z >= -25m), a tampa explode voando e o jato de água/lava estoura!
              if (!mh.erupted && mh.z >= -25.0) {
                mh.erupted = true;
                mh.eruptAge = 0;
                mh.rig.exclamationGroup.visible = false;
                mh.rig.geyserGroup.visible = true;
                mh.lidVx = (mh.lane === 0 ? (Math.random() < 0.5 ? -1 : 1) : -mh.lane) * 2.6;
                mh.lidVy = 11.8;
                mh.lidVz = -1.8;
                mh.lidSpinX = 11.5;
                mh.lidSpinZ = -9.2;
                if (isInferno) {
                  sound.playLavaEruptionSfx();
                } else {
                  sound.playWaterGeyserBurst();
                }
                emitDirectionalWaterSplash(
                  mh.x,
                  mhRoadY + 0.45,
                  mh.z,
                  effectiveGroundSpeed * 0.4,
                  0,
                  14
                );
              }

              if (!mh.erupted) {
                // Pulso urgente do Ponto de Exclamação Vermelho (!) + Anel de Perigo no Asfalto
                const warnPulse = 1 + Math.sin(elapsed * 11.0 + i) * 0.18;
                mh.rig.exclamationGroup.position.y =
                  1.48 + Math.abs(Math.sin(elapsed * 7.5 + i)) * 0.34;
                mh.rig.exclamationGroup.scale.setScalar(warnPulse);
                mh.rig.exclamationGroup.rotation.y = Math.sin(elapsed * 4.5 + i) * 0.35;
                mh.rig.warningRing.scale.setScalar(0.95 + Math.sin(elapsed * 9.5) * 0.12);
              } else {
                mh.eruptAge += simDt;

                // 1) Física da tampa de ferro voando e girando pelos ares!
                if (mh.lidY > -1.5) {
                  mh.lidVy -= 24.0 * simDt;
                  mh.lidX += mh.lidVx * simDt;
                  mh.lidY += mh.lidVy * simDt;
                  mh.lidZ += mh.lidVz * simDt;
                  mh.rig.lidGroup.position.set(mh.lidX, Math.max(0.04, mh.lidY), mh.lidZ);
                  mh.rig.lidGroup.rotation.x += mh.lidSpinX * simDt;
                  mh.rig.lidGroup.rotation.z += mh.lidSpinZ * simDt;
                }

                // 2) Jato de Água Cartoon/HQ 100% 3D Animado com coluna turbilhonante, espuma viva e 28 gotas de água voando pelos ares!
                const rise = Math.min(1, mh.eruptAge * 7.5);
                const jetHeight = (4.25 + Math.sin(elapsed * 18.0 + i) * 0.38) * rise;
                const jetWidth = 1.12 + Math.cos(elapsed * 20.0 + i) * 0.14;
                mh.rig.coreColumn.scale.set(jetWidth, Math.max(0.1, jetHeight), jetWidth);
                mh.rig.coreColumn.rotation.y = elapsed * 2.6 + i * 0.7;
                mh.rig.coreColumn.rotation.z = Math.cos(elapsed * 12.0 + i) * 0.045;

                mh.rig.foamCrown.position.y = jetHeight * 0.92;
                const crownScale = (1.06 + Math.sin(elapsed * 18.0 + i) * 0.19) * rise;
                mh.rig.foamCrown.scale.setScalar(Math.max(0.05, crownScale));
                mh.rig.foamCrown.rotation.y = -elapsed * 4.4;
                mh.rig.foamCrown.rotation.z = Math.sin(elapsed * 15.0 + i) * 0.12;

                const ringSplash = (0.98 + Math.sin(elapsed * 16.0 + i) * 0.11) * rise;
                mh.rig.baseSplashRing.scale.setScalar(Math.max(0.2, ringSplash));
                mh.rig.baseSplashRing.rotation.y = elapsed * 1.8;

                // Emite gotas 3D translúcidas continuamente voando do jato de água
                if (mh.z > -38.0 && mh.z < 4.0 && Math.random() < Math.min(0.95, simDt * 45.0)) {
                  emitDirectionalWaterSplash(
                    mh.x,
                    mhRoadY + jetHeight * (0.45 + Math.random() * 0.45),
                    mh.z,
                    effectiveGroundSpeed * 0.36,
                    steerVelocityX * 0.35 + (Math.random() - 0.5) * 3.2,
                    4
                  );
                }

                // Respingo na lente (água ou lava + desfoque temporário na tela) dispara ao atravessar ou pular sobre o jato ativo
                const isLensSplashZone = shouldTriggerManholeLensSplash(
                  playerState.x,
                  playerState.y,
                  mh.x,
                  mh.z
                );
                if (
                  !mh.splashedLens &&
                  isLensSplashZone &&
                  !inBrawlFinale &&
                  !isHeliCarryingNow
                ) {
                  mh.splashedLens = true;
                  emitDirectionalWaterSplash(
                    mh.x,
                    mhRoadY + 1.25,
                    mh.z,
                    effectiveGroundSpeed,
                    steerVelocityX,
                    10
                  );
                  cameraTrauma = Math.max(cameraTrauma, 0.48);
                  if (isInferno) {
                    sound.playLavaEruptionSfx();
                  } else {
                    sound.playSplash();
                  }
                  onWaterJetSplashRef.current?.(1.0);
                }

                const dropMeta = mh.rig.sideDropletMeta;
                const dropCount = dropMeta.length;
                for (let d = 0; d < dropCount; d++) {
                  const dm = dropMeta[d];
                  const dropPhase = (mh.eruptAge * dm.speedMult + dm.phaseSeed) % 1.0;
                  const angle = (d / dropCount) * Math.PI * 2 + elapsed * 0.65;
                  const sideRadius = 0.22 + dropPhase * dm.radialSpread * 1.35;
                  const launchTopY = jetHeight * dm.heightMult;
                  const arcY =
                    0.35 +
                    launchTopY * Math.sin(dropPhase * Math.PI * 0.88) +
                    dropPhase * 1.45 -
                    dropPhase * dropPhase * 2.65;
                  const dScale = dm.baseSizeMult * (1.15 - dropPhase * 0.42) * rise;
                  const sx = Math.max(0.05, dScale * 0.94);
                  const sy = Math.max(0.06, dScale * (1.05 + dropPhase * 0.42));
                  const sz = Math.max(0.05, dScale * 0.94);

                  _manholeDropDummy.position.set(
                    Math.cos(angle) * sideRadius,
                    Math.max(0.08, arcY),
                    Math.sin(angle) * sideRadius * 0.88,
                  );
                  _manholeDropDummy.rotation.set(
                    Math.sin(angle) * (0.35 + dropPhase * 1.25),
                    0,
                    -Math.cos(angle) * (0.35 + dropPhase * 1.65),
                  );
                  _manholeDropDummy.scale.set(sx, sy, sz);
                  _manholeDropDummy.updateMatrix();
                  mh.rig.sideDropletInst.setMatrixAt(d, _manholeDropDummy.matrix);

                  _manholeDropDummy.scale.set(sx * 1.26, sy * 1.26, sz * 1.26);
                  _manholeDropDummy.updateMatrix();
                  mh.rig.sideDropletOutlineInst.setMatrixAt(d, _manholeDropDummy.matrix);

                  _manholeDropDummy.scale.set(sx, sy, sz);
                  _manholeDropDummy.updateMatrix();
                  _manholeSpecMatTmp.multiplyMatrices(_manholeDropDummy.matrix, _manholeSpecLocalMat);
                  mh.rig.sideDropletSpecInst.setMatrixAt(d, _manholeSpecMatTmp);
                }
                mh.rig.sideDropletInst.instanceMatrix.needsUpdate = true;
                mh.rig.sideDropletOutlineInst.instanceMatrix.needsUpdate = true;
                mh.rig.sideDropletSpecInst.instanceMatrix.needsUpdate = true;

                // 3) Dano preciso ao passar BEM EM CIMA da coluna central do bueiro estourado (Modo Caramelo e Modo Motoboy)
                if (
                  !inBrawlFinale &&
                  !isPlayerPowerProtected &&
                  !devGodModeRef.current &&
                  !mh.damagedPlayer &&
                  playerState.invulnerableTimer <= 0 &&
                  isDirectManholeJetCollision(playerState.x, playerState.y, mh.x, mh.z)
                ) {
                  mh.damagedPlayer = true;
                  vehicleHitsTaken += 1;
                  const lavaOrWaterDmg = isInferno
                    ? Math.max(1, Math.ceil(playerState.maxHp / 2))
                    : 1;
                  const nextHp = Math.max(0, playerState.hp - lavaOrWaterDmg);
                  damageScreenFlashNonce += 1;
                  if (nextHp <= 0) {
                    if (tryConsumeAutoRevive()) {
                      break;
                    }
                    // Item 7: Derrota Cômica Específica por Modo (Motoboy cai de costas vs Caramelo flop)
                    playerState = { ...playerState, hp: 0 };
                    specialEndSequence = isMotoMode ? 'motoboy_backfall' : 'caramelo_flop';
                    specialEndClock = 0;
                    specialEndReason = isInferno
                      ? 'Atingido pela Erupção de Lava Infernal!'
                      : 'Bueiro Estourado na Pista';
                    cameraTrauma = 1.25;
                    clearBikeParticles();
                    if (isInferno) {
                      sound.playLavaEruptionSfx();
                    } else {
                      sound.playSplash();
                    }
                    if (isMotoMode) {
                      sound.playMotoboyFunnyScream();
                    } else {
                      sound.playCarameloComicalDefeat();
                    }
                    sound.setGameOverMuffledVolume();
                    emitHud(true);
                    break;
                  } else {
                    riderDamageFlashTimer = 0.72;
                    triggerSequentialComboBreak();
                    playerState = {
                      ...playerState,
                      hp: nextHp,
                      combo: 1,
                      invulnerableTimer: 1.5,
                    };
                    cameraTrauma = Math.max(cameraTrauma, isInferno ? 0.96 : 0.72);
                    if (isInferno) {
                      sound.playLavaEruptionSfx();
                    } else {
                      sound.playSplash();
                    }
                    sound.playStumble();
                    emitHud(true);
                  }
                }
              }
            }

            updateWaterSplashParticles(simDt);
            updateMudSplashParticles(simDt);
            if (mudSplashBurstTimer > 0) {
              mudSplashBurstTimer = Math.max(0, mudSplashBurstTimer - simDt);
            }
            const isOnAmazonMud = mapId === 'amazonia' || mapId === 'pantanal';
            if (isActivelyRunning && inspectedId === null) {
              if (mapId === 'amazonia') {
                carameloMudLevel = Math.min(0.86, carameloMudLevel + simDt * 0.045);
              } else if (mudSplashBurstTimer <= 0) {
                carameloMudLevel = Math.max(0, carameloMudLevel - simDt * 0.05);
              }
              const motoXNow = isMotoMode ? playerState.x : aiMotoX;
              const motoYNow = isMotoMode ? playerState.y : 0;
              if (motoYNow <= 0.06 && (isOnAmazonMud || mudSplashBurstTimer > 0)) {
                const mudRate = mudSplashBurstTimer > 0 ? 44 : mapId === 'amazonia' ? 18 : 0;
                if (mudRate > 0) {
                  mudEmitAcc += mudRate * simDt;
                  while (mudEmitAcc >= 1) {
                    mudEmitAcc -= 1;
                    emitMudClump(motoXNow + (Math.random() - 0.5) * 0.12, 0.16, 0.68, effectiveGroundSpeed, steerVelocityX, 1);
                    if (Math.random() < 0.35) {
                      emitMudClump(motoXNow + (Math.random() - 0.5) * 0.12, 0.14, -0.45, effectiveGroundSpeed * 0.7, steerVelocityX, 1);
                    }
                  }
                }
              }
            }
            leadCaramelo?.setMudLevel?.(carameloMudLevel);
            mudSplashInstanced.visible = inspectedId === null;
            updateGroundFireScorches(simDt, moveZ, elapsed);

            // Spawn e Simulação dos Veículos na CONTRAMÃO: respeita a pausa da cutscene e o intervalo de fôlego inicial em TODOS os modos
            if (!isIntroCutscene) {
              trafficSpawnTimer -= simDt;
              if (trafficSpawnTimer <= 0) {
                if (isBrasil) trafficSpawnTimer = 9999;
                else spawnOncomingTrafficWave();
              }
            }

            let targetHeadlightGlare = 0;

            for (let i = 0; i < trafficPool.length; i++) {
              const veh = trafficPool[i];
              if (!veh.inUse) continue;

              // =========================================================================
              // ITEM 8: INTELIGÊNCIA DOS VEÍCULOS (MODOS MÉDIO E DIFÍCIL) +
              // SISTEMA DE PREVENÇÃO DE COLISÕES ENTRE VEÍCULOS
              // =========================================================================
              const activeDiff = difficultyRef.current;
              const vData = veh.root.userData as {
                targetLane?: LaneIndex;
                dodgeCooldown?: number;
                steerYaw?: number;
                steerRoll?: number;
              };
              if (vData.targetLane === undefined) {
                vData.targetLane = veh.lane;
              }
              vData.dodgeCooldown = Math.max(0, (vData.dodgeCooldown || 0) - simDt);

              // Verifica se há outro veículo à frente na mesma faixa (lembrando que os carros da contramão avançam para +Z!)
              let vehicleAheadInSameCorridor: PooledTrafficVehicle | null = null;
              let minAheadGapZ = Infinity;
              for (let j = 0; j < trafficPool.length; j++) {
                if (i === j) continue;
                const other = trafficPool[j];
                if (!other.inUse) continue;
                const latDist = Math.abs(other.x - veh.x);
                const minLatClearance = veh.halfWidth + other.halfWidth + 0.55;
                if (latDist < minLatClearance && other.z > veh.z) {
                  const gapZ = other.z - veh.z - (veh.halfLength + other.halfLength);
                  if (gapZ < minAheadGapZ) {
                    minAheadGapZ = gapZ;
                    vehicleAheadInSameCorridor = other;
                  }
                }
              }

              // Verifica também se há bueiro prestes a estourar na trajetória imediata do veículo
              let manholeAheadInLane = false;
              for (let m = 0; m < manholePool.length; m++) {
                const mh = manholePool[m];
                if (
                  mh.inUse &&
                  Math.abs(mh.x - veh.x) < veh.halfWidth + 0.75 &&
                  mh.z > veh.z &&
                  mh.z - veh.z < veh.halfLength + 16.0
                ) {
                  manholeAheadInLane = true;
                  break;
                }
              }

              const canUseSmartDodge =
                (activeDiff === 'medium' || activeDiff === 'hard' || activeDiff === 'extreme') &&
                !isIntroCutscene &&
                veh !== tutorialCarRef &&
                veh.z > -78.0 &&
                veh.z < -18.0;

              const wantsLaneChange =
                canUseSmartDodge &&
                vData.dodgeCooldown <= 0 &&
                (manholeAheadInLane ||
                  (vehicleAheadInSameCorridor !== null && minAheadGapZ < 14.0) ||
                  ((activeDiff === 'hard' || activeDiff === 'extreme') &&
                    veh.def.kind === 'car' &&
                    veh.z > -56.0 &&
                    veh.z < -28.0 &&
                    Math.abs(playerState.x - veh.x) > 2.2 &&
                    Math.random() < simDt * 0.55));

              if (wantsLaneChange) {
                const curLane = vData.targetLane ?? veh.lane;
                const adjLanes =
                  curLane === 0 ? (Math.random() < 0.5 ? _adjCenterA : _adjCenterB) : _adjEdge;

                for (let aIdx = 0; aIdx < adjLanes.length; aIdx++) {
                  const candLane = adjLanes[aIdx];
                  const candX = laneToX(candLane);
                  let corridorSafe = true;

                  // 1) Verifica distância lateral e longitudinal + previsão de trajetória contra TODOS os outros veículos
                  for (let j = 0; j < trafficPool.length; j++) {
                    if (i === j) continue;
                    const other = trafficPool[j];
                    if (!other.inUse) continue;
                    const otherTargetX = laneToX(
                      (other.root.userData?.targetLane as LaneIndex | undefined) ?? other.lane,
                    );
                    const latOverlapNow =
                      Math.abs(other.x - candX) < veh.halfWidth + other.halfWidth + 0.95;
                    const latOverlapTarget =
                      Math.abs(otherTargetX - candX) < veh.halfWidth + other.halfWidth + 0.95;
                    if (latOverlapNow || latOverlapTarget) {
                      const zDiffNow = Math.abs(other.z - veh.z);
                      const zDiffPred = Math.abs(
                        other.z + other.speedMs * 1.1 - (veh.z + veh.speedMs * 1.1),
                      );
                      const safeLongitudinal = veh.halfLength + other.halfLength + 9.5;
                      if (zDiffNow < safeLongitudinal || zDiffPred < safeLongitudinal) {
                        corridorSafe = false;
                        break;
                      }
                    }
                  }

                  // 2) Verifica se não há bueiro na faixa candidata
                  if (corridorSafe) {
                    for (let m = 0; m < manholePool.length; m++) {
                      const mh = manholePool[m];
                      if (
                        mh.inUse &&
                        Math.abs(mh.x - candX) < veh.halfWidth + 0.85 &&
                        Math.abs(mh.z - veh.z) < veh.halfLength + 11.0
                      ) {
                        corridorSafe = false;
                        break;
                      }
                    }
                  }

                  // 3) Garante que as 3 faixas nunca fiquem fechadas simultaneamente na mesma faixa de Z
                  if (corridorSafe) {
                    _trafficOccupiedLanes.clear();
                    _trafficOccupiedLanes.add(candLane);
                    for (let j = 0; j < trafficPool.length; j++) {
                      if (i === j) continue;
                      const other = trafficPool[j];
                      if (other.inUse && Math.abs(other.z - veh.z) < 16.0) {
                        _trafficOccupiedLanes.add(other.lane);
                      }
                    }
                    if (_trafficOccupiedLanes.size >= 3) {
                      corridorSafe = false;
                    }
                  }

                  if (corridorSafe) {
                    vData.targetLane = candLane;
                    veh.lane = candLane;
                    vData.dodgeCooldown = activeDiff === 'hard' ? 3.8 : 5.2;
                    break;
                  }
                }
              }

              // Caso exista veículo à frente na mesma faixa e não haja espaço lateral livre: reduz a velocidade e aguarda sem jamais colidir!
              if (vehicleAheadInSameCorridor && minAheadGapZ < 8.5) {
                veh.speedMs = THREE.MathUtils.lerp(
                  veh.speedMs,
                  Math.min(veh.speedMs, vehicleAheadInSameCorridor.speedMs * 0.9),
                  Math.min(1, 10.0 * simDt),
                );
              }

              // Movimento lateral suave e natural durante o desvio
              const targetLaneX = laneToX(vData.targetLane ?? veh.lane);
              const lateralErr = targetLaneX - veh.x;
              if (Math.abs(lateralErr) > 0.005) {
                const dodgeSpeed = activeDiff === 'hard' ? 5.2 : 4.2;
                const stepLat = THREE.MathUtils.clamp(
                  lateralErr * dodgeSpeed * simDt,
                  -3.8 * simDt,
                  3.8 * simDt,
                );
                veh.x += stepLat;
                const latVelNorm = THREE.MathUtils.clamp(lateralErr * 0.45, -1, 1);
                vData.steerYaw = THREE.MathUtils.lerp(
                  vData.steerYaw || 0,
                  latVelNorm * 0.14,
                  Math.min(1, 12.0 * simDt),
                );
                vData.steerRoll = THREE.MathUtils.lerp(
                  vData.steerRoll || 0,
                  -latVelNorm * 0.045,
                  Math.min(1, 12.0 * simDt),
                );
              } else {
                veh.x = targetLaneX;
                vData.steerYaw = THREE.MathUtils.lerp(vData.steerYaw || 0, 0, Math.min(1, 10.0 * simDt));
                vData.steerRoll = THREE.MathUtils.lerp(vData.steerRoll || 0, 0, Math.min(1, 10.0 * simDt));
              }

              // Veículo vem de frente na contramão (+Z) somando velocidade dele com a da moto/Caramelo!
              // Durante a cutscene de entrada, segura o avanço perto do jogador (especialmente no Hardcore)!
              const introSlowFactor =
                isInferno && isIntroCutscene && veh.z > -72.0
                  ? 0.04
                  : isIntroCutscene && veh.z > -26.0
                  ? Math.max(0.08, 1.0 - THREE.MathUtils.smoothstep(veh.z, -26.0, -18.5))
                  : 1.0;
              const closingSpeed = (effectiveGroundSpeed + veh.speedMs) * introSlowFactor;
              veh.z += closingSpeed * simDt;

              // Impede sobreposição longitudinal absoluta se um veículo alcançar outro à frente
              if (vehicleAheadInSameCorridor) {
                const maxAllowedZ =
                  vehicleAheadInSameCorridor.z -
                  (veh.halfLength + vehicleAheadInSameCorridor.halfLength + 2.2);
                if (veh.z > maxAllowedZ) {
                  veh.z = maxAllowedZ;
                  veh.speedMs = Math.min(veh.speedMs, vehicleAheadInSameCorridor.speedMs * 0.95);
                }
              }

              // Apaga e remove imediatamente da cena (scene.remove) assim que passa da câmera!
              if (veh.z - veh.halfLength > 4.65) {
                vData.targetLane = undefined;
                vData.dodgeCooldown = 0;
                vData.steerYaw = 0;
                vData.steerRoll = 0;
                eraseVehicleFromScene(veh);
                continue;
              }

              const surf = sampleRoadSurfaceTransform(veh.z);
              veh.root.position.set(veh.x + surf.xOffset, surf.yOffset, veh.z);
              veh.root.rotation.set(
                surf.pitchX,
                surf.yawY + (vData.steerYaw || 0),
                vData.steerRoll || 0,
              );
              const distAhead = Math.max(0, -veh.z);
              veh.setVehicleLod(distAhead <= 54 ? 0 : distAhead <= 98 ? 1 : 2);
              veh.contactShadow.visible = showContactShadows;
              veh.root.visible = veh.z >= maxVisibleVehicleZ && inspectedId === null;
              veh.spinWheels(simDt, veh.speedMs);

              // Faróis realistas se ligando conforme o carro se aproxima + fade-out suave ao passar da câmera!
              const beamFadeIn = THREE.MathUtils.smoothstep(veh.z, -92.0, -34.0);
              const beamFadeOut = 1.0 - THREE.MathUtils.smoothstep(veh.z, -5.6, 1.4);
              const envLightBoost = 0.62 + currentNightMix * 0.38;
              veh.setHeadlightIntensity(beamFadeIn * beamFadeOut * envLightBoost);

              // Buzina de alerta quando o carro/ônibus se aproxima na mesma faixa (desativada no Modo Extremo: Inferno!)
              const dx = Math.abs(playerState.x - veh.x);
              if (!isIntroCutscene && dx < 1.08 && veh.z > -38.0 && veh.z < -1.2) {
                const glareApproach = THREE.MathUtils.smoothstep(veh.z, -38.0, -5.0);
                const glarePassFade = 1.0 - THREE.MathUtils.smoothstep(veh.z, -3.2, -0.8);
                const laneAlign = THREE.MathUtils.clamp(1.0 - dx / 1.08, 0, 1);
                targetHeadlightGlare = Math.max(
                  targetHeadlightGlare,
                  glareApproach * glarePassFade * laneAlign
                );
              }
              if (
                !isInferno &&
                difficultyRef.current !== 'extreme' &&
                !veh.honked &&
                veh.z > -36.0 &&
                veh.z < -11.5 &&
                dx < 1.35
              ) {
                veh.honked = true;
                sound.playVehicleHonk(veh.def.kind === 'bus', 0.28);
              }

              // Checagem de Colisão Frontal / Lateral (com desvio anti-travamento lateral para o Caramelo!)
              const dz = Math.abs(veh.z);
              const playerHalfW = isMotoMode ? 0.36 : 0.28;
              const playerHalfL = isMotoMode ? 0.76 : 0.5;
              if (
                !inBrawlFinale &&
                dx < playerHalfW + veh.halfWidth * 0.82 &&
                dz < playerHalfL + veh.halfLength * 0.88 &&
                playerState.y < veh.height * 0.85
              ) {
                if (devGodModeRef.current || isPlayerPowerProtected || playerState.invulnerableTimer > 0) {
                  continue;
                }

                // Evita que o Caramelo fique preso na lateral de um veículo ao trocar de faixa!
                if (
                  !isMotoMode &&
                  dz < veh.halfLength * 0.7 &&
                  Math.abs(prevPosX - veh.x) >= playerHalfW + veh.halfWidth * 0.75
                ) {
                  const safeSign = prevPosX >= veh.x ? 1 : -1;
                  const safeLane: LaneIndex = prevPosX < -1.1 ? -1 : prevPosX > 1.1 ? 1 : 0;
                  playerState = {
                    ...playerState,
                    x: veh.x + safeSign * (veh.halfWidth + 0.56),
                    lane: safeLane,
                  };
                  cameraTrauma = Math.max(cameraTrauma, 0.24);
                  sound.playStumble();
                  continue;
                }

                vehicleHitsTaken += 1;
                const activeDiff = difficultyRef.current;

                // Sistema Unificado de Dano ao bater nos veículos (Moto: 1/2/3/Morte completa no Hardcore | Caramelo: 1/3/Morte):
                const vehDamageHearts = getVehicleCollisionDamage(
                  isMotoMode ? 'moto' : 'caramelo',
                  activeDiff,
                  playerState.maxHp,
                );
                const nextHp = Math.max(0, playerState.hp - vehDamageHearts);
                damageScreenFlashNonce += 1;
                if (nextHp > 0) {
                  const safePushSign = playerState.x >= veh.x ? 1 : -1;
                  const pushedX = THREE.MathUtils.clamp(
                    veh.x + safePushSign * (veh.halfWidth + 0.72),
                    -4.82,
                    4.82,
                  );
                  const safeLane: LaneIndex = pushedX < -1.1 ? -1 : pushedX > 1.1 ? 1 : 0;
                  triggerSequentialComboBreak();
                  playerState = {
                    ...playerState,
                    x: pushedX,
                    lane: safeLane,
                    hp: nextHp,
                    combo: 1,
                    invulnerableTimer: 1.85,
                  };
                  cameraTrauma = Math.max(cameraTrauma, 0.96);
                  if (isMotoMode) {
                    riderDamageFlashTimer = 0.85;
                    forkDipVel = -3.4;
                  } else {
                    sound.playBark();
                  }
                  sound.playCrash();
                  sound.playStumble();
                  triggerCustomColorBurst(
                    playerState.x,
                    Math.max(0.68, playerState.y + 0.58),
                    0.25,
                    0xfef08a,
                    0xef4444,
                    18,
                  );
                  emitHud(true);
                  continue;
                }

                // Item 7: Batidas fatais de carro (com Segunda Chance automática se tiver estoque!)
                if (tryConsumeAutoRevive()) {
                  break;
                }
                isCrashing = true;
                crashTimer = CRASH_SEQUENCE_DURATION;
                activeCrashReason = veh.def.displayName;
                playerState = { ...playerState, hp: 0 };
                cameraTrauma = 1.45;
                if (playerMotoInstance) {
                  playerMotoInstance.root.visible = false;
                }
                if (leadCaramelo) {
                  leadCaramelo.root.visible = false;
                }
                clearBikeParticles();
                veh.root.rotation.z = THREE.MathUtils.clamp(
                  (playerState.x - veh.x) * 0.06,
                  -0.08,
                  0.08,
                );
                if (!isMotoMode) {
                  sound.playBark();
                }
                sound.playCrash();
                sound.setGameOverMuffledVolume();
                triggerCartoonExplosion(
                  playerState.x,
                  Math.max(0.68, playerState.y + 0.58),
                  0.25,
                );
                emitHud(true);
                break;
              }

              // Bônus de "Tirar Fina" (Near-Miss) + Efeito de Borrão de Velocidade quando o carro passa pela câmera!
              if (veh.z > 1.15 && !veh.nearMissAwarded) {
                veh.nearMissAwarded = true;
                const passSide: 'left' | 'right' = veh.x <= playerState.x ? 'left' : 'right';
                const passIntensity = THREE.MathUtils.clamp(1.18 - dx * 0.16, 0.48, 1.0);
                onVehiclePassBlurRef.current?.(passSide, passIntensity);
                cameraTrauma = Math.max(cameraTrauma, passIntensity * 0.18);
                if (dx < 3.55) {
                  const nextCombo = Math.min(10, playerState.combo + 1);
                  playerState = {
                    ...playerState,
                    coins: playerState.coins + 2,
                    combo: nextCombo,
                    score: playerState.score + 35 * nextCombo,
                  };
                  sound.playWhoosh();
                }
              }
            }

            headlightGlareIntensity = THREE.MathUtils.lerp(
              headlightGlareIntensity,
              targetHeadlightGlare,
              Math.min(1, (targetHeadlightGlare > headlightGlareIntensity ? 5.6 : 10.0) * simDt)
            );
            if (headlightGlareIntensity < 0.01) {
              headlightGlareIntensity = 0;
            }

            gaitCycle += moveZ * 1.25;
          }

          if (!isCrashing && specialEndSequence === 'none') {
            // Lower, More Immersive & Cinematic Chase Camera with Smooth Banking Sway & Speed FOV
            cameraTrauma = Math.max(0, cameraTrauma - 2.2 * dt);
            const shake = cameraTrauma * cameraTrauma;
            const shakeX = (Math.random() - 0.5) * shake * 0.65;
            const shakeY = (Math.random() - 0.5) * shake * 0.48;

            const speedBoostFov = !isMotoMode && meatBoostTimer > 0 ? 5.5 : 0;
            const wheelieFovStretch = isMotoMode ? wheelieShoulderZoomBlend * 3.8 : 0;
            const beachFovBoost = isPraia ? 4.5 : 0;
            const heliFovBoost = isHeliCarryingNow
              ? 11.5 * heliCameraBlend + Math.sin(elapsed * 10.5) * 0.45 * heliCameraBlend
              : heliCameraBlend * 4.0;
            const aspectNow = camera.aspect || 1;
            const isNarrowPortrait = aspectNow < 0.78;
            const rawTargetFov =
              getAspectBaseFov() +
              beachFovBoost +
              Math.max(0, playerState.speed - 14.0) * (isNarrowPortrait ? 0.34 : 0.52) +
              speedBoostFov +
              wheelieFovStretch +
              heliFovBoost;
            const targetFov = isNarrowPortrait ? Math.min(rawTargetFov, 77) : rawTargetFov;
            if (Math.abs(camera.fov - targetFov) > 0.05) {
              camera.fov += (targetFov - camera.fov) * (1 - Math.exp(-4 * dt));
              camera.updateProjectionMatrix();
            }

            // Inclinação lateral mais controlada e menos exagerada (Item 3)
            const steerLean = THREE.MathUtils.clamp((steerVelocityX / 6.4) * 1.05, -0.85, 0.85);

            // =========================================================================
            // ITEM 6: SISTEMA DE EMPINAR A MOTO (TEM QUE SEGURAR O BOTÃO/TECLA PARA DAR GRAU!)
            // Só empina enquanto mantiver pressionado, sem disparar com toque acidental rápido.
            // =========================================================================
            const canHoldWheelieNow =
              isMotoMode &&
              keysDown.wheelie &&
              !isHeliCarryingNow &&
              !playerState.isJumping &&
              !playerState.isRolling &&
              !isIntroCutscene &&
              !isCrashing &&
              specialEndSequence === 'none';
            const wheelieEval = evaluateHoldWheelieState(
              canHoldWheelieNow,
              wheelieHoldElapsed,
              dt,
            );
            wheelieHoldElapsed = wheelieEval.nextHoldElapsed;
            const wantWheelie = wheelieEval.isWheelieActive;
            if (wheelieEval.justActivated) {
              triggerWheelieAudio();
            }

            if (wantWheelie) {
              // Empinar suave e estável sem capotamento ou perda de equilíbrio!
              wheelieOverbalanceTimer = 0;
              const balanceFloat =
                Math.sin(elapsed * 5.2) * 0.02 + Math.sin(elapsed * 11.3) * 0.007;
              const targetAngle = 0.55 + balanceFloat;
              const accel = (targetAngle - wheelieAngle) * 40.0 - wheelieVel * 9.0;
              wheelieVel += accel * dt;
              wheelieAngle += wheelieVel * dt;
            } else {
              wheelieOverbalanceTimer = 0;
              // Retorno forte e garantido à posição horizontal normal
              const accel = (0 - wheelieAngle) * 38.0 - wheelieVel * 11.2;
              wheelieVel += accel * dt;
              wheelieAngle += wheelieVel * dt;
              if (wheelieAngle <= 0.004) {
                if (wheelieVel < -0.15) {
                  forkDipVel = Math.max(-0.55, wheelieVel * 0.22);
                }
                wheelieAngle = 0;
                wheelieVel = 0;
              }
            }
            wheelieAngle = THREE.MathUtils.clamp(wheelieAngle, 0, 0.65);
            wheelieShoulderZoomBlend = THREE.MathUtils.lerp(
              wheelieShoulderZoomBlend,
              wantWheelie ? 1.0 : 0.0,
              1 - Math.exp(-3.6 * dt),
            );

            forkDipVel += (-forkDip * 46.0 - forkDipVel * 11.5) * dt;
            forkDip += forkDipVel * dt;

            const jumpPitch = playerState.isJumping
              ? Math.min(0.42, (playerState.vy + 5) * 0.04)
              : 0;

            // Item 3: Correção da Direção de Entrada nas Cutscenes — Personagens entram por trás (+Z) avançando para frente (-Z), respeitando a orientação real e a câmera!
            let introProgress = 1.0;
            let introMotoOffsetZ = 0;
            let introDogOffsetZ = 0;
            let introWheelieFlare = 0;
            let introCharacterFaceCameraYaw = 0;
            let introIrritationShake = 0;
            if (isIntroCutscene) {
              introCutsceneClock += dt;
              introProgress = Math.min(1.0, introCutsceneClock / INTRO_CUTSCENE_DURATION);

              // Ambos sempre orientados na direção da corrida (-Z -> yaw = 0), entrando por trás (+Z) sem atravessar o jogador!
              introCharacterFaceCameraYaw = 0;

              const easeIn = 1.0 - Math.pow(1.0 - introProgress, 2.35);
              const posBlend = 1.0 - easeIn; // 1.0 no início -> 0.0 ao final da entrada
              introMotoOffsetZ = 2.65 * posBlend;
              introDogOffsetZ = 2.95 * posBlend; // Entra por trás do Motoboy (+Z) e avança sem jamais surgir pela frente (-Z)

              if (introProgress > 0.18 && introProgress < 0.74) {
                const angerPhase = (introProgress - 0.18) / 0.56;
                introIrritationShake = Math.sin(introCutsceneClock * 22.0) * 0.11 * Math.sin(angerPhase * Math.PI);
              }
              if (introProgress > 0.68 && introProgress < 0.96) {
                const wNorm = (introProgress - 0.68) / 0.28;
                introWheelieFlare = Math.sin(wNorm * Math.PI) * 0.24;
              }
              if (!introBarkPlayed && introCutsceneClock >= 0.42) {
                introBarkPlayed = true;
                sound.playCustomBark();
              }
              if (!introGrowlPlayed && introCutsceneClock >= 1.35) {
                introGrowlPlayed = true;
                if (isInferno) {
                  sound.playMonsterIntroGrowl();
                } else {
                  sound.playDogGrowl(0.82);
                }
              }
              if (isInferno && leadCaramelo) {
                // Na cutscene de entrada, o Caramelo Diabo apenas corre sem cuspir fogo (baforada exclusiva da gameplay!)
                leadCaramelo.setFireBreathState('idle', 0);
              }
              if (introCutsceneClock >= INTRO_CUTSCENE_DURATION) {
                isIntroCutscene = false;
                flushPendingLazyScene();
                angerVeinRig.visible = false;
                if (isInferno && leadCaramelo) {
                  leadCaramelo.setFireBreathState('idle', 0);
                }
                if (difficultyRef.current === 'extreme') {
                  trafficSpawnTimer = Math.max(
                    trafficSpawnTimer,
                    getPostCutsceneTrafficGraceSeconds('extreme'),
                  );
                }
                onIntroCutsceneChangeRef.current?.(false);
                emitHud(true);
              }
            } else {
              angerVeinRig.visible = false;
            }

            const totalPitch = isMotoMode
              ? Math.max(wheelieAngle, jumpPitch, introWheelieFlare) + forkDip
              : 0;
            const wheelieRatio = isMotoMode ? THREE.MathUtils.clamp(wheelieAngle / 0.56, 0, 1) : 0;

            // Item 10: Som dinâmico do motor da motocicleta sincronizado apenas no Modo Motoboy
            if (isActivelyRunning && isMotoMode) {
              const currentKmh = Math.round(effectiveGroundSpeed * 5.6);
              sound.updateEngineRPM(
                currentKmh,
                isIntroCutscene || keysDown.left || keysDown.right || wantWheelie,
                wantWheelie || introWheelieFlare > 0.08,
              );
            } else {
              sound.stopProceduralBikeEngine();
            }

            const isPlayingOrPaused = activePhase === 'playing' || activePhase === 'paused';

            const invulnBlinkVisible =
              reviveRebirthTimer > 0.05 ||
              playerState.invulnerableTimer <= 0 ||
              Math.floor(playerState.invulnerableTimer * 16) % 2 === 0;

            // =========================================================================
            // COREOGRAFIA DUPLA: MODO MOTOBOY vs MODO CARAMELO
            // =========================================================================
            if (isMotoMode) {
              brawlFinaleRig.root.visible = false;
              // 1) MODO MOTOBOY: Moto fluida c/ inclinação natural + Faixa Vermelha Piscante no Chão antes do bote!
              if (playerMotoInstance) {
                playerMotoInstance.setRiderThermalVision(0);
                playerMotoInstance.root.rotation.x = 0;
                playerMotoInstance.root.visible =
                  isPlayingOrPaused && !isCrashing && inspectedId === null && invulnBlinkVisible;
                if (playerMotoInstance.root.visible) {
                  const motoSurf = sampleRoadSurfaceTransform(introMotoOffsetZ);
                  const motoX = playerState.x + (isIntroCutscene ? -0.18 * (introMotoOffsetZ / 1.35) : 0);
                  const motoY = playerState.y + motoSurf.yOffset;
                  playerMotoInstance.root.position.set(
                    motoX,
                    motoY,
                    introMotoOffsetZ,
                  );
                  playerMotoInstance.root.rotation.set(
                    motoSurf.pitchX,
                    motoSurf.yawY + introCharacterFaceCameraYaw,
                    heliSwayRoll
                  );
                  playerMotoInstance.update(
                    dt,
                    isActivelyRunning ? playerState.speed : 0,
                    isHeliCarryingNow ? steerLean * 0.45 : steerLean + introIrritationShake,
                    totalPitch,
                    undefined,
                    undefined,
                    isActivelyRunning
                      ? wantWheelie
                        ? 0.65
                        : isHeliCarryingNow
                        ? -0.35
                        : undefined
                      : 0,
                  );

                  // Item 7: Onomatopeia de Raiva (💢) acima da cabeça do Motoboy durante a Cutscene Frontal
                  if (isIntroCutscene && introProgress > 0.18 && introProgress < 0.74) {
                    angerVeinRig.visible = true;
                    const popIn = Math.min(1, (introProgress - 0.18) / 0.1);
                    const popOut = Math.min(1, (0.74 - introProgress) / 0.08);
                    const pulse = 1.0 + Math.sin(introCutsceneClock * 22.0) * 0.18;
                    angerVeinRig.position.set(
                      motoX - 0.26,
                      motoY + 1.86 + Math.sin(introCutsceneClock * 14.0) * 0.03,
                      introMotoOffsetZ + 0.14
                    );
                    angerVeinRig.scale.setScalar(0.95 * popIn * popOut * pulse);
                    angerVeinRig.rotation.set(0, 0, Math.sin(introCutsceneClock * 16.0) * 0.08);
                  } else {
                    angerVeinRig.visible = false;
                  }
                }
              }

              // Posicionamento seguro um pouco atrás do Motoboy (z ≈ +1.85m..+2.15m) desviando de carros!
              const baseBehindZ =
                1.92 + Math.sin(elapsed * 2.35) * 0.16 + wheelieRatio * 0.18 + introDogOffsetZ;
              let desiredDogX =
                playerState.x +
                Math.sin(elapsed * 2.55) * 0.26 -
                THREE.MathUtils.clamp(steerLean * 0.22, -0.3, 0.3);

              for (let i = 0; i < trafficPool.length; i++) {
                const v = trafficPool[i];
                if (v.inUse && v.z > -4.8 && v.z < 3.8 && Math.abs(desiredDogX - v.x) < v.halfWidth + 0.62) {
                  const dodgeDir = desiredDogX >= v.x ? 1 : -1;
                  desiredDogX = v.x + dodgeDir * (v.halfWidth + 0.72);
                }
              }
              desiredDogX = THREE.MathUtils.clamp(desiredDogX, -4.65, 4.65);

              let dogY = 0;
              let dogZ = baseBehindZ;
              let dogRunSpeedMult = 1.06;

              if (!isActivelyRunning) {
                carameloWarnRig.root.visible = false;
                dangerGroundStrip.root.visible = false;
              } else if (motoDogAttackPhase === 'stalking') {
                carameloWarnRig.root.visible = false;
                dangerGroundStrip.root.visible = false;
                leadCaramelo?.setBitePrepFactor(0);
                const springAccelX = (desiredDogX - chaseDogX) * 34.0 - chaseDogVelX * 9.2;
                chaseDogVelX += springAccelX * dt;
                chaseDogX = THREE.MathUtils.clamp(chaseDogX + chaseDogVelX * dt, -4.75, 4.75);

                if (!isIntroCutscene) {
                  motoDogAttackTimer -= dt;
                }
                if (
                  !isIntroCutscene &&
                  !isPlayerPowerProtected &&
                  motoDogAttackTimer <= 0 &&
                  playerState.invulnerableTimer <= 0 &&
                  !playerState.isJumping
                ) {
                  motoDogAttackPhase = 'warning';
                  motoDogPhaseClock = 0;
                  motoDogWarnBlinkPhase = 0;
                  motoDogLockedX = playerState.x;
                  if (!isInferno && leadCaramelo?.spec.id === 'caramelo_super') {
                    sound.playSuperLaserChargeSfx();
                  } else {
                    sound.playAttackWarning();
                  }
                  emitHud(true);
                }
              } else if (motoDogAttackPhase === 'warning') {
                // Item 2 & Item 11: Ataques mais rápidos dos caramelos em todas as fases + preparação da Baforada de Fogo (Diabo) ou Laser Ocular (Super Caramelo)!
                const isSuperPursuer = !isInferno && leadCaramelo?.spec.id === 'caramelo_super';
                motoDogPhaseClock += dt;
                const warnTotal =
                  difficultyRef.current === 'extreme'
                    ? 0.82
                    : difficultyRef.current === 'hard'
                    ? 0.88
                    : difficultyRef.current === 'medium'
                    ? 1.05
                    : 1.14;
                const warnProgress = THREE.MathUtils.clamp(motoDogPhaseClock / warnTotal, 0, 1);

                const springAccelX = (motoDogLockedX - chaseDogX) * 48.0 - chaseDogVelX * 10.5;
                chaseDogVelX += springAccelX * dt;
                chaseDogX = THREE.MathUtils.clamp(chaseDogX + chaseDogVelX * dt, -4.75, 4.75);
                dogZ = THREE.MathUtils.lerp(baseBehindZ, 1.44, Math.min(1, motoDogPhaseClock / 0.38));
                dogRunSpeedMult = 1.28;
                leadCaramelo?.setBitePrepFactor(warnProgress * 0.9);
                if (isInferno) {
                  leadCaramelo?.setFireBreathState('charge', warnProgress);
                } else if (isSuperPursuer) {
                  const gSurf = sampleRoadSurfaceTransform(-0.95);
                  _superLaserTargetVec.set(motoDogLockedX + gSurf.xOffset, gSurf.yOffset + 0.04, -0.95);
                  leadCaramelo?.setEyeLaserState('charge', warnProgress, _superLaserTargetVec);
                }

                // Faixa vermelha na pista demarcando exatamente a zona de ataque sob o Motoboy
                dangerGroundStrip.root.visible = inspectedId === null;
                dangerGroundStrip.root.position.set(motoDogLockedX, 0, -1.35);
                const blinkFreq = THREE.MathUtils.lerp(10.0, 38.0, warnProgress * warnProgress);
                motoDogWarnBlinkPhase += dt * blinkFreq;
                const blinkWave = 0.5 + 0.5 * Math.sin(motoDogWarnBlinkPhase);
                dangerGroundStrip.fillMat.opacity = 0.16 + blinkWave * 0.46;
                dangerGroundStrip.borderMat.opacity = 0.44 + blinkWave * 0.56;
                dangerGroundStrip.chevronMat.opacity = 0.34 + blinkWave * 0.66;

                carameloWarnRig.root.visible = inspectedId === null;
                const warnBob = Math.abs(Math.sin(motoDogPhaseClock * 14.0)) * 0.18;
                const warnScale = 1.04 + blinkWave * 0.18;
                carameloWarnRig.root.position.set(
                  chaseDogX + 0.16,
                  1.34 + warnBob,
                  dogZ - 0.08,
                );
                carameloWarnRig.diagonalBadge.rotation.z =
                  -0.49 + Math.sin(motoDogPhaseClock * 26.0) * 0.11;
                carameloWarnRig.diagonalBadge.scale.setScalar(warnScale);

                if (motoDogPhaseClock >= warnTotal) {
                  carameloWarnRig.root.visible = false;
                  dangerGroundStrip.root.visible = false;
                  leadCaramelo?.setBitePrepFactor(0);
                  if (isInferno) {
                    // Item 11: No Modo Extremo (Inferno), o Caramelo Diabo dispara uma Baforada de Fogo substituindo a mordida!
                    motoDogAttackPhase = 'fire_blast';
                    motoDogPhaseClock = 0;
                    fireBlastDamagedPlayer = false;
                    fireBlastIsGroundMiss = false;
                    sound.playDemonFireBreathSfx();
                  } else if (isSuperPursuer) {
                    // Super Caramelo NÃO pula: dispara raios laser vermelhos cartoon pelos olhos no Motoboy ou no chão!
                    motoDogAttackPhase = 'laser_blast';
                    motoDogPhaseClock = 0;
                    laserBlastDamagedPlayer = false;
                    laserBlastIsGroundMiss = false;
                    cameraTrauma = Math.max(cameraTrauma, 0.30);
                    sound.playSuperLaserSfx(true);
                  } else {
                    motoDogAttackPhase = 'lunging';
                    motoDogPhaseClock = 0;
                    motoDogStartX = chaseDogX;
                    motoDogStartZ = dogZ;
                    sound.playBoing();
                  }
                  emitHud(true);
                }
              } else if (motoDogAttackPhase === 'laser_blast') {
                // Ataque Laser Cinematográfico pelos olhos do Super Caramelo (SEM PULO!): acerta o Motoboy ou queima o asfalto se ele desviar!
                carameloWarnRig.root.visible = false;
                dangerGroundStrip.root.visible = false;
                motoDogPhaseClock += dt;
                const blastDuration = 0.88;
                const u = Math.min(1, motoDogPhaseClock / blastDuration);
                chaseDogX = THREE.MathUtils.lerp(chaseDogX, motoDogLockedX, Math.min(1, dt * 13.0));
                dogZ = 1.56;
                dogY = 0;
                dogRunSpeedMult = 1.24;

                const dodgedNow =
                  Math.abs(playerState.x - motoDogLockedX) >= 1.12 || playerState.y > 0.72;

                if (
                  !devGodModeRef.current &&
                  !isPlayerPowerProtected &&
                  !laserBlastDamagedPlayer &&
                  !laserBlastIsGroundMiss &&
                  u >= 0.14 &&
                  u <= 0.72
                ) {
                  if (!dodgedNow) {
                    laserBlastDamagedPlayer = true;
                    dogBitesTaken += 1;
                    damageScreenFlashNonce += 1;
                    riderDamageFlashTimer = 0.82;
                    cameraTrauma = Math.max(cameraTrauma, 0.88);
                    triggerCustomColorBurst(
                      playerState.x,
                      playerState.y + 1.0,
                      0.22,
                      0xff1e2d,
                      0xfca5a5,
                      20,
                    );
                    const nextHp = Math.max(0, playerState.hp - 1);
                    if (nextHp <= 0) {
                      if (!tryConsumeAutoRevive()) {
                        playerState = { ...playerState, hp: 0 };
                        specialEndSequence = 'motoboy_backfall';
                        specialEndClock = 0;
                        specialEndReason = 'Atingido pelo Raio Laser do Super Caramelo!';
                        cameraTrauma = 1.28;
                        clearBikeParticles();
                        sound.playMotoboyFunnyScream();
                        sound.setGameOverMuffledVolume();
                        emitHud(true);
                      }
                    } else {
                      triggerSequentialComboBreak();
                      playerState = {
                        ...playerState,
                        hp: nextHp,
                        combo: 1,
                        invulnerableTimer: 1.65,
                      };
                      emitHud(true);
                    }
                  } else if (u >= 0.18) {
                    // Motoboy desviou! Os lasers acertam e chamuscam o asfalto atrás de onde ele estava!
                    laserBlastIsGroundMiss = true;
                    const gMissSurf = sampleRoadSurfaceTransform(-0.95);
                    triggerCustomColorBurst(
                      motoDogLockedX + gMissSurf.xOffset,
                      gMissSurf.yOffset + 0.14,
                      -0.95,
                      0xef4444,
                      0xfde047,
                      16,
                    );
                  }
                }

                const impactSurf = sampleRoadSurfaceTransform(-0.95);
                if (laserBlastDamagedPlayer) {
                  _superLaserTargetVec.set(playerState.x, playerState.y + 0.96, 0.24);
                } else {
                  _superLaserTargetVec.set(
                    motoDogLockedX + impactSurf.xOffset,
                    impactSurf.yOffset + 0.04,
                    -0.95,
                  );
                }

                if (u < 0.76) {
                  leadCaramelo?.setEyeLaserState('blast', u / 0.76, _superLaserTargetVec);
                } else {
                  leadCaramelo?.setEyeLaserState('dissipate', (u - 0.76) / 0.24, _superLaserTargetVec);
                }

                if (u >= 1) {
                  leadCaramelo?.setEyeLaserState('idle', 0);
                  if (!laserBlastDamagedPlayer) {
                    dodgeSuccessNonce += 1;
                    sound.playCartoonDodgeSuccess();
                    triggerCustomColorBurst(
                      playerState.x,
                      playerState.y + 0.95,
                      0.0,
                      0xef4444,
                      0xfacc15,
                      14,
                    );
                    const nextCombo = Math.min(10, playerState.combo + 1);
                    playerState = {
                      ...playerState,
                      combo: nextCombo,
                      score: playerState.score + 150 * nextCombo,
                    };
                  }
                  motoDogAttackPhase = 'recovering';
                  motoDogPhaseClock = 0;
                  motoDogStartX = chaseDogX;
                  motoDogStartZ = 1.56;
                  emitHud(true);
                }
              } else if (motoDogAttackPhase === 'fire_blast') {
                // Item 11: Baforada de Fogo do Caramelo Diabo (queima dinamicamente o Motoboy se acertar OU incendeia o asfalto se errar!)
                carameloWarnRig.root.visible = false;
                dangerGroundStrip.root.visible = false;
                motoDogPhaseClock += dt;
                const blastDuration = 0.92;
                const u = Math.min(1, motoDogPhaseClock / blastDuration);
                chaseDogX = THREE.MathUtils.lerp(chaseDogX, motoDogLockedX, Math.min(1, dt * 14.0));
                dogZ = 1.42;
                dogY = 0;
                dogRunSpeedMult = 1.32;

                const dodgedFireNow =
                  Math.abs(playerState.x - motoDogLockedX) >= 1.18 || playerState.y >= 0.85;

                // Checa colisão do jato de chamas com o motoboy na faixa travada vs erro no asfalto
                if (
                  !devGodModeRef.current &&
                  !isPlayerPowerProtected &&
                  !fireBlastDamagedPlayer &&
                  !fireBlastIsGroundMiss &&
                  u >= 0.16 &&
                  u <= 0.74
                ) {
                  if (!dodgedFireNow) {
                    fireBlastDamagedPlayer = true;
                    motoboyBurnTimer = 2.85;
                    dogBitesTaken += 1;
                    damageScreenFlashNonce += 1;
                    riderDamageFlashTimer = 0.82;
                    cameraTrauma = Math.max(cameraTrauma, 0.88);
                    triggerCustomColorBurst(
                      playerState.x,
                      playerState.y + 1.05,
                      0.18,
                      0xff2a00,
                      0xfacc15,
                      24,
                    );
                    const nextHp = Math.max(0, playerState.hp - 1);
                    if (nextHp <= 0) {
                      if (!tryConsumeAutoRevive()) {
                        playerState = { ...playerState, hp: 0 };
                        specialEndSequence = 'motoboy_backfall';
                        specialEndClock = 0;
                        specialEndReason = 'Atingido pela Baforada de Fogo do Caramelo do Mau!';
                        cameraTrauma = 1.28;
                        clearBikeParticles();
                        sound.playMotoboyFunnyScream();
                        sound.setGameOverMuffledVolume();
                        emitHud(true);
                      }
                    } else {
                      triggerSequentialComboBreak();
                      playerState = {
                        ...playerState,
                        hp: nextHp,
                        combo: 1,
                        invulnerableTimer: 1.65,
                      };
                      emitHud(true);
                    }
                  } else if (u >= 0.18) {
                    // Motoboy desviou! A baforada inclina para o chão e incendeia o asfalto atrás!
                    fireBlastIsGroundMiss = true;
                    const gMissSurf = sampleRoadSurfaceTransform(-0.85);
                    _diaboFireTargetVec.set(
                      motoDogLockedX + gMissSurf.xOffset,
                      gMissSurf.yOffset + 0.05,
                      -0.85,
                    );
                    triggerGroundFireScorch(
                      _diaboFireTargetVec.x,
                      _diaboFireTargetVec.y,
                      -0.85,
                      1.22,
                    );
                    triggerCustomColorBurst(
                      _diaboFireTargetVec.x,
                      _diaboFireTargetVec.y + 0.18,
                      -0.85,
                      0xff5500,
                      0xfef08a,
                      20,
                    );
                  }
                }

                if (fireBlastDamagedPlayer) {
                  _diaboFireTargetVec.set(playerState.x, playerState.y + 0.96, 0.20);
                } else if (fireBlastIsGroundMiss) {
                  const gMissSurf = sampleRoadSurfaceTransform(-0.85);
                  _diaboFireTargetVec.set(
                    motoDogLockedX + gMissSurf.xOffset,
                    gMissSurf.yOffset + 0.05,
                    -0.85,
                  );
                } else {
                  _diaboFireTargetVec.set(motoDogLockedX, 0.88, 0.05);
                }

                if (u < 0.78) {
                  leadCaramelo?.setFireBreathState('blast', u / 0.78, _diaboFireTargetVec);
                } else {
                  leadCaramelo?.setFireBreathState('dissipate', (u - 0.78) / 0.22, _diaboFireTargetVec);
                }

                if (u >= 1) {
                  leadCaramelo?.setFireBreathState('idle', 0);
                  if (!fireBlastDamagedPlayer) {
                    dodgeSuccessNonce += 1;
                    sound.playCartoonDodgeSuccess();
                    triggerCustomColorBurst(
                      playerState.x,
                      playerState.y + 0.95,
                      0.0,
                      0xf97316,
                      0xfacc15,
                      14,
                    );
                    const nextCombo = Math.min(10, playerState.combo + 1);
                    playerState = {
                      ...playerState,
                      combo: nextCombo,
                      score: playerState.score + 150 * nextCombo,
                    };
                  }
                  motoDogAttackPhase = 'recovering';
                  motoDogPhaseClock = 0;
                  motoDogStartX = chaseDogX;
                  motoDogStartZ = 1.42;
                  emitHud(true);
                }
              } else if (motoDogAttackPhase === 'lunging') {
                // Salto parabólico mais ágil em direção à área demarcada! Remove a faixa vermelha ao saltar!
                carameloWarnRig.root.visible = false;
                dangerGroundStrip.root.visible = false;
                motoDogPhaseClock += dt;
                const lungeDuration =
                  difficultyRef.current === 'hard' || difficultyRef.current === 'extreme'
                    ? 0.18
                    : 0.22;
                const u = Math.min(1, motoDogPhaseClock / lungeDuration);
                chaseDogX = THREE.MathUtils.lerp(motoDogStartX, motoDogLockedX, u);
                dogZ = THREE.MathUtils.lerp(motoDogStartZ, 0.42, u);
                dogY = Math.sin(u * Math.PI) * 0.95 + u * 0.78;
                dogRunSpeedMult = 1.44;

                if (u >= 1) {
                  // Zona real da faixa (largura 2.36m -> raio lateral 1.12m)
                  const dodged =
                    devGodModeRef.current ||
                    isPlayerPowerProtected ||
                    Math.abs(playerState.x - motoDogLockedX) >= 1.12 ||
                    playerState.y > 0.68;
                  if (dodged) {
                    // Item 5: Desviou a tempo! Feedback visual e sonoro satisfatório de esquiva!
                    dodgeSuccessNonce += 1;
                    sound.playCartoonDodgeSuccess();
                    triggerCustomColorBurst(
                      playerState.x,
                      playerState.y + 0.95,
                      0.0,
                      0x38bdf8,
                      0xfacc15,
                      14,
                    );
                    const nextCombo = Math.min(10, playerState.combo + 1);
                    playerState = {
                      ...playerState,
                      combo: nextCombo,
                      score: playerState.score + 120 * nextCombo,
                    };
                    motoDogAttackPhase = 'recovering';
                    motoDogPhaseClock = 0;
                    motoDogStartX = chaseDogX;
                    motoDogStartZ = 0.55;
                    emitHud(true);
                  } else {
                    // Permaneceu na faixa marcada: Caramelo se agarra às costas + mordida c/ dentes se fechando + tremor cinematográfico + flash vermelho!
                    motoDogAttackPhase = 'latched';
                    motoDogPhaseClock = 0;
                    dogBitesTaken += 1;
                    damageScreenFlashNonce += 1;
                    leadCaramelo?.triggerBiteChomp();
                    sound.playBiteAttack();
                    sound.playCustomBark();
                    triggerCustomColorBurst(
                      playerState.x,
                      playerState.y + 1.15,
                      0.32,
                      0xff2a00,
                      0xfde047,
                      18,
                    );
                    riderDamageFlashTimer = 0.78;
                    cameraTrauma = Math.max(cameraTrauma, 0.86);

                    const nextHp = Math.max(0, playerState.hp - 1);
                    if (nextHp <= 0) {
                      if (!tryConsumeAutoRevive()) {
                        // Item 7: Derrota Cômica do Motoboy (0 vidas) — cai de costas no chão com braços e pernas abertos!
                        playerState = { ...playerState, hp: 0 };
                        specialEndSequence = 'motoboy_backfall';
                        specialEndClock = 0;
                        specialEndReason = 'Mordida do Caramelo nas Costas!';
                        cameraTrauma = 1.25;
                        clearBikeParticles();
                        sound.playMotoboyFunnyScream();
                        sound.setGameOverMuffledVolume();
                        emitHud(true);
                      }
                    } else {
                      triggerSequentialComboBreak();
                      playerState = {
                        ...playerState,
                        hp: nextHp,
                        combo: 1,
                        invulnerableTimer: 1.65,
                      };
                      emitHud(true);
                    }
                  }
                }
              } else if (motoDogAttackPhase === 'latched') {
                carameloWarnRig.root.visible = false;
                dangerGroundStrip.root.visible = false;
                motoDogPhaseClock += dt;
                chaseDogX = playerState.x + Math.sin(motoDogPhaseClock * 32.0) * 0.08;
                chaseDogVelX = 0;
                dogZ = 0.44;
                dogY =
                  playerState.y + 0.84 + Math.abs(Math.sin(motoDogPhaseClock * 18.0)) * 0.12;
                dogRunSpeedMult = 1.3;

                if (motoDogPhaseClock > 0.32 && motoDogPhaseClock - dt <= 0.32) {
                  leadCaramelo?.triggerBiteChomp();
                  triggerCustomColorBurst(
                    playerState.x,
                    playerState.y + 1.15,
                    0.34,
                    0xef4444,
                    0xffffff,
                    8,
                  );
                }

                if (motoDogPhaseClock >= 0.72) {
                  motoDogAttackPhase = 'recovering';
                  motoDogPhaseClock = 0;
                  motoDogStartX = chaseDogX;
                  motoDogStartZ = 0.44;
                }
              } else {
                carameloWarnRig.root.visible = false;
                dangerGroundStrip.root.visible = false;
                motoDogPhaseClock += dt;
                const u = Math.min(1, motoDogPhaseClock / 0.46);
                chaseDogX = THREE.MathUtils.lerp(motoDogStartX, desiredDogX, u);
                dogZ = THREE.MathUtils.lerp(motoDogStartZ, baseBehindZ, u);
                dogY =
                  !isInferno && leadCaramelo?.spec.id === 'caramelo_super'
                    ? 0
                    : Math.sin(u * Math.PI) * 0.45 + (1 - u) * 0.35;

                if (u >= 1) {
                  motoDogAttackPhase = 'stalking';
                  leadCaramelo?.setFireBreathState('idle', 0);
                  leadCaramelo?.setEyeLaserState('idle', 0);
                  // Item 2: Aumentado um pouco o ritmo dos ataques dos caramelos em todas as fases!
                  const baseCd =
                    difficultyRef.current === 'extreme'
                      ? 2.6
                      : difficultyRef.current === 'hard'
                      ? 3.2
                      : difficultyRef.current === 'medium'
                      ? 5.2
                      : 6.8;
                  const randSpan =
                    difficultyRef.current === 'extreme' || difficultyRef.current === 'hard'
                      ? 1.3
                      : 2.0;
                  motoDogAttackTimer = baseCd + Math.random() * randSpan;
                }
              }

              const dogPursuitLean = THREE.MathUtils.clamp(chaseDogVelX * 0.16, -0.9, 0.9);
              if (leadCaramelo && !isCrashing) {
                leadCaramelo.root.visible =
                  isPlayingOrPaused && inspectedId === null;
                const effectiveDogX = isIntroCutscene
                  ? THREE.MathUtils.lerp(chaseDogX, playerState.x + 0.54, Math.min(1, introMotoOffsetZ / 1.1))
                  : chaseDogX;
                const dogSurf = sampleRoadSurfaceTransform(dogZ);
                leadCaramelo.root.position.set(effectiveDogX, dogY + dogSurf.yOffset, dogZ);
                leadCaramelo.root.rotation.set(
                  dogSurf.pitchX,
                  dogSurf.yawY + introCharacterFaceCameraYaw,
                  0
                );
                leadCaramelo.update(
                  dt,
                  isActivelyRunning ? playerState.speed * dogRunSpeedMult : 0,
                  dogPursuitLean,
                  dogY,
                  false,
                );
              }

              if (isActivelyRunning && wantWheelie) {
                chaseBarkTimer -= dt * 2.4;
                if (chaseBarkTimer <= 0) {
                  chaseBarkTimer = 5.5 + Math.random() * 4.5;
                }
              }
            } else {
              // 2) MODO CARAMELO: 10 Vidas, Aproximação Suave, Barra de Precisão, Motoboy Achatado, Fuga Progressiva & Finale Poeira!
              carameloWarnRig.root.visible = false;
              dangerGroundStrip.root.visible = false;
              const curveY = worldCurveUniforms.uWorldCurveY.value;
              const endgameScale = aiMotoHp <= 5 ? (6 - Math.max(1, aiMotoHp)) / 5 : 0;

              let aiEscapeWheelie = 0;

              if (isActivelyRunning) {
                if (aiMotoRespawnTimer > 0) {
                  aiMotoRespawnTimer = Math.max(0, aiMotoRespawnTimer - dt);
                }

                // IA Preditiva Natural: antecipa tráfego a 52m, escolhe trajetórias fluidas sem quicadas bruscas
                // e pode raspar na quina das calçadas ao ser pressionada pelos lados!
                if (
                  carameloBitePhase !== 'brawl_leap' &&
                  carameloBitePhase !== 'brawl_cloud' &&
                  carameloBitePhase !== 'curb_fall'
                ) {
                  aiDecisionCooldown = Math.max(0, aiDecisionCooldown - dt);
                  _aiLaneDanger[0] = 0;
                  _aiLaneDanger[1] = 0;
                  _aiLaneDanger[2] = 0;
                  const laneDanger = _aiLaneDanger;
                  const laneList = _aiLaneList;

                  for (let li = 0; li < 3; li++) {
                    const ln = laneList[li];
                    const lx = laneToX(ln);
                    for (let vIdx = 0; vIdx < trafficPool.length; vIdx++) {
                      const v = trafficPool[vIdx];
                      if (!v.inUse) continue;
                      const lateralGap = Math.abs(v.x - lx);
                      if (lateralGap > v.halfWidth + 1.05) continue;
                      const relZ = aiMotoZ - v.z; // > 0 significa veículo à frente da moto
                      if (relZ > -4.8 && relZ < 54.0) {
                        const closing = Math.max(8.0, effectiveGroundSpeed + v.speedMs);
                        const ttc = Math.max(0.08, (Math.max(0, relZ) - v.halfLength) / closing);
                        const danger = (1.0 / ttc) * 32.0 + Math.max(0, 54.0 - Math.max(0, relZ)) * 1.45;
                        const sizeBias = v.def.kind === 'bus' ? 1.25 : 1.0;
                        laneDanger[li] += danger * sizeBias;
                      }
                    }
                    for (let mIdx = 0; mIdx < manholePool.length; mIdx++) {
                      const mh = manholePool[mIdx];
                      if (mh.inUse && mh.lane === ln && mh.z > aiMotoZ - 26.0 && mh.z < aiMotoZ + 3.2) {
                        const distM = Math.max(1.0, aiMotoZ - mh.z);
                        laneDanger[li] += (28.0 - Math.min(26.0, distM)) * 2.1;
                      }
                    }
                  }

                  const curIdx = aiMotoLane + 1;
                  const curDanger = laneDanger[curIdx];
                  const allowSwitch =
                    carameloBitePhase !== 'precision' && carameloBitePhase !== 'impact_react';

                  if (curDanger > 6.0 || (allowSwitch && aiDecisionCooldown <= 0)) {
                    let bestIdx = curIdx;
                    let bestScore = curDanger;
                    for (let li = 0; li < 3; li++) {
                      // Penaliza cruzar 2 faixas de uma só vez e evita mudar desnecessariamente para a rota direta do Caramelo
                      const switchCost = li === curIdx ? 0 : Math.abs(li - curIdx) * 8.5;
                      const dogPressureCost =
                        Math.abs(laneToX(laneList[li]) - playerState.x) < 1.65 ? 11.0 : 0;
                      const candidateScore = laneDanger[li] + switchCost + dogPressureCost;
                      if (candidateScore + 4.5 < bestScore) {
                        bestScore = candidateScore;
                        bestIdx = li;
                      }
                    }
                    if (bestIdx !== curIdx) {
                      aiMotoLane = laneList[bestIdx];
                      const cdFactor = 1.0 - endgameScale * 0.22;
                      aiDecisionCooldown = (0.72 + Math.random() * 0.35) * cdFactor;
                    } else if (aiDecisionCooldown <= 0) {
                      aiDecisionCooldown = 0.85 + Math.random() * 0.45;
                    }
                  }

                  // Define alvo lateral contínuo e suave: inclina para o acostamento da quina quando pressionado!
                  let tacticalShift = 0;
                  const chosenLaneX = laneToX(aiMotoLane);
                  const dogNearDelta = chosenLaneX - playerState.x;
                  if (Math.abs(dogNearDelta) < 2.25 && aiMotoLane !== 0) {
                    // Empurrado pelo Caramelo para fora, beira a sarjeta/quina da calçada!
                    tacticalShift = Math.sign(aiMotoLane) * (1.28 + endgameScale * 0.28);
                  } else if (aiMotoLane !== 0 && laneDanger[1] > 18.0) {
                    tacticalShift = Math.sign(aiMotoLane) * 1.18;
                  }
                  const desiredTargetX = THREE.MathUtils.clamp(chosenLaneX + tacticalShift, -4.88, 4.88);
                  aiSmoothTargetX = THREE.MathUtils.lerp(
                    aiSmoothTargetX,
                    desiredTargetX,
                    1 - Math.exp(-5.4 * dt),
                  );
                }

                if (carameloBitePhase === 'pursuing') {
                  bitePrepBlend = THREE.MathUtils.lerp(bitePrepBlend, 0, 1 - Math.exp(-9.0 * dt));
                  chasePressure = THREE.MathUtils.clamp(
                    chasePressure + dt * (meatBoostTimer > 0 ? 0.42 : 0.085),
                    0,
                    1,
                  );
                  const targetAiZ =
                    THREE.MathUtils.lerp(-14.6, -5.85, chasePressure) +
                    (meatBoostTimer > 0 ? 1.15 : 0);
                  aiMotoZ = THREE.MathUtils.lerp(aiMotoZ, targetAiZ, 1 - Math.exp(-3.4 * dt));

                  // Mecânica Progressiva de Desequilíbrio na Quina da Calçada (|x| >= 4.22m)
                  const absAiX = Math.abs(aiMotoX);
                  if (absAiX >= 4.22) {
                    aiCurbScrapeSide = aiMotoX < 0 ? -1 : 1;
                    const scrapeDepth = THREE.MathUtils.clamp((absAiX - 4.22) / 0.66, 0.22, 1.0);
                    aiCurbScrapeMeter = Math.min(1.0, aiCurbScrapeMeter + dt * (0.28 + scrapeDepth * 0.46));
                    aiCurbWobbleClock += dt * (11.5 + aiCurbScrapeMeter * 9.0);
                    aiCurbSparkCooldown = Math.max(0, aiCurbSparkCooldown - dt);
                    if (aiCurbSparkCooldown <= 0) {
                      aiCurbSparkCooldown = THREE.MathUtils.lerp(0.24, 0.08, aiCurbScrapeMeter);
                      triggerCustomColorBurst(
                        aiCurbScrapeSide * 4.92,
                        0.18,
                        aiMotoZ + 0.15,
                        0xfbbf24,
                        0xe2e8f0,
                        4,
                      );
                      if (aiCurbScrapeMeter > 0.36) {
                        sound.playStumble();
                      }
                    }
                    // Se ainda não caiu, tenta puxar de volta ao centro naturalmente (possibilidade real de recuperação!)
                    if (aiCurbScrapeMeter > 0.45 && aiCurbScrapeMeter < 0.96) {
                      aiSmoothTargetX = THREE.MathUtils.lerp(
                        aiSmoothTargetX,
                        aiCurbScrapeSide * 3.15,
                        1 - Math.exp(-1.9 * dt),
                      );
                    }
                    if (aiCurbScrapeMeter >= 1.0) {
                      carameloBitePhase = 'curb_fall';
                      aiCurbFallTimer = 2.15;
                      bitePrepBlend = 0.65;
                      aiDecisionCooldown = 1.2;
                      sound.playCrash();
                      sound.playMotoboyFunnyScream();
                      cameraTrauma = Math.max(cameraTrauma, 0.45);
                      triggerCustomColorBurst(
                        aiMotoX,
                        0.45,
                        aiMotoZ,
                        0xf97316,
                        0xfef08a,
                        18,
                      );
                      emitHud(true);
                    }
                  } else if (absAiX < 3.95 && aiCurbScrapeMeter > 0) {
                    aiCurbScrapeMeter = Math.max(0, aiCurbScrapeMeter - dt * 0.42);
                    aiCurbWobbleClock += dt * (8.5 + aiCurbScrapeMeter * 6.0);
                  } else if (aiCurbScrapeMeter > 0) {
                    aiCurbScrapeMeter = Math.max(0, aiCurbScrapeMeter - dt * 0.12);
                    aiCurbWobbleClock += dt * 9.5;
                  }

                  const wobblePower = Math.pow(aiCurbScrapeMeter, 1.2);
                  aiCurbBarWobble = Math.sin(aiCurbWobbleClock * 1.45) * 0.28 * wobblePower;
                  aiCurbTipRoll =
                    Math.sin(aiCurbWobbleClock) * 0.34 * wobblePower +
                    aiCurbScrapeSide * 0.14 * wobblePower;

                  // Se o Motoboy IA colidir com algum carro/ônibus na pista, sofre acidente, perde 2 corações e renasce à frente!
                  if (!isIntroCutscene && aiMotoRespawnTimer <= 0) {
                    for (let vHit = 0; vHit < trafficPool.length; vHit++) {
                      const veh = trafficPool[vHit];
                      if (!veh.inUse) continue;
                      if (
                        Math.abs(aiMotoX - veh.x) < 0.44 + veh.halfWidth * 0.78 &&
                        Math.abs(aiMotoZ - veh.z) < 0.88 + veh.halfLength * 0.86
                      ) {
                        sound.playCrash();
                        sound.playMotoboyFunnyScream();
                        cameraTrauma = Math.max(cameraTrauma, 0.78);
                        playerMotoInstance?.triggerRiderSquash(1.1);
                        triggerCustomColorBurst(aiMotoX, 0.88, aiMotoZ, 0xfef08a, 0xef4444, 24);
                        aiCurbScrapeMeter = 0;
                        aiCurbFallTimer = 0;
                        aiCurbTipRoll = 0;
                        aiCurbBarWobble = 0;
                        playerMotoInstance?.setRiderKnockoutFall(0);
                        aiMotoHp = Math.max(0, aiMotoHp - 2);

                        if (aiMotoHp <= 0) {
                          triggerCarameloVictoryFinale(leadCaramelo?.spec.id !== 'caramelo_super');
                        } else {
                          let safeIdx = 1;
                          let lowestDanger = _aiLaneDanger[1];
                          for (let li = 0; li < 3; li++) {
                            if (_aiLaneDanger[li] < lowestDanger) {
                              lowestDanger = _aiLaneDanger[li];
                              safeIdx = li;
                            }
                          }
                          aiMotoLane = _aiLaneList[safeIdx];
                          aiMotoX = laneToX(aiMotoLane);
                          aiSmoothTargetX = aiMotoX;
                          aiMotoVelX = 0;
                          aiMotoZ = -15.2;
                          aiMotoRespawnTimer = 2.05;
                          carameloBitePhase = 'pursuing';
                          chasePressure = 0.06;
                          aiMotoEscapeVel = 4.2;
                          aiMotoEscapeTimer = 1.1;
                          triggerCustomColorBurst(aiMotoX, 0.92, aiMotoZ, 0x38bdf8, 0xfef08a, 18);
                        }
                        emitHud(true);
                        break;
                      }
                    }
                  }
                } else if (carameloBitePhase === 'curb_fall') {
                  // Moto caiu raspando na calçada -> desliza para trás permitindo que o Caramelo alcance e pegue!
                  aiCurbFallTimer -= dt;
                  bitePrepBlend = THREE.MathUtils.lerp(bitePrepBlend, 1.0, 1 - Math.exp(-7.0 * dt));
                  aiMotoZ = THREE.MathUtils.lerp(aiMotoZ, -2.55, 1 - Math.exp(-2.8 * dt));
                  aiCurbTipRoll = THREE.MathUtils.lerp(
                    aiCurbTipRoll,
                    aiCurbScrapeSide * 1.16,
                    1 - Math.exp(-9.5 * dt),
                  );
                  aiCurbBarWobble = Math.sin(elapsed * 22.0) * 0.26;
                  aiCurbSparkCooldown = Math.max(0, aiCurbSparkCooldown - dt);
                  if (aiCurbSparkCooldown <= 0) {
                    aiCurbSparkCooldown = 0.12;
                    triggerCustomColorBurst(aiMotoX, 0.22, aiMotoZ, 0xe5e7eb, 0xfbbf24, 3);
                  }
                  playerMotoInstance?.setRiderKnockoutFall(
                    THREE.MathUtils.clamp((2.15 - aiCurbFallTimer) * 1.8, 0.25, 0.92),
                  );

                  // Se o Caramelo encostar no motoboy caído, pega e morde automaticamente!
                  if (Math.abs(aiMotoZ) <= 3.15 && Math.abs(playerState.x - aiMotoX) <= 2.35) {
                    resolveCarameloPrecisionBite('perfect');
                  } else if (aiCurbFallTimer <= 0) {
                    aiCurbScrapeMeter = 0.22;
                    aiCurbTipRoll = 0;
                    aiCurbBarWobble = 0;
                    playerMotoInstance?.setRiderKnockoutFall(0);
                    aiMotoLane = 0;
                    aiSmoothTargetX = 0;
                    carameloBitePhase = 'escaping';
                    aiMotoEscapeVel = 1.6;
                    aiMotoEscapeTimer = 1.6;
                    chasePressure = 0.08;
                  }
                } else if (carameloBitePhase === 'precision') {
                  // Item 2 & 3: Aproximação gradual atrás/ao lado do Motoboy (NUNCA salta para a frente dele!)
                  aiCurbScrapeMeter = Math.max(0, aiCurbScrapeMeter - dt * 1.2);
                  aiCurbTipRoll = THREE.MathUtils.lerp(aiCurbTipRoll, 0, 1 - Math.exp(-10 * dt));
                  aiCurbBarWobble = 0;
                  bitePrepBlend = THREE.MathUtils.lerp(bitePrepBlend, 1.0, 1 - Math.exp(-8.5 * dt));
                  aiMotoZ = THREE.MathUtils.lerp(aiMotoZ, -2.05, 1 - Math.exp(-4.8 * dt));

                  // Oscilação contínua do marcador na Barra de Precisão (moderadamente mais rápida com <= 5 vidas!)
                  const sweepSpeed = THREE.MathUtils.lerp(3.65, 4.95, endgameScale);
                  precisionClock += dt;
                  precisionMarkerPhase += dt * sweepSpeed;
                  precisionMarkerValue = 0.5 - 0.5 * Math.cos(precisionMarkerPhase);

                  if (precisionClock >= 2.85) {
                    resolveCarameloPrecisionBite('miss');
                  }
                } else if (carameloBitePhase === 'impact_react') {
                  // Item 4: Motoboy reage primeiro ao impacto (achatado) antes de acelerar!
                  aiCurbTipRoll = THREE.MathUtils.lerp(aiCurbTipRoll, 0, 1 - Math.exp(-12 * dt));
                  aiCurbBarWobble = 0;
                  bitePrepBlend = THREE.MathUtils.lerp(bitePrepBlend, 0, 1 - Math.exp(-12.0 * dt));
                  impactReactTimer -= dt;
                  if (impactReactTimer <= 0) {
                    carameloBitePhase = 'escaping';
                    aiMotoEscapeVel = 0.8;
                  }
                } else if (carameloBitePhase === 'escaping') {
                  // Item 4: Aceleração progressiva e natural da moto ganhando distância considerável (Zero Teleporte!)
                  aiCurbScrapeMeter = Math.max(0, aiCurbScrapeMeter - dt * 0.55);
                  aiCurbTipRoll = THREE.MathUtils.lerp(aiCurbTipRoll, 0, 1 - Math.exp(-9 * dt));
                  aiCurbBarWobble = 0;
                  bitePrepBlend = THREE.MathUtils.lerp(bitePrepBlend, 0, 1 - Math.exp(-10.0 * dt));
                  const targetEscapeZ = -18.4;
                  if (aiMotoZ > targetEscapeZ + 0.35 && aiMotoEscapeTimer > 0) {
                    aiMotoEscapeVel = Math.min(13.8, aiMotoEscapeVel + 16.5 * dt);
                    aiMotoZ = Math.max(targetEscapeZ, aiMotoZ - aiMotoEscapeVel * dt);
                    aiEscapeWheelie = Math.min(0.28, aiMotoEscapeVel * 0.025);
                  } else {
                    aiMotoEscapeVel = Math.max(0, aiMotoEscapeVel - 22.0 * dt);
                    carameloBitePhase = 'pursuing';
                    chasePressure = 0.08;
                  }
                } else if (carameloBitePhase === 'brawl_leap') {
                  // Item 6 (Etapa 1): Grande Salto Cômico em direção ao Motoboy!
                  bitePrepBlend = 0;
                  brawlClock += dt;
                  aiMotoX = THREE.MathUtils.lerp(aiMotoX, brawlCenterX, 1 - Math.exp(-10.0 * dt));
                  aiMotoZ = THREE.MathUtils.lerp(aiMotoZ, brawlCenterZ, 1 - Math.exp(-10.0 * dt));
                  if (brawlClock >= 0.38) {
                    carameloBitePhase = 'brawl_cloud';
                    brawlClock = 0;
                    initBrawlFlyingParts();
                    brawlFinaleRig.root.visible = true;
                    sound.playCartoonBrawlFinale();
                    cameraTrauma = 0.92;
                    emitHud(true);
                  }
                } else if (carameloBitePhase === 'brawl_cloud') {
                  // Item 6 (Etapa 2): Nuvem Branca de Poeira Volumétrica Crescendo + Peças da Moto Voando e Quicando!
                  brawlClock += dt;
                  brawlFinaleRig.root.visible = inspectedId === null;
                  const bCurveDist = Math.max(0, -(brawlCenterZ - WORLD_CURVE_START_Z));
                  const bRoadY = -curveY * bCurveDist * bCurveDist;
                  brawlFinaleRig.root.position.set(brawlCenterX, bRoadY, brawlCenterZ);

                  const cloudGrowth = THREE.MathUtils.lerp(
                    0.58,
                    1.62,
                    Math.min(1, brawlClock / 1.45),
                  );
                  const cloudFade = 1.0 - THREE.MathUtils.smoothstep(brawlClock, 2.25, 2.68);
                  brawlFinaleRig.dustCloudGroup.scale.setScalar(cloudGrowth);

                  for (let p = 0; p < brawlFinaleRig.dustPuffs.length; p++) {
                    const puff = brawlFinaleRig.dustPuffs[p];
                    const ang = puff.orbitAngle + brawlClock * puff.speed;
                    const wobbleR = puff.orbitRadius * (0.85 + 0.25 * Math.sin(brawlClock * 14.0 + p));
                    puff.group.position.set(
                      Math.cos(ang) * wobbleR,
                      puff.orbitHeight + Math.abs(Math.sin(brawlClock * 16.0 + p * 1.3)) * 0.28,
                      Math.sin(ang) * wobbleR * 0.82,
                    );
                    const sPulse = puff.baseScale * (0.9 + 0.22 * Math.sin(brawlClock * 20.0 + p));
                    puff.group.scale.setScalar(sPulse);
                    puff.mat.opacity = cloudFade;
                    puff.outMat.opacity = cloudFade;
                  }

                  for (let s = 0; s < brawlFinaleRig.comicSpikes.length; s++) {
                    const sp = brawlFinaleRig.comicSpikes[s];
                    const sAng = (s / brawlFinaleRig.comicSpikes.length) * Math.PI * 2 + brawlClock * 6.5;
                    const pop = Math.max(0, Math.sin(brawlClock * 18.0 + s * 2.1)) * cloudFade;
                    sp.position.set(
                      Math.cos(sAng) * 1.15,
                      0.75 + Math.sin(brawlClock * 12.0 + s) * 0.38,
                      Math.sin(sAng) * 0.95,
                    );
                    sp.rotation.set(brawlClock * 9.0, sAng, brawlClock * 7.0);
                    sp.scale.setScalar(0.5 + pop * 1.35);
                  }

                  for (let k = 0; k < brawlFinaleRig.flyingParts.length; k++) {
                    const part = brawlFinaleRig.flyingParts[k];
                    const st = brawlPartState[k];
                    if (!st.launched) {
                      if (brawlClock >= st.launchDelay) {
                        st.launched = true;
                        part.group.visible = true;
                        cameraTrauma = Math.max(cameraTrauma, 0.38);
                      } else {
                        continue;
                      }
                    }
                    st.vy -= 21.5 * dt;
                    st.x += st.vx * dt;
                    st.y += st.vy * dt;
                    st.z += st.vz * dt;
                    if (st.y < part.radius) {
                      st.y = part.radius;
                      st.vy = Math.abs(st.vy) * part.restitution;
                      st.vx *= 0.85;
                      st.vz *= 0.85;
                    }
                    part.group.position.set(st.x, st.y, st.z);
                    part.group.rotation.x += st.rx * dt;
                    part.group.rotation.y += st.ry * dt;
                    part.group.rotation.z += st.rz * dt;
                  }

                  if (brawlClock >= 2.68) {
                    brawlFinaleRig.root.visible = false;
                    motoboysDefeated += 1;
                    playerState = {
                      ...playerState,
                      coins: playerState.coins + 15,
                      score: playerState.score + 2500,
                    };
                    onBoneCollectedRef.current?.(
                      difficultyRef.current === 'infinite' ? 50 : 500,
                      'bite',
                    );
                    sound.playWin();
                    const finalSnap = buildHudSnapshot();
                    onHudUpdateRef.current(finalSnap);
                    const winReasonPt =
                      difficultyRef.current === 'infinite'
                        ? 'VITÓRIA NO MODO INFINITO! Todos os Corações Mordidos!'
                        : 'VITÓRIA! Motoboy Capturado pelo Caramelo!';
                    onGameOverRef.current(
                      finalSnap,
                      localizeCrashOrEndReason(winReasonPt, getLanguage()),
                    );
                  }
                }
              }

              leadCaramelo?.setBitePrepFactor(bitePrepBlend);

              if (
                carameloBitePhase !== 'brawl_leap' &&
                carameloBitePhase !== 'brawl_cloud' &&
                carameloBitePhase !== 'curb_fall'
              ) {
                const springStiffness = aiCurbScrapeMeter > 0.25 ? 20.0 : 25.0;
                const springDamping = 8.6;
                const aiSpring = (aiSmoothTargetX - aiMotoX) * springStiffness - aiMotoVelX * springDamping;
                aiMotoVelX += aiSpring * dt;
                aiMotoX = THREE.MathUtils.clamp(aiMotoX + aiMotoVelX * dt, -4.9, 4.9);
              } else if (carameloBitePhase === 'curb_fall') {
                aiMotoVelX *= Math.exp(-6.0 * dt);
              }
              const aiSteerLean = THREE.MathUtils.clamp((aiMotoVelX / 5.8) * 1.25, -1.0, 1.0);

              // Verifica distância para ativar Botão MORDER + Visão Térmica Infravermelha APENAS nas 2 pernas!
              const distToMotoZ = Math.abs(aiMotoZ);
              const distToMotoX = Math.abs(playerState.x - aiMotoX);
              const closeEnoughToBite =
                !isHeliCarryingNow &&
                ((carameloBitePhase === 'pursuing' &&
                  distToMotoZ <= 7.2 &&
                  distToMotoX <= 2.35) ||
                carameloBitePhase === 'curb_fall');
              const prevBiteReady = isBiteCurrentlyReady;
              isBiteCurrentlyReady =
                carameloBitePhase === 'curb_fall' || (closeEnoughToBite && biteCooldownTimer <= 0);
              if (prevBiteReady !== isBiteCurrentlyReady) {
                emitHud(true);
              }

              const targetThermal =
                carameloBitePhase === 'precision' || carameloBitePhase === 'curb_fall' || closeEnoughToBite
                  ? 1.0
                  : carameloBitePhase === 'pursuing' && distToMotoZ <= 8.6 && distToMotoX <= 2.85
                  ? 0.35
                  : 0.0;
              thermalVisionBlend = THREE.MathUtils.lerp(
                thermalVisionBlend,
                targetThermal,
                1 - Math.exp(-10.0 * dt),
              );

              if (playerMotoInstance) {
                playerMotoInstance.setRiderThermalVision(thermalVisionBlend);
                // Na cutscene de entrada do Modo Caramelo, o Motoboy entra por trás (+Z) e acelera para a frente (-Z) sem atravessar o cachorro!
                const effectiveAiZ = isIntroCutscene
                  ? THREE.MathUtils.lerp(aiMotoZ, 1.35, introMotoOffsetZ / 2.65)
                  : aiMotoZ;
                const aiSurf = sampleRoadSurfaceTransform(effectiveAiZ);
                playerMotoInstance.root.visible =
                  isPlayingOrPaused &&
                  !isCrashing &&
                  inspectedId === null &&
                  carameloBitePhase !== 'brawl_cloud' &&
                  (aiMotoRespawnTimer <= 0 || Math.floor(aiMotoRespawnTimer * 18) % 2 === 0);
                if (playerMotoInstance.root.visible) {
                  playerMotoInstance.root.position.set(
                    aiMotoX + aiSurf.xOffset,
                    aiSurf.yOffset,
                    effectiveAiZ,
                  );
                  playerMotoInstance.root.rotation.set(aiSurf.pitchX, aiSurf.yawY, 0);
                  const curbFallBrakeFactor =
                    carameloBitePhase === 'curb_fall'
                      ? Math.max(0, aiCurbFallTimer / 2.15) * 0.35
                      : 1.0;
                  playerMotoInstance.update(
                    dt,
                    isActivelyRunning
                      ? (effectiveGroundSpeed + aiMotoEscapeVel * 0.85) * curbFallBrakeFactor
                      : 0,
                    aiSteerLean,
                    carameloBitePhase === 'curb_fall' ? 0 : aiEscapeWheelie || introWheelieFlare,
                    aiCurbTipRoll,
                    aiCurbBarWobble,
                  );
                }
              }

              // Progresso da rota de fuga do Motoboy até a bandeira final no Modo Caramelo (todas as dificuldades!)
              if (
                isActivelyRunning &&
                !isIntroCutscene &&
                !isCrashing &&
                specialEndSequence === 'none' &&
                carameloBitePhase !== 'brawl_leap' &&
                carameloBitePhase !== 'brawl_cloud' &&
                aiMotoHp > 0
              ) {
                const escapeCurbSlowFactor = carameloBitePhase === 'curb_fall' ? 0.35 : 1.0;
                const activeMeatBonus =
                  !isMotoMode && meatBoostTimer > 0
                    ? 7.6 * Math.min(1, meatBoostTimer / 0.85)
                    : 0;
                const escapeRateMs =
                  (Math.max(9.0, effectiveGroundSpeed - activeMeatBonus * 0.65) +
                    Math.max(0, aiMotoEscapeVel * 0.72)) *
                  escapeCurbSlowFactor;
                aiEscapeDistanceMeters = Math.min(
                  aiEscapeGoalMeters,
                  aiEscapeDistanceMeters + escapeRateMs * simDt,
                );
                if (aiEscapeDistanceMeters >= aiEscapeGoalMeters) {
                  if (difficultyRef.current === 'infinite') {
                    // No Modo Infinito do Caramelo a perseguição continua em loop infinito!
                    aiEscapeDistanceMeters = 0;
                    emitHud(true);
                  } else {
                    carameloBitePhase = 'pursuing';
                    leadCaramelo?.setBitePrepFactor(0);
                    leadCaramelo?.setFireBreathState('idle', 0);
                    leadCaramelo?.setEyeLaserState('idle', 0);
                    specialEndSequence = 'pizza_escape';
                    specialEndClock = 0;
                    escapeBikeZ = aiMotoZ;
                    escapeBikeStartX = aiMotoX;
                    escapeDogStartZ = 0.0;
                    escapeSadWhimperPlayed = false;
                    specialEndReason = 'DERROTA! O Motoboy cruzou a bandeira final e escapou!';
                    emitHud(true);
                  }
                }
              }

              // Item 11: Caramelo Jogável executando ataques sem avanço ou mudança brusca artificial de posição!
              if (leadCaramelo) {
                leadCaramelo.root.visible =
                  isPlayingOrPaused &&
                  !isCrashing &&
                  inspectedId === null &&
                  invulnBlinkVisible &&
                  carameloBitePhase !== 'brawl_cloud';

                let dogPosX = playerState.x;
                let dogPosY = playerState.y;
                let dogPosZ = isIntroCutscene ? introDogOffsetZ * 1.15 : 0;
                const isSuperPlayerDog = leadCaramelo.spec.id === 'caramelo_super';

                if (carameloBitePhase === 'precision') {
                  // Mantém a posição natural de corrida do Caramelo (sem avanço brusco artificial)
                  dogPosX = playerState.x;
                  dogPosZ = 0;
                  if (isSuperPlayerDog) {
                    _carameloEyeLaserTarget.set(aiMotoX, 0.94, aiMotoZ + 0.22);
                    leadCaramelo.setEyeLaserState(
                      'charge',
                      Math.min(1, precisionClock / 0.48),
                      _carameloEyeLaserTarget,
                    );
                  }
                } else if (biteStrikeTimer > 0) {
                  const strikeArc = isSuperPlayerDog
                    ? 0
                    : Math.sin((1.0 - biteStrikeTimer / 0.34) * Math.PI);
                  dogPosX = playerState.x;
                  dogPosY = playerState.y + strikeArc * 0.14;
                  dogPosZ = 0;
                } else if (carameloBitePhase === 'brawl_leap') {
                  const leapU = Math.min(1, brawlClock / 0.38);
                  dogPosX = THREE.MathUtils.lerp(brawlStartX, brawlCenterX, leapU);
                  dogPosZ = THREE.MathUtils.lerp(brawlStartZ, brawlCenterZ + 0.32, leapU);
                  dogPosY = isSuperPlayerDog ? 0 : Math.sin(leapU * Math.PI) * 1.48;
                }

                if (isSuperPlayerDog) {
                  if (carameloEyeLaserTimer > 0) {
                    carameloEyeLaserTimer = Math.max(0, carameloEyeLaserTimer - dt);
                    const laserNorm = 1.0 - carameloEyeLaserTimer / CARAMELO_EYE_LASER_DUR;
                    if (!carameloEyeLaserMissed) {
                      _carameloEyeLaserTarget.set(aiMotoX, 0.96, aiMotoZ + 0.22);
                    }
                    if (laserNorm < 0.72) {
                      leadCaramelo.setEyeLaserState('blast', laserNorm / 0.72, _carameloEyeLaserTarget);
                    } else {
                      leadCaramelo.setEyeLaserState(
                        'dissipate',
                        (laserNorm - 0.72) / 0.28,
                        _carameloEyeLaserTarget,
                      );
                    }
                  } else if (carameloBitePhase !== 'precision') {
                    leadCaramelo.setEyeLaserState('idle', 0);
                  }
                } else if (isDiaboCarameloId(leadCaramelo.spec.id)) {
                  if (carameloBitePhase === 'precision') {
                    _carameloFireTarget.set(aiMotoX, 0.96, aiMotoZ + 0.18);
                    leadCaramelo.setFireBreathState('charge', Math.min(1, precisionClock / 0.48), _carameloFireTarget);
                  } else if (diaboFireMissTimer > 0) {
                    const missNorm = 1.0 - diaboFireMissTimer / 0.68;
                    if (missNorm < 0.72) {
                      leadCaramelo.setFireBreathState('blast', missNorm / 0.72, _carameloFireTarget);
                    } else {
                      leadCaramelo.setFireBreathState('dissipate', (missNorm - 0.72) / 0.28, _carameloFireTarget);
                    }
                  } else if (biteStrikeTimer > 0) {
                    _carameloFireTarget.set(aiMotoX, 0.96, aiMotoZ + 0.18);
                    const blastU = THREE.MathUtils.clamp(1.0 - biteStrikeTimer / 0.34, 0, 1);
                    if (blastU < 0.72) {
                      leadCaramelo.setFireBreathState('blast', blastU / 0.72, _carameloFireTarget);
                    } else {
                      leadCaramelo.setFireBreathState('dissipate', (blastU - 0.72) / 0.28, _carameloFireTarget);
                    }
                  } else if (carameloBitePhase === 'brawl_leap') {
                    _carameloFireTarget.set(aiMotoX, 0.96, aiMotoZ + 0.18);
                    leadCaramelo.setFireBreathState('blast', Math.min(1, brawlClock / 0.38), _carameloFireTarget);
                  } else {
                    leadCaramelo.setFireBreathState('idle', 0);
                  }
                }

                if (leadCaramelo.root.visible) {
                  const dogSurf = sampleRoadSurfaceTransform(dogPosZ);
                  leadCaramelo.root.position.set(dogPosX + dogSurf.xOffset, dogPosY + dogSurf.yOffset, dogPosZ);
                  leadCaramelo.root.rotation.set(dogSurf.pitchX, dogSurf.yawY, heliSwayRoll);
                  leadCaramelo.update(
                    dt,
                    isActivelyRunning ? Math.max(8.5, effectiveGroundSpeed) : 0,
                    steerLean,
                    dogPosY,
                    playerState.isRolling,
                  );

                  // Cadência de passos na corrida / pulso sutil de flutuação do Super Cão
                  if (
                    isActivelyRunning &&
                    !isIntroCutscene &&
                    !playerState.isJumping &&
                    playerState.y <= 0.02 &&
                    !playerState.isRolling &&
                    carameloBitePhase !== 'brawl_leap' &&
                    carameloBitePhase !== 'brawl_cloud'
                  ) {
                    if (isSuperPlayerDog) {
                      hoverPulseAccum += dt;
                      if (hoverPulseAccum >= 0.48) {
                        hoverPulseAccum = 0;
                        sound.playHoverPulseSfx();
                      }
                    } else {
                      const stepCycleIdx = Math.floor(gaitCycle / Math.PI);
                      if (stepCycleIdx !== lastFootstepCycleIdx) {
                        lastFootstepCycleIdx = stepCycleIdx;
                        const groundSurface: 'asphalt' | 'sand' | 'inferno' = isInferno
                          ? 'inferno'
                          : isPraia
                          ? 'sand'
                          : 'asphalt';
                        sound.playFootstepSfx(
                          groundSurface,
                          THREE.MathUtils.clamp((effectiveGroundSpeed - 10) / 16, 0, 1),
                        );
                      }
                    }
                  }
                }
              }
            }

            // Atualização dos Rigs dos Poderes Especiais (Imunidade Espectral Azulada, Renascimento Dourado e Helicóptero Brasileiro)
            {
              const heroSurf = sampleRoadSurfaceTransform(0);
              const heroWorldX = playerState.x + heroSurf.xOffset;
              const heroWorldY = playerState.y + heroSurf.yOffset;
              immunityShieldRig.root.visible = false;
              const reviveEffectNow =
                reviveRebirthTimer > 0 &&
                isPlayingOrPaused &&
                !isCrashing &&
                inspectedId === null &&
                !inBrawlFinale;
              reviveRebirthGroup.visible = reviveEffectNow;
              if (reviveEffectNow) {
                const rebirthT = THREE.MathUtils.clamp(
                  1 - reviveRebirthTimer / REVIVE_REBIRTH_DURATION,
                  0,
                  1,
                );
                reviveRebirthGroup.position.set(heroWorldX, Math.max(0.02, heroWorldY * 0.25), 0);
                reviveRebirthGroup.rotation.y = elapsed * 4.8;
                const groundScale = 0.88 + Math.sin(Math.min(1, rebirthT * 1.45) * Math.PI) * 1.35 + rebirthT * 0.65;
                reviveGroundRing.scale.setScalar(groundScale);
                reviveRingMat.opacity = THREE.MathUtils.clamp((1 - rebirthT) * 1.15, 0, 0.92);
                reviveHaloRing.position.y =
                  Math.max(0.25, heroWorldY * 0.75) + 0.45 + rebirthT * 1.95;
                reviveHaloRing.scale.setScalar(1.0 + Math.sin(rebirthT * Math.PI) * 0.72);
                reviveHaloMat.opacity = THREE.MathUtils.clamp((1 - rebirthT) * 1.1, 0, 0.9);
                reviveBeamMat.opacity = THREE.MathUtils.clamp((1 - rebirthT) * 0.78, 0, 0.56);
                for (let rp = 0; rp < revivePillars.length; rp++) {
                  const pMesh = revivePillars[rp];
                  pMesh.scale.set(
                    1 + (1 - rebirthT) * 0.45,
                    0.55 + Math.sin(Math.min(1, rebirthT * 1.2) * Math.PI) * 0.95,
                    1 + (1 - rebirthT) * 0.45,
                  );
                }
              }
              const spectralActiveNow =
                immunityPowerTimer > 0.05 &&
                isPlayingOrPaused &&
                !isCrashing &&
                inspectedId === null &&
                !inBrawlFinale;
              syncSpectralGhostForRoot(
                playerMotoInstance?.root,
                Boolean(spectralActiveNow && isMotoMode),
                elapsed,
                immunityPowerTimer,
              );
              syncSpectralGhostForRoot(
                leadCaramelo?.root,
                Boolean(spectralActiveNow && !isMotoMode),
                elapsed,
                immunityPowerTimer,
              );

              if (
                heliStage !== 'inactive' &&
                isPlayingOrPaused &&
                !isCrashing &&
                inspectedId === null &&
                !inBrawlFinale
              ) {
                rescueHeliRig.root.visible = true;
                rescueHeliRig.root.position.copy(heliPos);
                if (isMotoMode) {
                  _heliLeftAnchor.set(heroWorldX - 0.38, heroWorldY + 0.94, -0.05);
                  _heliRightAnchor.set(heroWorldX + 0.38, heroWorldY + 0.94, -0.05);
                } else {
                  _heliLeftAnchor.set(heroWorldX - 0.28, heroWorldY + 0.62, 0.02);
                  _heliRightAnchor.set(heroWorldX + 0.28, heroWorldY + 0.62, 0.02);
                }
                rescueHeliRig.updateFlight({
                  dt,
                  elapsed,
                  rotorPower: 1.0,
                  rollBank: heliBankRoll,
                  pitchTilt: heliPitchTilt,
                  yawAngle: heliYawAngle,
                  ropeExtend01: heliRopeExt01,
                  hookClamped01: heliHookClamped01,
                  leftWorldTarget: _heliLeftAnchor,
                  rightWorldTarget: _heliRightAnchor,
                });
              } else {
                rescueHeliRig.root.visible = false;
              }
            }

            // 3) Fumaça Cartoon colada na ponteira do escapamento (sem partículas de poeira no chão)
            if (inspectedId === null && carameloBitePhase !== 'brawl_cloud') {
              updateBikeExhaustAndDirt(
                dt,
                isMotoMode ? playerState.x : aiMotoX,
                isMotoMode ? playerState.y : 0,
                effectiveGroundSpeed,
                steerLean,
                steerVelocityX,
                totalPitch,
                isActivelyRunning,
                isMotoMode,
              );
            } else {
              exhaustInstanced.visible = false;
            }

            // Perspectiva panorâmica da Praia: ângulo elevado acima dos carros/ônibus enquadrando mar/areia à direita e todas as 3 pistas!
            const motoGameplayCamY =
              (isPraia ? 3.06 : 2.14) + playerState.y * 0.35 + shakeY + wheelieRatio * 0.14;
            const motoGameplayCamZ = (isPraia ? 4.92 : 4.48) + wheelieRatio * 0.24;
            const motoGameplayLookY =
              (isPraia ? 1.18 : 1.24) + playerState.y * 0.18 + wheelieRatio * 0.2;
            const motoGameplayLookZ = isPraia ? -35 : -32;

            if (isMotoMode) {
              _camTargetPos.set(
                playerState.x * 0.72 + (isPraia ? -1.18 : 0) + shakeX,
                motoGameplayCamY,
                motoGameplayCamZ,
              );
              _camLookAt.set(
                playerState.x * (isPraia ? 0.52 : 0.45) + (isPraia ? 1.15 : 0) + steerVelocityX * 0.05,
                motoGameplayLookY,
                motoGameplayLookZ,
              );

              // Efeito cinematográfico suave da câmera afastando e se esticando para trás durante a empinada (grau)!
              if (wheelieShoulderZoomBlend > 0.005) {
                _camTargetPos.z += 0.95 * wheelieShoulderZoomBlend; // Afasta suavemente para trás (sem exagero)
                _camTargetPos.y += 0.16 * wheelieShoulderZoomBlend; // Sobe ligeiramente mantendo a visão ampla da moto empinada
                _camLookAt.y += 0.12 * wheelieShoulderZoomBlend;
              }

              // Item 1: Enquadramento Dinâmico acompanhando o braço e a trajetória da Pizza em Câmera Lenta!
              if (pizzaSlowMoTimer > 0 || flyingPizzaState.active) {
                const slowBlend = Math.sin(
                  Math.min(1, (0.68 - pizzaSlowMoTimer) / 0.68) * Math.PI
                );
                const sideDir = flyingPizzaState.sideSign;
                _camTargetPos.x += sideDir * 0.58 * slowBlend;
                _camTargetPos.y -= 0.24 * slowBlend;
                _camTargetPos.z -= 0.88 * slowBlend;
                if (flyingPizzaState.active) {
                  _camLookAt.x = THREE.MathUtils.lerp(
                    _camLookAt.x,
                    flyingPizzaBoxMesh.position.x * 0.72,
                    slowBlend * 0.75
                  );
                  _camLookAt.y = THREE.MathUtils.lerp(
                    _camLookAt.y,
                    flyingPizzaBoxMesh.position.y,
                    slowBlend * 0.65
                  );
                  _camLookAt.z = THREE.MathUtils.lerp(
                    _camLookAt.z,
                    flyingPizzaBoxMesh.position.z - 8.5,
                    slowBlend * 0.55
                  );
                }
              }
            } else if (
              carameloBitePhase === 'brawl_leap' ||
              carameloBitePhase === 'brawl_cloud'
            ) {
              // Enquadramento cinematográfico cômico para a nuvem de poeira e peças voando!
              _camTargetPos.set(
                brawlCenterX * 0.55 + shakeX,
                2.22 + shakeY,
                2.95,
              );
              _camLookAt.set(brawlCenterX * 0.85, 0.92, brawlCenterZ);
            } else if (carameloBitePhase === 'precision') {
              // Câmera levemente mais próxima valorizando a postura predatória de preparação da mordida!
              _camTargetPos.set(
                (playerState.x * 0.55 + aiMotoX * 0.22) + shakeX,
                1.72 + playerState.y * 0.3 + shakeY,
                3.18,
              );
              _camLookAt.set(
                aiMotoX * 0.55 + playerState.x * 0.2,
                0.98 + playerState.y * 0.15,
                -18,
              );
            } else if (
              biteStrikeTimer > 0 ||
              (carameloBitePhase === 'impact_react' && impactReactTimer > 0)
            ) {
              // Item 10: Aproximação curta de câmera com Zoom Diagonal dinâmico e cinematográfico no momento da mordida do Caramelo!
              const strikeEnv = Math.sin(
                Math.min(1, Math.max(biteStrikeTimer / 0.34, impactReactTimer / 0.28)) * Math.PI
              );
              const diagSide = playerState.x <= aiMotoX ? -1 : 1;
              _camTargetPos.set(
                playerState.x * 0.62 + aiMotoX * 0.25 + diagSide * 0.92 * strikeEnv + shakeX,
                (isPraia ? 1.82 : 1.58) - 0.26 * strikeEnv + playerState.y * 0.25 + shakeY,
                (isPraia ? 3.55 : 3.05) - 1.15 * strikeEnv,
              );
              _camLookAt.set(
                aiMotoX * 0.65 + playerState.x * 0.35,
                0.96 + 0.14 * strikeEnv,
                aiMotoZ * 0.85 - 2.2,
              );
            } else {
              const superFrameLiftY =
                !isMotoMode && leadCaramelo?.spec.id === 'caramelo_super' ? 0.12 : 0;
              const superFramePullZ =
                !isMotoMode && leadCaramelo?.spec.id === 'caramelo_super' ? 0.22 : 0;
              const portraitAntiSquashLiftY = isNarrowPortrait ? 0.18 : 0;
              const portraitAntiSquashPullZ = isNarrowPortrait ? 0.42 : 0;
              _camTargetPos.set(
                playerState.x * 0.72 + (isPraia ? -1.15 : 0) + shakeX,
                (isPraia ? 2.86 : 1.86) +
                  superFrameLiftY +
                  portraitAntiSquashLiftY +
                  playerState.y * 0.35 +
                  shakeY,
                (isPraia ? 4.46 : 3.72) +
                  superFramePullZ +
                  portraitAntiSquashPullZ -
                  (meatBoostTimer > 0 ? 0.18 : 0),
              );
              _camLookAt.set(
                (playerState.x * (isPraia ? 0.48 : 0.38) + aiMotoX * 0.14) +
                  (isPraia ? 1.12 : 0) +
                  steerVelocityX * 0.05,
                (isPraia ? 1.16 : 1.14) - (isNarrowPortrait ? 0.04 : 0) + playerState.y * 0.18,
                isPraia ? -34 : -32,
              );
            }

            if (heliCameraBlend > 0.005) {
              _camHeliPos.set(
                playerState.x * 0.48 + 0.95 + shakeX,
                5.2 + shakeY,
                11.8,
              );
              _camHeliLook.set(
                playerState.x * 0.38,
                3.85,
                -8.5,
              );
              _camTargetPos.lerp(_camHeliPos, heliCameraBlend);
              _camLookAt.lerp(_camHeliLook, heliCameraBlend);
            }

            // Resposta suave de mola da câmera ao aterrissar de saltos
            landingCamDipVel += (-landingCamDip * 44.0 - landingCamDipVel * 11.0) * dt;
            landingCamDip += landingCamDipVel * dt;
            _camTargetPos.y += landingCamDip * (1 - heliCameraBlend);

            // Anticlipping dinâmico da câmera: eleva suavemente acima de ônibus/caminhões que passam próximos (especialmente na Praia!)
            if (!isIntroCutscene && specialEndSequence === 'none' && heliCameraBlend < 0.25) {
              let neededCamClearY = 0;
              for (let ci = 0; ci < trafficPool.length; ci++) {
                const veh = trafficPool[ci];
                if (!veh.inUse || !veh.root.visible) continue;
                const vehSurf = sampleRoadSurfaceTransform(veh.z);
                const vehWorldX = veh.x + vehSurf.xOffset;
                const dxCam = Math.abs(_camTargetPos.x - vehWorldX);
                const marginX = veh.halfWidth + 0.95;
                const zRear = veh.z - veh.halfLength - 1.5;
                const zFront = veh.z + veh.halfLength + 1.2;
                if (dxCam < marginX && _camTargetPos.z >= zRear && _camTargetPos.z <= zFront) {
                  const safeRoofY = vehSurf.yOffset + veh.height + 0.92;
                  if (_camTargetPos.y < safeRoofY) {
                    const xBlend = THREE.MathUtils.clamp((marginX - dxCam) / 0.72, 0.35, 1.0);
                    const zNearEdge = Math.min(_camTargetPos.z - zRear, zFront - _camTargetPos.z);
                    const zBlend = THREE.MathUtils.clamp(zNearEdge / 0.95, 0.35, 1.0);
                    const liftNeeded = (safeRoofY - _camTargetPos.y) * Math.max(xBlend, zBlend);
                    if (liftNeeded > neededCamClearY) {
                      neededCamClearY = liftNeeded;
                    }
                  }
                }
              }
              const clearRate = neededCamClearY > camVehicleClearY ? 22.0 : 6.5;
              camVehicleClearY = THREE.MathUtils.lerp(
                camVehicleClearY,
                neededCamClearY,
                1 - Math.exp(-clearRate * dt),
              );
              if (camVehicleClearY > 0.005) {
                _camTargetPos.y += camVehicleClearY;
                _camLookAt.y -= camVehicleClearY * 0.08;
              }
            }

            // Mantém pixelRatio estável ao entrar na cutscene (sem resize/upscale repentino de buffer WebGL que trava quadros)
            cutsceneBoostActive = false;

            // Item 4 & 10: Cutscene de Entrada + inclinação cinematográfica suave em curvas + Zoom da Mordida!
            const biteDiagRoll =
              !isMotoMode && (biteStrikeTimer > 0 || carameloBitePhase === 'impact_react')
                ? (playerState.x <= aiMotoX ? -0.065 : 0.065) *
                  Math.min(1, Math.max(biteStrikeTimer / 0.34, impactReactTimer / 0.28))
                : 0;
            camRollImpulse *= Math.exp(-8.5 * dt);
            const targetBankRoll = THREE.MathUtils.clamp(
              -steerVelocityX * 0.0042 + camRollImpulse,
              -0.05,
              0.05,
            );
            camRollAngle = THREE.MathUtils.lerp(camRollAngle, targetBankRoll, 1 - Math.exp(-9.0 * dt));
            camera.up.set(biteDiagRoll + camRollAngle, 1, 0).normalize();
            if (isIntroCutscene) {
              const p = introProgress;
              // CUTSCENE CINEMATOGRÁFICA UNIVERSAL: Câmera de frente para o Caramelo em todos os modos!
              const dogX = leadCaramelo ? leadCaramelo.root.position.x : 0.45;
              const dogY = leadCaramelo ? leadCaramelo.root.position.y : 0.0;
              const dogZ = leadCaramelo ? leadCaramelo.root.position.z : (introDogOffsetZ + 1.95);

              const motoX = isMotoMode ? 0.0 : aiMotoX;
              const motoY = isPraia ? 1.18 : 1.12;
              const motoZ = introMotoOffsetZ + 1.15;

              if (p < 0.44) {
                // Fase 1: Tomada Heroica Baixa & Dinâmica de Frente (varredura lateral dramática no focinho/moto!)
                const sub1 = p / 0.44;
                const easeSub1 = 1.0 - Math.pow(1.0 - sub1, 2.2);
                const swayX = Math.sin(introCutsceneClock * 4.4) * 0.14 + Math.sin(introCutsceneClock * 11.5) * 0.03;
                const swayY = Math.cos(introCutsceneClock * 3.8) * 0.055;
                const rollAngle = Math.sin(introCutsceneClock * 3.5) * 0.055;
                camera.up.set(rollAngle, 1, 0).normalize();

                const lateralSweep = THREE.MathUtils.lerp(-0.62, 0.28, easeSub1);
                const frontCamX = dogX + lateralSweep + swayX;
                const frontCamY = dogY + THREE.MathUtils.lerp(0.42, 0.72, easeSub1) + swayY;
                const frontCamZ = dogZ - THREE.MathUtils.lerp(1.92, 2.95, easeSub1);
                camera.position.set(frontCamX, frontCamY, frontCamZ);

                currentCamLook.set(dogX, dogY + 0.62, dogZ - 0.15);
                camera.lookAt(currentCamLook);

                const introFov1 = getAspectBaseFov() + THREE.MathUtils.lerp(8.5, 4.0, easeSub1);
                if (Math.abs(camera.fov - introFov1) > 0.1) {
                  camera.fov = introFov1;
                  camera.updateProjectionMatrix();
                }
              } else if (p < 0.76) {
                // Fase 2: Grua em S cinematográfico revelando Cão + Motoboy acelerando na pista!
                const sub2 = (p - 0.44) / 0.32;
                const smoothSub2 = sub2 * sub2 * (3 - 2 * sub2);
                const swayRoll = Math.sin(smoothSub2 * Math.PI) * (isMotoMode ? -0.055 : 0.055);
                camera.up.set(swayRoll, 1, 0).normalize();

                const fromX = dogX + 0.28;
                const fromY = dogY + 0.72;
                const fromZ = dogZ - 2.95;
                const toX = isMotoMode ? 0.65 : -0.55;
                const toY = isPraia ? 1.88 : 1.74;
                const toZ = isPraia ? -4.35 : -3.95;
                const arcX = Math.sin(smoothSub2 * Math.PI) * (isMotoMode ? 2.35 : -2.25);

                camera.position.set(
                  THREE.MathUtils.lerp(fromX, toX, smoothSub2) + arcX,
                  THREE.MathUtils.lerp(fromY, toY, smoothSub2),
                  THREE.MathUtils.lerp(fromZ, toZ, smoothSub2),
                );
                currentCamLook.set(
                  THREE.MathUtils.lerp(dogX, motoX, smoothSub2),
                  THREE.MathUtils.lerp(dogY + 0.62, motoY, smoothSub2),
                  THREE.MathUtils.lerp(dogZ, motoZ - 1.2, smoothSub2),
                );
                camera.lookAt(currentCamLook);

                const introFov2 = getAspectBaseFov() + THREE.MathUtils.lerp(4.0, 7.0, Math.sin(smoothSub2 * Math.PI));
                if (Math.abs(camera.fov - introFov2) > 0.1) {
                  camera.fov = introFov2;
                  camera.updateProjectionMatrix();
                }
              } else {
                // Fase 3: Mergulho turbo suave encaixando perfeitamente na câmera da corrida!
                const sub3 = (p - 0.76) / 0.24;
                const smoothSub3 = 1.0 - Math.pow(1.0 - sub3, 3.0);
                camera.up.set(0, 1, 0);

                const fromX = isMotoMode ? 0.65 : -0.55;
                const fromY = isPraia ? 1.88 : 1.74;
                const fromZ = isPraia ? -4.35 : -3.95;
                const orbitX = Math.sin(smoothSub3 * Math.PI) * (isMotoMode ? 1.35 : -1.35);

                camera.position.set(
                  THREE.MathUtils.lerp(fromX, _camTargetPos.x, smoothSub3) + orbitX,
                  THREE.MathUtils.lerp(fromY, _camTargetPos.y, smoothSub3),
                  THREE.MathUtils.lerp(fromZ, _camTargetPos.z, smoothSub3),
                );
                currentCamLook.set(
                  THREE.MathUtils.lerp(motoX, _camLookAt.x, smoothSub3),
                  THREE.MathUtils.lerp(motoY, _camLookAt.y, smoothSub3),
                  THREE.MathUtils.lerp(motoZ - 1.2, _camLookAt.z, smoothSub3),
                );
                camera.lookAt(currentCamLook);

                const introFov3 = getAspectBaseFov() + (1.0 - smoothSub3) * 4.0;
                if (Math.abs(camera.fov - introFov3) > 0.1) {
                  camera.fov = introFov3;
                  camera.updateProjectionMatrix();
                }
              }
            } else {
              const camDamp = 1 - Math.exp(-8.5 * dt);
              camera.position.lerp(_camTargetPos, camDamp);
              currentCamLook.lerp(_camLookAt, camDamp);
              camera.lookAt(currentCamLook);
              if (
                isInferno &&
                hardcoreFinaleRig &&
                hardcoreGameplayMeteorsActive &&
                specialEndSequence === 'none' &&
                !isIntroCutscene
              ) {
                hardcoreFinaleRig.root.visible = inspectedId === null;
                const gmFeedback = hardcoreFinaleRig.updateGameplayMeteors(
                  elapsed,
                  dt,
                  0,
                  true,
                  (wx, wy, wz, strength) => {
                    triggerCustomColorBurst(wx, wy + 0.5, wz, 0xff2800, 0xff9e2c, strength > 1.1 ? 16 : 10);
                    sound.playMeteorRockCollapseSfx(strength > 1.15);
                    cameraTrauma = Math.max(cameraTrauma, 0.14);
                  },
                );
                if (meteorFlashLight) {
                  meteorFlashLight.position.copy(gmFeedback.flashPos);
                  meteorFlashLight.intensity = gmFeedback.flashIntensity * 14.0;
                }
                camera.position.x += gmFeedback.shakeX * 0.45;
                camera.position.y += gmFeedback.shakeY * 0.38;
              }
            }

            // Projeta a posição 3D na altura do tronco/guidão do Motoboy para alinhar o HUD e combos na mesma camada!
            camera.updateMatrixWorld();
            _heartProjVec
              .set(
                playerState.x,
                playerState.y + (isMotoMode ? 1.10 + wheelieRatio * 0.15 : 0.65),
                0,
              )
              .project(camera);
            const nextScreenX = THREE.MathUtils.clamp((_heartProjVec.x + 1) * 0.5, 0.14, 0.86);
            const nextScreenY = THREE.MathUtils.clamp((1 - _heartProjVec.y) * 0.5, 0.25, 0.78);
            if (
              Math.abs(nextScreenX - playerScreenPos.x) > 0.002 ||
              Math.abs(nextScreenY - playerScreenPos.y) > 0.002
            ) {
              playerScreenPos = { x: nextScreenX, y: nextScreenY };
            }

            // No Modo Caramelo, projeta os corações flutuantes diretamente sobre a cabeça do Motoboy IA!
            if (
              !isMotoMode &&
              activePhase === 'playing' &&
              (!isIntroCutscene || introCutsceneClock >= INTRO_CUTSCENE_DURATION * 0.65) &&
              !isCrashing &&
              specialEndSequence === 'none' &&
              carameloBitePhase !== 'brawl_cloud' &&
              playerMotoInstance?.root.visible
            ) {
              const effectiveProjAiZ = isIntroCutscene
                ? THREE.MathUtils.lerp(
                    aiMotoZ,
                    1.35,
                    Math.pow(1.0 - Math.min(1, introCutsceneClock / INTRO_CUTSCENE_DURATION), 2.35)
                  )
                : aiMotoZ;
              const aiHeadSurf = sampleRoadSurfaceTransform(effectiveProjAiZ);
              const aiHeadY =
                aiHeadSurf.yOffset + 2.28 - Math.min(0.62, Math.abs(aiCurbTipRoll) * 0.45);
              _motoboyHeadProjVec.set(aiMotoX + aiHeadSurf.xOffset, aiHeadY, effectiveProjAiZ).project(camera);
              const inFrontOfCam = _motoboyHeadProjVec.z < 1.0 && _motoboyHeadProjVec.z > -1.0;
              if (inFrontOfCam) {
                const mx = THREE.MathUtils.clamp((_motoboyHeadProjVec.x + 1) * 0.5, 0.09, 0.91);
                const my = THREE.MathUtils.clamp((1 - _motoboyHeadProjVec.y) * 0.5, 0.11, 0.74);
                if (
                  !motoboyScreenPos.visible ||
                  Math.abs(mx - motoboyScreenPos.x) > 0.0018 ||
                  Math.abs(my - motoboyScreenPos.y) > 0.0018
                ) {
                  motoboyScreenPos = { x: mx, y: my, visible: true };
                }
              } else if (motoboyScreenPos.visible) {
                motoboyScreenPos = { ...motoboyScreenPos, visible: false };
              }
            } else if (motoboyScreenPos.visible) {
              motoboyScreenPos = { ...motoboyScreenPos, visible: false };
            }

            hudEmitTimer += dt;
            emitHud(false);
          }
        }
      } else {
        // paused ou gameover
        keysDown.wheelie = false;
        wheelieHoldElapsed = 0;
        sound.stopProceduralBikeEngine();
        sound.stopSuperLaserChargeSfx();
        sound.stopHelicopterRescueAudio();
        const isPausedVisible = activePhase === 'paused' && !isCrashing;
        atmosGroup.visible = false;
        rescueHeliRig.root.visible = isPausedVisible && heliStage !== 'inactive' && inspectedId === null;
        immunityShieldRig.root.visible = false;
        reviveRebirthGroup.visible = false;
        const pausedSpectral =
          isPausedVisible && immunityPowerTimer > 0.05 && inspectedId === null;
        syncSpectralGhostForRoot(
          playerMotoInstance?.root,
          Boolean(pausedSpectral && isMotoMode),
          elapsed,
          immunityPowerTimer,
        );
        syncSpectralGhostForRoot(
          leadCaramelo?.root,
          Boolean(pausedSpectral && !isMotoMode),
          elapsed,
          immunityPowerTimer,
        );
        exhaustInstanced.visible = isMotoMode && isPausedVisible;
        waterSplashInstanced.visible = isPausedVisible;
        carameloWarnRig.root.visible = false;
        dangerGroundStrip.root.visible = false;
        if (activePhase !== 'paused') {
          brawlFinaleRig.root.visible = false;
          clearHeadBanknotes();
        }
        if (playerMotoInstance) {
          playerMotoInstance.root.visible =
            isPausedVisible && carameloBitePhase !== 'brawl_cloud';
        }
        if (leadCaramelo) {
          leadCaramelo.root.visible =
            isPausedVisible && carameloBitePhase !== 'brawl_cloud';
        }
      }

      if (activePhase !== 'title') {
        camera.updateMatrixWorld();
        camera.getWorldDirection(_camForwardVec);
        _projScreenMatrix.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
        _camFrustum.setFromProjectionMatrix(_projScreenMatrix);
        titleFrustumReady = false;
      }
      introFacingBackward =
        activePhase === 'playing' &&
        isIntroCutscene &&
        isIntroCameraFacingBackward(_camForwardVec.z);

      // Animate Coastal Beach Waves & Banner Airplanes when in Praia Map (sand particles removed cleanly)
      if (isPraia) {
        const frameMoveZ = isActivelyRunning ? effectiveGroundSpeed * dt : 0;
        beachAndOcean?.update(elapsed, frameMoveZ);
        if (!introFacingBackward) {
          if (airplaneFleet && airplaneFleet.group.visible) {
            airplaneFleet.update(elapsed);
          }
        }
      }

      // Araras 3D cinematográficas na cutscene do Caramelo e voando na Amazônia / Praias
      if (macawInstances.length > 0 && inspectedId === null) {
        for (let mi = 0; mi < macawInstances.length; mi++) macawInstances[mi].update(dt);
        if (isIntroCutscene && activePhase === 'playing') {
          macawGroup.visible = true;
          const ip = THREE.MathUtils.clamp(introCutsceneClock / INTRO_CUTSCENE_DURATION, 0, 1);
          if (!introMacawCryPlayed && ip > 0.12) {
            introMacawCryPlayed = true;
            brasilAmbience.sfx('parrot', -0.25, 0.9);
          }
          for (let mi = 0; mi < macawInstances.length; mi++) {
            const inst = macawInstances[mi];
            const t = THREE.MathUtils.clamp((ip - mi * 0.08) / 0.88, 0, 1);
            const side = mi === 0 ? 1 : -1;
            const mx = THREE.MathUtils.lerp(-5.8 * side, 5.4 * side, t) + Math.sin(t * Math.PI * 1.4) * 1.2 * side;
            const my = 1.65 + Math.sin(t * Math.PI) * 1.55 + mi * 0.48;
            const mz = THREE.MathUtils.lerp(-4.8, 1.4, t) - Math.sin(t * Math.PI) * 2.2;
            inst.root.position.set(mx, my, mz);
            inst.root.rotation.set(
              -0.14 * Math.cos(t * Math.PI),
              side > 0 ? Math.PI * 0.36 : -Math.PI * 0.36,
              side * -0.26 * Math.sin(t * Math.PI),
            );
          }
        } else if (isActivelyRunning && (isPraia || mapId === 'amazonia' || mapId === 'floripa' || mapId === 'pantanal')) {
          if (!beachMacawFlybyActive) {
            beachMacawNextTimer -= simDt;
            if (beachMacawNextTimer <= 0) {
              beachMacawFlybyActive = true;
              beachMacawFlybyClock = 0;
              beachMacawFlybyDir = Math.random() < 0.5 ? 1 : -1;
              beachMacawNextTimer = mapId === 'amazonia' ? 11 + Math.random() * 8 : 14 + Math.random() * 10;
              brasilAmbience.sfx('parrot', -beachMacawFlybyDir * 0.35, 0.75);
            }
          }
          if (beachMacawFlybyActive) {
            macawGroup.visible = true;
            beachMacawFlybyClock += dt;
            const k = beachMacawFlybyClock / 4.2;
            for (let mi = 0; mi < macawInstances.length; mi++) {
              const inst = macawInstances[mi];
              const t = THREE.MathUtils.clamp(k - mi * 0.08, 0, 1);
              const mx = beachMacawFlybyDir * THREE.MathUtils.lerp(-18, 18, t);
              const my = (mapId === 'amazonia' ? 4.8 : 6.4) + Math.sin(t * Math.PI) * 1.8 + mi * 0.75;
              const mz = THREE.MathUtils.lerp(-22, -9, t) - mi * 1.8;
              inst.root.position.set(mx, my, mz);
              inst.root.rotation.set(0.06, beachMacawFlybyDir > 0 ? Math.PI * 0.42 : -Math.PI * 0.42, -beachMacawFlybyDir * 0.22);
            }
            if (k >= 1.12) {
              beachMacawFlybyActive = false;
              macawGroup.visible = false;
            }
          } else {
            macawGroup.visible = false;
          }
        } else {
          macawGroup.visible = false;
        }
      } else {
        macawGroup.visible = false;
      }

      // Lagarto 3D cômico andando na câmera com barriga virada para os espectadores e pulando para o mato!
      if (lizardAmbushActive && cameraLizardAnim && inspectedId === null && specialEndSequence === 'none') {
        lizardAmbushClock += dt;
        cameraLizardAnim.update(dt);
        cameraLizardRig.visible = true;

        if (lizardAmbushClock < 1.35) {
          if (lizardPhaseClip !== 'walk') {
            lizardPhaseClip = 'walk';
            cameraLizardAnim.playClip('walk', { timeScale: 1.4, fade: 0.08 });
          }
          const k = lizardAmbushClock / 1.35;
          const easeK = 1 - Math.pow(1 - k, 2.2);
          const lx = THREE.MathUtils.lerp(-lizardExitDir * 0.78, 0.0, easeK);
          const ly = THREE.MathUtils.lerp(-0.42, -0.06, easeK) + Math.abs(Math.sin(lizardAmbushClock * 11)) * 0.035;
          const lz = THREE.MathUtils.lerp(-1.54, -1.36, easeK);
          cameraLizardRig.position.set(lx, ly, lz);
          // -PI/2 em X deixa a BARRIGA do lagarto virada para +Z (espectadores!)
          cameraLizardRig.rotation.set(
            -Math.PI / 2 + 0.14,
            Math.sin(lizardAmbushClock * 7.5) * 0.14,
            lizardExitDir * 0.42 + Math.sin(lizardAmbushClock * 10) * 0.08,
          );
        } else if (lizardAmbushClock < 2.38) {
          if (lizardPhaseClip !== 'idle') {
            lizardPhaseClip = 'idle';
            cameraLizardAnim.playClip('idle', { timeScale: 1.15, fade: 0.14 });
          }
          const tLook = lizardAmbushClock - 1.35;
          cameraLizardRig.position.set(Math.sin(tLook * 4.5) * 0.025, -0.05 + Math.sin(tLook * 3.2) * 0.02, -1.34);
          cameraLizardRig.rotation.set(
            -Math.PI / 2 + 0.24 + Math.sin(tLook * 6.0) * 0.10,
            Math.sin(tLook * 5.2) * 0.26,
            Math.sin(tLook * 4.2) * 0.22,
          );
        } else if (lizardAmbushClock < LIZARD_SHOW_DURATION) {
          if (lizardPhaseClip !== 'atac') {
            lizardPhaseClip = 'atac';
            cameraLizardAnim.playClip('atac', { timeScale: 1.55, fade: 0.08 });
            brasilAmbience.sfx('chirp', lizardExitDir * 0.4, 0.5);
          }
          const kj = (lizardAmbushClock - 2.38) / (LIZARD_SHOW_DURATION - 2.38);
          const easeJ = kj * kj;
          const lx = lizardExitDir * 1.65 * easeJ;
          const ly = -0.05 + Math.sin(kj * Math.PI) * 0.42 - easeJ * 0.62;
          const lz = -1.34 - easeJ * 1.9;
          cameraLizardRig.position.set(lx, ly, lz);
          cameraLizardRig.rotation.set(
            -Math.PI / 2 - kj * 0.85,
            lizardExitDir * 0.65,
            lizardExitDir * (-0.55 - kj * 0.6),
          );
        } else {
          lizardAmbushActive = false;
          lizardPhaseClip = '';
          cameraLizardRig.visible = false;
        }
      } else if (!lizardAmbushActive) {
        cameraLizardRig.visible = false;
      }

      // Unified Automatic LOD (LOD0/LOD1/LOD2), Distance Culling, Frustum Culling (Menu) & Camera-Direction Culling (Intro Cutscene)
      const isInspectingCatalog = inspectedId !== null;
      const menuCameraMoved =
        activePhase === 'title' &&
        (!titleStaticLodApplied ||
          isInspectingCatalog ||
          _lastMenuCullPos.distanceToSquared(camera.position) > 0.04 ||
          _lastMenuCullLook.distanceToSquared(currentCamLook) > 0.04 ||
          Math.abs(lastMenuCullFov - camera.fov) > 0.08);
      const shouldRunStaticLodPass = activePhase !== 'title' || menuCameraMoved;
      if (activePhase !== 'title') {
        titleStaticLodApplied = false;
        lastMenuCullFov = -1;
      } else if (isInspectingCatalog) {
        lastMenuCullFov = -1;
      } else if (menuCameraMoved) {
        titleStaticLodApplied = true;
        _lastMenuCullPos.copy(camera.position);
        _lastMenuCullLook.copy(currentCamLook);
        lastMenuCullFov = camera.fov;
      }

      const useMenuFrustumCull = activePhase === 'title' && !isInspectingCatalog && titleFrustumReady;
      const useIntroAheadCull = introFacingBackward && specialEndSequence === 'none';

      if (shouldRunStaticLodPass) {
      const perfLodStartMs = performance.now();
      const hidePropsOnHardcoreBeach =
        specialEndSequence === 'hardcore_moto_victory' &&
        hardcoreFinaleAct !== null &&
        hardcoreFinaleAct !== 'inferno_front_chase';
      const effCullScale = Math.max(0.82, activeCullScale);
      const scaledHouseCullZ = MAX_CULL_DISTANCE_HOUSE_Z * effCullScale;
      const scaledFavelaCullZ = MAX_CULL_DISTANCE_FAVELA_Z * effCullScale;
      const scaledPropCullZ = MAX_CULL_DISTANCE_PROP_Z * effCullScale;
      // Item 5: Desativa temporariamente a ocultação traseira durante a Cutscene de Entrada para exibir todo o cenário atrás dos personagens!
      const renderBehindCullZ = isIntroCutscene
        ? THREE.MathUtils.lerp(
            74.0,
            BEHIND_GAMEPLAY_CULL_Z,
            THREE.MathUtils.smoothstep(
              introCutsceneClock / INTRO_CUTSCENE_DURATION,
              0.56,
              0.90,
            ),
          )
        : specialEndSequence === 'hardcore_moto_victory'
        ? 120.0
        : BEHIND_GAMEPLAY_CULL_Z;

      for (let i = 0; i < activeHouseSlots.length; i++) {
        const slot = activeHouseSlots[i];
        if (hidePropsOnHardcoreBeach || (isInspectingCatalog && slot.z >= -26)) {
          slot.leftMesh.visible = false;
          slot.rightMesh.visible = false;
          continue;
        }
        if (
          useIntroAheadCull &&
          shouldCullAheadDuringIntro({
            camForwardZ: _camForwardVec.z,
            camPosZ: camera.position.z,
            objZ: slot.z,
            objRadiusZ: 9.5,
          })
        ) {
          slot.leftMesh.visible = false;
          slot.rightMesh.visible = false;
          continue;
        }
        if (specialEndSequence === 'hardcore_moto_victory') continue;
        const lodRes = computeObjectLodAndCulling(slot.z, 0, scaledHouseCullZ, renderBehindCullZ);
        const houseOpacity = computeHouseHorizonFadeFactor(slot.z, 0);
        const isHouseVisible = lodRes.visible && houseOpacity > 0.02;
        if (!isHouseVisible) {
          slot.leftMesh.visible = false;
          slot.rightMesh.visible = false;
          continue;
        }
        let showLeftHouse = true;
        let showRightHouse = true;
        if (useMenuFrustumCull) {
          const hs = sampleRoadSurfaceTransform(slot.z);
          showLeftHouse = isWorldSphereVisibleInCamera({
            frustum: _camFrustum,
            sphere: _cullSphere,
            worldX: -10.5 + hs.xOffset,
            worldY: 3.4 + hs.yOffset,
            worldZ: slot.z,
            radius: 11.2,
            camPosZ: camera.position.z,
            behindMargin: 3.5,
            maxDistanceAhead: scaledHouseCullZ,
            camForwardZ: _camForwardVec.z,
          });
          showRightHouse = isWorldSphereVisibleInCamera({
            frustum: _camFrustum,
            sphere: _cullSphere,
            worldX: 10.5 + hs.xOffset,
            worldY: 3.4 + hs.yOffset,
            worldZ: slot.z,
            radius: 11.2,
            camPosZ: camera.position.z,
            behindMargin: 3.5,
            maxDistanceAhead: scaledHouseCullZ,
            camForwardZ: _camForwardVec.z,
          });
        }
        const isLowPreset = graphicsPresetRef.current === 'low';
        const isLowMobile =
          deviceProfile.isMobile && (isLowPreset || deviceProfile.tier === 'low');
        const effectiveHouseLod = (isLowMobile || (isLowPreset && lodRes.distanceAhead > 14)
          ? Math.max(lodRes.lod, 1)
          : lodRes.lod) as 0 | 1 | 2 | 3;
        slot.leftMesh.visible = showLeftHouse;
        slot.rightMesh.visible = showRightHouse;
        if (showLeftHouse) {
          applyGroupLodState(slot.leftMesh, effectiveHouseLod, false);
          applyHouseDistanceOpacity(slot.leftMesh, 1.0, lodRes.distanceAhead);
        }
        if (showRightHouse) {
          applyGroupLodState(slot.rightMesh, effectiveHouseLod, false);
          applyHouseDistanceOpacity(slot.rightMesh, 1.0, lodRes.distanceAhead);
        }
        if ((showLeftHouse || showRightHouse) && isPraia && lodRes.animateSubNodes && lodRes.distanceAhead < 82) {
            if (slot.palmCrowns) {
              for (let p = 0; p < slot.palmCrowns.length; p++) {
                const crown = slot.palmCrowns[p];
                const phaseOffset = Number(crown.userData?.windPhase || 0) + slot.z * 0.08;
                crown.rotation.z = Math.sin(elapsed * 2.35 + phaseOffset) * 0.085;
                crown.rotation.x = Math.cos(elapsed * 1.85 + phaseOffset * 0.7) * 0.055;
              }
            }
            if (slot.billboards) {
              for (let b = 0; b < slot.billboards.length; b++) {
                const board = slot.billboards[b];
                const bPhase = Number(board.userData?.windPhase || 0) + slot.z * 0.05;
                board.rotation.z = Math.sin(elapsed * 1.9 + bPhase) * 0.014;
              }
            }
            if (slot.kites) {
              for (let k = 0; k < slot.kites.length; k++) {
                updateBeachKiteNode(slot.kites[k], elapsed + i * 0.65);
              }
            }
        }
      }

      if (isPraia) {
        for (let c = 0; c < condoSlots.length; c++) {
          const cSlot = condoSlots[c];
          if (
            useIntroAheadCull &&
            shouldCullAheadDuringIntro({
              camForwardZ: _camForwardVec.z,
              camPosZ: camera.position.z,
              objZ: cSlot.z,
              objRadiusZ: 15.0,
            })
          ) {
            cSlot.mesh.visible = false;
            continue;
          }
          const cLod = computeObjectLodAndCulling(
            cSlot.z,
            0,
            scaledHouseCullZ,
            renderBehindCullZ + 10.0,
          );
          const cFade = computeHouseHorizonFadeFactor(cSlot.z, 0);
          let condoVis = cLod.visible && cFade > 0.01 && !isInspectingCatalog;
          if (condoVis && useMenuFrustumCull) {
            const cs = sampleRoadSurfaceTransform(cSlot.z);
            condoVis = isWorldSphereVisibleInCamera({
              frustum: _camFrustum,
              sphere: _cullSphere,
              worldX: -26.0 + cs.xOffset,
              worldY: 8.5 + cs.yOffset,
              worldZ: cSlot.z,
              radius: 18.5,
              camPosZ: camera.position.z,
              behindMargin: 4.5,
              maxDistanceAhead: scaledHouseCullZ,
              camForwardZ: _camForwardVec.z,
            });
          }
          cSlot.mesh.visible = condoVis;
          if (cSlot.mesh.visible) {
            const effectiveCondoLod = (graphicsPresetRef.current === 'low' && cLod.distanceAhead > 14
              ? Math.max(cLod.lod, 1)
              : cLod.lod) as 0 | 1 | 2 | 3;
            applyGroupLodState(cSlot.mesh, effectiveCondoLod, false);
            applyHouseDistanceOpacity(cSlot.mesh, 1.0, cLod.distanceAhead);
          }
        }
      }

      for (let i = 0; i < favelaPairs.length; i++) {
        const fPair = favelaPairs[i];
        if (hidePropsOnHardcoreBeach) {
          fPair.leftFavela.visible = false;
          fPair.rightFavela.visible = false;
          continue;
        }
        if (
          useIntroAheadCull &&
          shouldCullAheadDuringIntro({
            camForwardZ: _camForwardVec.z,
            camPosZ: camera.position.z,
            objZ: fPair.z,
            objRadiusZ: 15.0,
          })
        ) {
          fPair.leftFavela.visible = false;
          fPair.rightFavela.visible = false;
          continue;
        }
        const lodRes = computeObjectLodAndCulling(fPair.z, 0, scaledFavelaCullZ, renderBehindCullZ);
        if (!lodRes.visible) {
          fPair.leftFavela.visible = false;
          fPair.rightFavela.visible = false;
          continue;
        }

        // Check if a 2-story foreground sobrado is standing in front of this hillside favela cluster
        let leftBlockedBySobrado = false;
        let rightBlockedBySobrado = false;
        for (let h = 0; h < activeHouseSlots.length; h++) {
          const hs = activeHouseSlots[h];
          if (Math.abs(hs.z - fPair.z) < 10.5) {
            if (HOUSE_VARIATIONS[hs.leftVarIndex].stories === 2) leftBlockedBySobrado = true;
            if (HOUSE_VARIATIONS[hs.rightVarIndex].stories === 2) rightBlockedBySobrado = true;
          }
        }

        const leftOcc = evaluateFavelaOcclusion(
          fPair.z,
          'left',
          playerState.x,
          leftBlockedBySobrado,
          renderBehindCullZ,
        );
        const rightOcc = evaluateFavelaOcclusion(
          fPair.z,
          'right',
          playerState.x,
          rightBlockedBySobrado,
          renderBehindCullZ,
        );

        const lowerFade = computeFavelaFadeOpacity(fPair.z, 0, false);
        const upperFade = computeFavelaFadeOpacity(fPair.z, 0, true);

        let showLeftFavela = !leftOcc.fullyOccluded && lowerFade > 0.02;
        let showRightFavela = !rightOcc.fullyOccluded && lowerFade > 0.02;
        if (useMenuFrustumCull && (showLeftFavela || showRightFavela)) {
          const fs = sampleRoadSurfaceTransform(fPair.z);
          if (showLeftFavela) {
            showLeftFavela = isWorldSphereVisibleInCamera({
              frustum: _camFrustum,
              sphere: _cullSphere,
              worldX: -24.0 + fs.xOffset,
              worldY: 8.5 + fs.yOffset,
              worldZ: fPair.z,
              radius: 19.5,
              camPosZ: camera.position.z,
              behindMargin: 5.0,
              maxDistanceAhead: scaledFavelaCullZ,
              camForwardZ: _camForwardVec.z,
            });
          }
          if (showRightFavela) {
            showRightFavela = isWorldSphereVisibleInCamera({
              frustum: _camFrustum,
              sphere: _cullSphere,
              worldX: 24.0 + fs.xOffset,
              worldY: 8.5 + fs.yOffset,
              worldZ: fPair.z,
              radius: 19.5,
              camPosZ: camera.position.z,
              behindMargin: 5.0,
              maxDistanceAhead: scaledFavelaCullZ,
              camForwardZ: _camForwardVec.z,
            });
          }
        }

        const isLowFavelaMobile =
          deviceProfile.isMobile &&
          (graphicsPresetRef.current === 'low' || deviceProfile.tier === 'low');
        const effectiveFavelaLod = (isLowFavelaMobile ||
        (graphicsPresetRef.current === 'low' && lodRes.distanceAhead > 14)
          ? Math.max(lodRes.lod, 1)
          : lodRes.lod) as 0 | 1 | 2 | 3;
        fPair.leftFavela.visible = showLeftFavela;
        if (fPair.leftFavela.visible) {
          applyGroupLodState(fPair.leftFavela, effectiveFavelaLod, leftOcc.lowerTierOccluded);
          applyFavelaDistanceOpacity(fPair.leftFavela, 1.0, 1.0);
        }

        fPair.rightFavela.visible = showRightFavela;
        if (fPair.rightFavela.visible) {
          applyGroupLodState(fPair.rightFavela, effectiveFavelaLod, rightOcc.lowerTierOccluded);
          applyFavelaDistanceOpacity(fPair.rightFavela, 1.0, 1.0);
        }
      }

      for (let i = 0; i < polePairs.length; i++) {
        const pair = polePairs[i];
        if (hidePropsOnHardcoreBeach) {
          pair.leftPole.visible = false;
          pair.rightPole.visible = false;
          continue;
        }
        if (
          useIntroAheadCull &&
          shouldCullAheadDuringIntro({
            camForwardZ: _camForwardVec.z,
            camPosZ: camera.position.z,
            objZ: pair.z,
            objRadiusZ: 4.5,
          })
        ) {
          pair.leftPole.visible = false;
          pair.rightPole.visible = false;
          continue;
        }
        if (specialEndSequence === 'hardcore_moto_victory') continue;
        const lodRes = computeObjectLodAndCulling(pair.z, 0, scaledPropCullZ, renderBehindCullZ);
        let leftPoleVis = lodRes.visible;
        let rightPoleVis = !isPraia && lodRes.visible;
        if (useMenuFrustumCull && (leftPoleVis || rightPoleVis)) {
          const ps = sampleRoadSurfaceTransform(pair.z);
          if (leftPoleVis) {
            leftPoleVis = isWorldSphereVisibleInCamera({
              frustum: _camFrustum,
              sphere: _cullSphere,
              worldX: -6.3 + ps.xOffset,
              worldY: 3.4 + ps.yOffset,
              worldZ: pair.z,
              radius: 5.2,
              camPosZ: camera.position.z,
              behindMargin: 2.5,
              maxDistanceAhead: scaledPropCullZ,
              camForwardZ: _camForwardVec.z,
            });
          }
          if (rightPoleVis) {
            rightPoleVis = isWorldSphereVisibleInCamera({
              frustum: _camFrustum,
              sphere: _cullSphere,
              worldX: 6.3 + ps.xOffset,
              worldY: 3.4 + ps.yOffset,
              worldZ: pair.z,
              radius: 5.2,
              camPosZ: camera.position.z,
              behindMargin: 2.5,
              maxDistanceAhead: scaledPropCullZ,
              camForwardZ: _camForwardVec.z,
            });
          }
        }
        const effectivePoleLod = (deviceProfile.isMobile &&
        (graphicsPresetRef.current === 'low' || deviceProfile.tier === 'low')
          ? Math.max(lodRes.lod, 1)
          : lodRes.lod) as 0 | 1 | 2 | 3;
        pair.leftPole.visible = leftPoleVis;
        pair.rightPole.visible = rightPoleVis;
        if (leftPoleVis) {
          applyGroupLodState(pair.leftPole, effectivePoleLod, false);
        }
        if (rightPoleVis) {
          applyGroupLodState(pair.rightPole, effectivePoleLod, false);
        }
      }

      for (let i = 0; i < orelhaoPairs.length; i++) {
        const oPair = orelhaoPairs[i];
        if (
          hidePropsOnHardcoreBeach ||
          (useIntroAheadCull &&
            shouldCullAheadDuringIntro({
              camForwardZ: _camForwardVec.z,
              camPosZ: camera.position.z,
              objZ: oPair.z,
              objRadiusZ: 3.5,
            }))
        ) {
          oPair.leftOrelhao.visible = false;
          oPair.rightOrelhao.visible = false;
          continue;
        }
        const lod = computeObjectLodAndCulling(oPair.z, 0, scaledPropCullZ, renderBehindCullZ);
        let leftOrVis =
          !isPraia && oPair.activeSide === 'left' && lod.visible && !isInspectingCatalog;
        let rightOrVis =
          !isPraia && oPair.activeSide === 'right' && lod.visible && !isInspectingCatalog;
        if (useMenuFrustumCull && (leftOrVis || rightOrVis)) {
          const os = sampleRoadSurfaceTransform(oPair.z);
          if (leftOrVis) {
            leftOrVis = isWorldSphereVisibleInCamera({
              frustum: _camFrustum,
              sphere: _cullSphere,
              worldX: -6.8 + os.xOffset,
              worldY: 1.5 + os.yOffset,
              worldZ: oPair.z,
              radius: 3.5,
              camPosZ: camera.position.z,
              behindMargin: 2.0,
              maxDistanceAhead: scaledPropCullZ,
              camForwardZ: _camForwardVec.z,
            });
          }
          if (rightOrVis) {
            rightOrVis = isWorldSphereVisibleInCamera({
              frustum: _camFrustum,
              sphere: _cullSphere,
              worldX: 6.8 + os.xOffset,
              worldY: 1.5 + os.yOffset,
              worldZ: oPair.z,
              radius: 3.5,
              camPosZ: camera.position.z,
              behindMargin: 2.0,
              maxDistanceAhead: scaledPropCullZ,
              camForwardZ: _camForwardVec.z,
            });
          }
        }
        oPair.leftOrelhao.visible = leftOrVis;
        oPair.rightOrelhao.visible = rightOrVis;
        if (oPair.leftOrelhao.visible) {
          applyGroupLodState(oPair.leftOrelhao, lod.lod, false);
        }
        if (oPair.rightOrelhao.visible) {
          applyGroupLodState(oPair.rightOrelhao, lod.lod, false);
        }
      }

      for (let i = 0; i < billboardPairs.length; i++) {
        const bPair = billboardPairs[i];
        if (hidePropsOnHardcoreBeach) {
          bPair.leftBillboard.visible = false;
          bPair.rightBillboard.visible = false;
          continue;
        }
        const leftLod = computeObjectLodAndCulling(
          bPair.leftZ,
          0,
          scaledHouseCullZ,
          renderBehindCullZ,
        );
        const rightLod = computeObjectLodAndCulling(
          bPair.rightZ,
          0,
          scaledHouseCullZ,
          renderBehindCullZ,
        );
        const leftFade = computeHouseHorizonFadeFactor(bPair.leftZ, 0);
        const rightFade = computeHouseHorizonFadeFactor(bPair.rightZ, 0);
        let leftBbVis =
          bPair.showLeft && leftLod.visible && leftFade > 0.02 && !isInspectingCatalog;
        let rightBbVis =
          bPair.showRight && rightLod.visible && rightFade > 0.02 && !isInspectingCatalog;
        if (leftBbVis && useIntroAheadCull) {
          leftBbVis = !shouldCullAheadDuringIntro({
            camForwardZ: _camForwardVec.z,
            camPosZ: camera.position.z,
            objZ: bPair.leftZ,
            objRadiusZ: 6.0,
          });
        }
        if (rightBbVis && useIntroAheadCull) {
          rightBbVis = !shouldCullAheadDuringIntro({
            camForwardZ: _camForwardVec.z,
            camPosZ: camera.position.z,
            objZ: bPair.rightZ,
            objRadiusZ: 6.0,
          });
        }
        if (useMenuFrustumCull) {
          if (leftBbVis) {
            const bls = sampleRoadSurfaceTransform(bPair.leftZ);
            leftBbVis = isWorldSphereVisibleInCamera({
              frustum: _camFrustum,
              sphere: _cullSphere,
              worldX: -11.2 + bls.xOffset,
              worldY: 4.5 + bls.yOffset,
              worldZ: bPair.leftZ,
              radius: 7.5,
              camPosZ: camera.position.z,
              behindMargin: 3.0,
              maxDistanceAhead: scaledHouseCullZ,
              camForwardZ: _camForwardVec.z,
            });
          }
          if (rightBbVis) {
            const brs = sampleRoadSurfaceTransform(bPair.rightZ);
            rightBbVis = isWorldSphereVisibleInCamera({
              frustum: _camFrustum,
              sphere: _cullSphere,
              worldX: 11.2 + brs.xOffset,
              worldY: 4.5 + brs.yOffset,
              worldZ: bPair.rightZ,
              radius: 7.5,
              camPosZ: camera.position.z,
              behindMargin: 3.0,
              maxDistanceAhead: scaledHouseCullZ,
              camForwardZ: _camForwardVec.z,
            });
          }
        }
        bPair.leftBillboard.visible = leftBbVis;
        bPair.rightBillboard.visible = rightBbVis;
        if (bPair.leftBillboard.visible) {
          const effLeftLod = (graphicsPresetRef.current === 'low' && leftLod.distanceAhead > 14
            ? Math.max(leftLod.lod, 1)
            : leftLod.lod) as 0 | 1 | 2 | 3;
          applyGroupLodState(bPair.leftBillboard, effLeftLod, false);
          applyHouseDistanceOpacity(bPair.leftBillboard, 1.0);
        }
        if (bPair.rightBillboard.visible) {
          const effRightLod = (graphicsPresetRef.current === 'low' && rightLod.distanceAhead > 14
            ? Math.max(rightLod.lod, 1)
            : rightLod.lod) as 0 | 1 | 2 | 3;
          applyGroupLodState(bPair.rightBillboard, effRightLod, false);
          applyHouseDistanceOpacity(bPair.rightBillboard, 1.0);
        }
      }

      for (let i = 0; i < sidewalkCaramelos.length; i++) {
        const sc = sidewalkCaramelos[i];
        if (
          hidePropsOnHardcoreBeach ||
          (useIntroAheadCull &&
            shouldCullAheadDuringIntro({
              camForwardZ: _camForwardVec.z,
              camPosZ: camera.position.z,
              objZ: sc.z,
              objRadiusZ: 2.5,
            }))
        ) {
          sc.root.visible = false;
          continue;
        }
        const lod = computeObjectLodAndCulling(sc.z, 0, scaledPropCullZ, renderBehindCullZ);
        let scVis = lod.visible && !isInspectingCatalog;
        if (scVis && useMenuFrustumCull) {
          const scs = sampleRoadSurfaceTransform(sc.z);
          scVis = isWorldSphereVisibleInCamera({
            frustum: _camFrustum,
            sphere: _cullSphere,
            worldX: (sc.side === 'left' ? -6.75 : 6.75) + scs.xOffset,
            worldY: 0.7 + scs.yOffset,
            worldZ: sc.z,
            radius: 2.8,
            camPosZ: camera.position.z,
            behindMargin: 1.5,
            maxDistanceAhead: scaledPropCullZ,
            camForwardZ: _camForwardVec.z,
          });
        }
        sc.root.visible = scVis;
      }

      for (let i = 0; i < streetMotionRows.length; i++) {
        const row = streetMotionRows[i];
        if (
          hidePropsOnHardcoreBeach ||
          (useIntroAheadCull &&
            shouldCullAheadDuringIntro({
              camForwardZ: _camForwardVec.z,
              camPosZ: camera.position.z,
              objZ: row.z,
              objRadiusZ: 3.0,
            }))
        ) {
          row.visible = false;
          continue;
        }
        const lodRes = computeObjectLodAndCulling(row.z, 0, scaledPropCullZ, renderBehindCullZ);
        let rowVis = lodRes.visible;
        if (rowVis && useMenuFrustumCull) {
          const rs = sampleRoadSurfaceTransform(row.z);
          rowVis = isWorldSphereVisibleInCamera({
            frustum: _camFrustum,
            sphere: _cullSphere,
            worldX: rs.xOffset,
            worldY: 0.35 + rs.yOffset,
            worldZ: row.z,
            radius: 4.5,
            camPosZ: camera.position.z,
            behindMargin: 1.5,
            maxDistanceAhead: scaledPropCullZ,
            camForwardZ: _camForwardVec.z,
          });
        }
        row.visible = rowVis && lodRes.lod === 0;
      }
      if (hidePropsOnHardcoreBeach) {
        for (let i = 0; i < activeHouseSlots.length; i++) {
          activeHouseSlots[i].leftMesh.visible = false;
          activeHouseSlots[i].rightMesh.visible = false;
        }
        for (let i = 0; i < favelaPairs.length; i++) {
          favelaPairs[i].leftFavela.visible = false;
          favelaPairs[i].rightFavela.visible = false;
        }
        for (let i = 0; i < polePairs.length; i++) {
          polePairs[i].leftPole.visible = false;
          polePairs[i].rightPole.visible = false;
        }
        for (let i = 0; i < orelhaoPairs.length; i++) {
          orelhaoPairs[i].leftOrelhao.visible = false;
          orelhaoPairs[i].rightOrelhao.visible = false;
        }
        for (let i = 0; i < billboardPairs.length; i++) {
          billboardPairs[i].leftBillboard.visible = false;
          billboardPairs[i].rightBillboard.visible = false;
        }
        for (let i = 0; i < sidewalkCaramelos.length; i++) {
          sidewalkCaramelos[i].root.visible = false;
        }
        for (let i = 0; i < streetMotionRows.length; i++) {
          streetMotionRows[i].visible = false;
        }
      }
      perfLodCullMsThisFrame = performance.now() - perfLodStartMs;
      }

      // Culling de Tráfego, Zonas, Bueiros e Colecionáveis à frente (-Z) enquanto a câmera da Intro aponta para trás (+Z)
      if (useIntroAheadCull) {
        for (let i = 0; i < trafficPool.length; i++) {
          const v = trafficPool[i];
          if (
            v.inUse &&
            v.root.visible &&
            shouldCullAheadDuringIntro({
              camForwardZ: _camForwardVec.z,
              camPosZ: camera.position.z,
              objZ: v.z,
              objRadiusZ: v.halfLength + 1.5,
            })
          ) {
            v.root.visible = false;
          }
        }
        for (let i = 0; i < pizzaZonePool.length; i++) {
          const pz = pizzaZonePool[i];
          if (
            pz.rig.root.visible &&
            shouldCullAheadDuringIntro({
              camForwardZ: _camForwardVec.z,
              camPosZ: camera.position.z,
              objZ: pz.z,
              objRadiusZ: 5.5,
            })
          ) {
            pz.rig.root.visible = false;
          }
        }
        for (let i = 0; i < cashStackPool.length; i++) {
          const cs = cashStackPool[i];
          if (
            cs.inUse &&
            cs.visible &&
            shouldCullAheadDuringIntro({
              camForwardZ: _camForwardVec.z,
              camPosZ: camera.position.z,
              objZ: cs.z,
              objRadiusZ: 2.0,
            })
          ) {
            cs.visible = false;
          }
        }
        for (let i = 0; i < whiteBonePool.length; i++) {
          const wb = whiteBonePool[i];
          if (
            wb.inUse &&
            wb.visible &&
            shouldCullAheadDuringIntro({
              camForwardZ: _camForwardVec.z,
              camPosZ: camera.position.z,
              objZ: wb.z,
              objRadiusZ: 2.0,
            })
          ) {
            wb.visible = false;
          }
        }
        for (let i = 0; i < redMeatPool.length; i++) {
          const rm = redMeatPool[i];
          if (
            rm.inUse &&
            rm.root.visible &&
            shouldCullAheadDuringIntro({
              camForwardZ: _camForwardVec.z,
              camPosZ: camera.position.z,
              objZ: rm.z,
              objRadiusZ: 2.0,
            })
          ) {
            rm.root.visible = false;
          }
        }
        for (let i = 0; i < heartPickupPool.length; i++) {
          const hp = heartPickupPool[i];
          if (
            hp.inUse &&
            hp.root.visible &&
            shouldCullAheadDuringIntro({
              camForwardZ: _camForwardVec.z,
              camPosZ: camera.position.z,
              objZ: hp.z,
              objRadiusZ: 2.0,
            })
          ) {
            hp.root.visible = false;
          }
        }
        for (let i = 0; i < magnetPickupPool.length; i++) {
          const mp = magnetPickupPool[i];
          if (
            mp.inUse &&
            mp.root.visible &&
            shouldCullAheadDuringIntro({
              camForwardZ: _camForwardVec.z,
              camPosZ: camera.position.z,
              objZ: mp.z,
              objRadiusZ: 2.0,
            })
          ) {
            mp.root.visible = false;
          }
        }
        for (let i = 0; i < manholePool.length; i++) {
          const mh = manholePool[i];
          if (
            mh.inUse &&
            mh.rig.root.visible &&
            shouldCullAheadDuringIntro({
              camForwardZ: _camForwardVec.z,
              camPosZ: camera.position.z,
              objZ: mh.z,
              objRadiusZ: 3.5,
            })
          ) {
            mh.rig.root.visible = false;
          }
        }
      }

      // Culling de Marcos Distantes & Horizonte no Menu (apenas o que aparece no enquadramento) e na Intro olhando para trás
      if (specialEndSequence === 'none') {
        if (useIntroAheadCull) {
          corcovadoVista.visible = false;
          horizonSkyline.group.visible = false;
          realisticSun.group.visible = false;
          if (airplaneFleet) airplaneFleet.group.visible = false;
          if (infernoCeilingMountains) infernoCeilingMountains.group.visible = false;
          if (infernoFlankingVolcanoes) infernoFlankingVolcanoes.group.visible = false;
          if (infernoHorizonExitPortal) infernoHorizonExitPortal.group.visible = false;
          if (infernoFlyingCreatures) infernoFlyingCreatures.group.visible = false;
          backdropCullingActive = true;
        } else if (useMenuFrustumCull) {
          const checkLandmarkInFrustum = (obj: THREE.Object3D, padRadius: number) => {
            const sp = computeStaticObjectWorldSphere(obj, _cullBox, _cullSphere);
            if (!sp) return true;
            sp.radius += padRadius;
            return _camFrustum.intersectsSphere(sp);
          };
          if (!isInferno) {
            corcovadoVista.visible = checkLandmarkInFrustum(corcovadoVista, 24.0);
            horizonSkyline.group.visible = checkLandmarkInFrustum(horizonSkyline.group, 30.0);
            realisticSun.group.visible = checkLandmarkInFrustum(realisticSun.group, 22.0);
            if (airplaneFleet) {
              airplaneFleet.group.visible = isPraia && checkLandmarkInFrustum(airplaneFleet.group, 34.0);
            }
          } else {
            if (infernoCeilingMountains) {
              infernoCeilingMountains.group.visible = checkLandmarkInFrustum(
                infernoCeilingMountains.group,
                28.0,
              );
            }
            if (infernoFlankingVolcanoes) {
              infernoFlankingVolcanoes.group.visible = true;
              const children = infernoFlankingVolcanoes.group.children;
              for (let ch = 0; ch < children.length; ch++) {
                const peak = children[ch];
                peak.visible = checkLandmarkInFrustum(peak, 20.0);
              }
            }
            if (infernoHorizonExitPortal) {
              infernoHorizonExitPortal.group.visible = checkLandmarkInFrustum(
                infernoHorizonExitPortal.group,
                24.0,
              );
            }
            if (infernoFlyingCreatures) {
              infernoFlyingCreatures.group.visible = checkLandmarkInFrustum(
                infernoFlyingCreatures.group,
                32.0,
              );
            }
          }
          backdropCullingActive = true;
        } else if (backdropCullingActive) {
          corcovadoVista.visible = !isInferno;
          horizonSkyline.group.visible = !isInferno;
          realisticSun.group.visible = !isInferno;
          if (airplaneFleet) airplaneFleet.group.visible = isPraia;
          if (infernoCeilingMountains) infernoCeilingMountains.group.visible = isInferno;
          if (infernoFlankingVolcanoes) {
            infernoFlankingVolcanoes.group.visible = isInferno;
            const children = infernoFlankingVolcanoes.group.children;
            for (let ch = 0; ch < children.length; ch++) {
              children[ch].visible = true;
            }
          }
          if (infernoHorizonExitPortal) infernoHorizonExitPortal.group.visible = isInferno;
          if (infernoFlyingCreatures) infernoFlyingCreatures.group.visible = isInferno;
          if (!isInferno) {
            horizonSkyline.update(elapsed, playerState.x);
          }
          backdropCullingActive = false;
        }
      }

      if (
        !shadersWarmedUp &&
        !shadersWarmupPending &&
        !isSoftwareGl &&
        !hasPendingLazyScene() &&
        playerMotoInstance !== null &&
        leadCaramelo !== null &&
        trafficPool.length > 0
      ) {
        if (warmupTexQueue === null) {
          const warmupTexSet = new Set<THREE.Texture>();
          const collectObjectTextures = (rootObj: THREE.Object3D | null | undefined) => {
            if (!rootObj) return;
            rootObj.traverse((obj) => {
              const mat = (obj as THREE.Mesh).material;
              if (!mat) return;
              const mats = Array.isArray(mat) ? mat : [mat];
              for (const m of mats) {
                const std = m as THREE.MeshStandardMaterial;
                if (std.map) warmupTexSet.add(std.map);
                if (std.emissiveMap) warmupTexSet.add(std.emissiveMap);
                if (std.bumpMap) warmupTexSet.add(std.bumpMap);
                if (std.roughnessMap) warmupTexSet.add(std.roughnessMap);
                if (std.alphaMap) warmupTexSet.add(std.alphaMap);
              }
            });
          };

          warmupTexSet.add(roadTex);
          warmupTexSet.add(roadBumpTex);
          warmupTexSet.add(sidewalkTex);
          for (const g of leftHousePool) collectObjectTextures(g);
          for (const g of rightHousePool) collectObjectTextures(g);
          for (const g of wallSegmentPool) collectObjectTextures(g);
          for (const g of beachClusterPool) collectObjectTextures(g);
          for (const s of condoSlots) collectObjectTextures(s.mesh);
          for (const f of favelaPairs) {
            collectObjectTextures(f.leftFavela);
            collectObjectTextures(f.rightFavela);
          }
          for (const p of polePairs) {
            collectObjectTextures(p.leftPole);
            collectObjectTextures(p.rightPole);
          }
          for (const b of billboardPairs) {
            collectObjectTextures(b.leftBillboard);
            collectObjectTextures(b.rightBillboard);
          }
          for (const o of orelhaoPairs) {
            collectObjectTextures(o.leftOrelhao);
            collectObjectTextures(o.rightOrelhao);
          }
          for (const sc of sidewalkCaramelos) {
            collectObjectTextures(sc.root);
          }
          collectObjectTextures(horizonSkyline.group);
          collectObjectTextures(playerMotoInstance.root);
          collectObjectTextures(leadCaramelo.root);
          collectObjectTextures(rescueHeliRig.root);
          collectObjectTextures(immunityShieldRig.root);
          collectObjectTextures(reviveRebirthGroup);
          collectObjectTextures(magnetAuraGroup);
          collectObjectTextures(headNotePool[0]?.rig.root);
          collectObjectTextures(explosionGroup);
          collectObjectTextures(exhaustInstanced);
          collectObjectTextures(cashBurstInstanced);
          collectObjectTextures(magnetTrailInstanced);
          collectObjectTextures(waterSplashInstanced);
          collectObjectTextures(atmosGroup);
          const collectedTrafficDefs = new Set<string>();
          for (const v of trafficPool) {
            if (!collectedTrafficDefs.has(v.def.id)) {
              collectedTrafficDefs.add(v.def.id);
              collectObjectTextures(v.root);
            }
          }
          collectObjectTextures(manholePool[0]?.rig.root);
          collectObjectTextures(pizzaZonePool[0]?.rig.root);
          collectObjectTextures(redMeatPool[0]?.root);
          collectObjectTextures(heartPickupPool[0]?.root);
          collectObjectTextures(magnetPickupPool[0]?.root);
          collectObjectTextures(flyingPizzaBoxMesh);
          collectObjectTextures(brawlFinaleRig.root);
          collectObjectTextures(carameloWarnRig.root);
          collectObjectTextures(dangerGroundStrip.root);
          collectObjectTextures(angerVeinRig);

          if (isPraia) {
            warmupTexSet.add(beachDaySkyTex);
          }
          if (!isInferno) {
            warmupTexSet.add(goldenHeavenSkyTex);
            collectObjectTextures(corcovadoVista);
          } else {
            if (infernoSkyTex) warmupTexSet.add(infernoSkyTex);
            warmupTexSet.add(beachDaySkyTex);
            warmupTexSet.add(goldenHeavenSkyTex);
            if (hardcoreFinaleRig) {
              for (const t of hardcoreFinaleRig.getWarmupTextures()) warmupTexSet.add(t);
            }
            for (const t of hardcoreBeachStage?.preloadTextures ?? []) warmupTexSet.add(t);
            collectObjectTextures(hardcoreBeachStage?.group);
            collectObjectTextures(corcovadoVista);
            collectObjectTextures(groundFirePool[0]?.group);
          }

          warmupTexQueue = Array.from(warmupTexSet);
          warmupTexCursor = 0;
        }

        const queue = warmupTexQueue;
        const warmupBatchSize = !hasNotifiedSceneReady || prewarmBotState.active ? 36 : 16;
        const batchEnd = Math.min(queue.length, warmupTexCursor + warmupBatchSize);
        try {
          for (let wi = warmupTexCursor; wi < batchEnd; wi++) {
            renderer.initTexture(queue[wi]);
          }
        } catch {}
        warmupTexCursor = batchEnd;

        if (warmupTexCursor >= queue.length) {
          const prevMotoVis = playerMotoInstance.root.visible;
          const prevDogVis = leadCaramelo.root.visible;
          const prevHeliVis = rescueHeliRig.root.visible;
          const prevBeachVis = hardcoreBeachStage?.group.visible ?? false;
          const prevCristoVis = corcovadoVista.visible;
          const warmupFireGroup = isInferno ? (groundFirePool[0]?.group ?? null) : null;
          const prevFireVis = warmupFireGroup?.visible ?? false;
          const hadFireParent = warmupFireGroup?.parent === scene;

          const warmupTrafficRestore: Array<{
            veh: PooledTrafficVehicle;
            prevVis: boolean;
            hadParent: boolean;
          }> = [];
          const warmedTrafficVariants = new Set<string>();
          for (let ti = 0; ti < trafficPool.length; ti++) {
            const v = trafficPool[ti];
            const isBus = v.def.kind === 'bus' || v.height >= 2.2 || v.halfLength >= 3.2;
            const variantKey = isInferno
              ? `${v.def.id}:${isBus || ti % 2 === 0 ? 'charred' : 'std'}`
              : v.def.id;
            if (!warmedTrafficVariants.has(variantKey)) {
              warmedTrafficVariants.add(variantKey);
              warmupTrafficRestore.push({
                veh: v,
                prevVis: v.root.visible,
                hadParent: v.root.parent === scene,
              });
              v.root.visible = true;
              if (!v.root.parent) scene.add(v.root);
            }
          }

          const warmupNodeRestore: Array<{
            obj: THREE.Object3D;
            prevVis: boolean;
            attachToScene: boolean;
            hadParent: boolean;
          }> = [];
          const warmupCullRestore: Array<{ obj: THREE.Object3D; prevCull: boolean }> = [];
          const disableFrustumCullForWarmup = (rootObj: THREE.Object3D | null | undefined) => {
            if (!rootObj) return;
            rootObj.traverse((node) => {
              warmupCullRestore.push({ obj: node, prevCull: node.frustumCulled });
              node.frustumCulled = false;
            });
          };
          const unhideForWarmup = (obj: THREE.Object3D | null | undefined, attachToScene = false) => {
            if (!obj) return;
            const hadParent = obj.parent === scene;
            warmupNodeRestore.push({
              obj,
              prevVis: obj.visible,
              attachToScene,
              hadParent,
            });
            obj.visible = true;
            if (attachToScene && !obj.parent) {
              scene.add(obj);
            }
            disableFrustumCullForWarmup(obj);
          };
          const unhideTreeForWarmup = (rootObj: THREE.Object3D | null | undefined, attachToScene = false) => {
            if (!rootObj) return;
            const hadParent = rootObj.parent === scene;
            if (attachToScene && !rootObj.parent) {
              warmupNodeRestore.push({
                obj: rootObj,
                prevVis: rootObj.visible,
                attachToScene: true,
                hadParent,
              });
              scene.add(rootObj);
            }
            rootObj.traverse((node) => {
              warmupCullRestore.push({ obj: node, prevCull: node.frustumCulled });
              node.frustumCulled = false;
              if (!node.visible) {
                warmupNodeRestore.push({
                  obj: node,
                  prevVis: false,
                  attachToScene: false,
                  hadParent: true,
                });
                node.visible = true;
              }
            });
          };

          for (const warmManhole of manholePool) {
            unhideTreeForWarmup(warmManhole.rig.root, true);
            unhideForWarmup(warmManhole.rig.lidGroup);
            unhideForWarmup(warmManhole.rig.geyserGroup);
            unhideForWarmup(warmManhole.rig.exclamationGroup);
            unhideForWarmup(warmManhole.rig.warningRing);
          }
          for (const warmPizza of pizzaZonePool) {
            unhideTreeForWarmup(warmPizza.rig.root, true);
            unhideForWarmup(warmPizza.rig.orderBadgeMesh);
            unhideForWarmup(warmPizza.rig.deliveredBadgeMesh);
            unhideForWarmup(warmPizza.rig.floorZoneGroup);
          }
          for (const rm of redMeatPool) unhideTreeForWarmup(rm.root, true);
          for (const hp of heartPickupPool) unhideTreeForWarmup(hp.root, true);
          for (const mp of magnetPickupPool) unhideTreeForWarmup(mp.root, true);
          unhideTreeForWarmup(flyingPizzaBoxMesh, true);
          unhideTreeForWarmup(brawlFinaleRig.root);
          if (!isInferno) {
            unhideTreeForWarmup(favelaVaultedClouds.mesh);
          }
          unhideTreeForWarmup(carameloWarnRig.root);
          unhideTreeForWarmup(dangerGroundStrip.root);
          unhideTreeForWarmup(angerVeinRig, true);
          unhideTreeForWarmup(immunityShieldRig.root);
          unhideTreeForWarmup(reviveRebirthGroup);
          unhideTreeForWarmup(magnetAuraGroup);
          for (const hn of headNotePool) unhideTreeForWarmup(hn.rig.root);
          unhideTreeForWarmup(explosionGroup);
          unhideTreeForWarmup(exhaustInstanced);
          unhideTreeForWarmup(atmosGroup);
          unhideTreeForWarmup(magnetTrailInstanced);
          unhideTreeForWarmup(cashBurstInstanced);
          unhideTreeForWarmup(waterSplashInstanced);
          for (const g of leftHousePool) unhideTreeForWarmup(g, true);
          for (const g of rightHousePool) unhideTreeForWarmup(g, true);
          for (const f of favelaPairs) {
            unhideTreeForWarmup(f.leftFavela);
            unhideTreeForWarmup(f.rightFavela);
          }
          for (const s of condoSlots) unhideTreeForWarmup(s.mesh);
          for (const p of polePairs) {
            unhideTreeForWarmup(p.leftPole);
            unhideTreeForWarmup(p.rightPole);
          }
          for (const o of orelhaoPairs) {
            unhideTreeForWarmup(o.leftOrelhao);
            unhideTreeForWarmup(o.rightOrelhao);
          }
          for (const b of billboardPairs) {
            unhideTreeForWarmup(b.leftBillboard);
            unhideTreeForWarmup(b.rightBillboard);
          }
          for (const sc of sidewalkCaramelos) unhideTreeForWarmup(sc.root);
          for (const w of wallSegmentPool) unhideTreeForWarmup(w);
          for (const bc of beachClusterPool) unhideTreeForWarmup(bc);
          for (const tr of warmupTrafficRestore) {
            tr.veh.setVehicleLod(0);
            unhideTreeForWarmup(tr.veh.root, true);
          }

          unhideTreeForWarmup(playerMotoInstance.root);
          unhideTreeForWarmup(leadCaramelo.root);
          unhideTreeForWarmup(rescueHeliRig.root);
          unhideTreeForWarmup(horizonSkyline.group);
          if (isInferno && hardcoreBeachStage) {
            unhideTreeForWarmup(hardcoreBeachStage.group);
          }
          unhideTreeForWarmup(corcovadoVista);
          if (warmupFireGroup) {
            unhideTreeForWarmup(warmupFireGroup, !hadFireParent);
          }
          const restoreFinaleWarmup = isInferno && hardcoreFinaleRig
            ? hardcoreFinaleRig.prepareForShaderWarmup()
            : null;
          streetMotionInstancer.setShaderWarmup(true);
          whiteBoneInstancer.setShaderWarmup(true);
          cashCoinInstancer.setShaderWarmup(true);

          let compilePromise: Promise<unknown> | null = null;
          shadersWarmupPending = true;
          try {
            if (typeof renderer.compileAsync === 'function') {
              compilePromise = renderer.compileAsync(scene, camera);
            } else {
              renderer.compile(scene, camera);
            }
            if (!hasWarmedGpuBuffers) {
              const warmRt = new THREE.WebGLRenderTarget(8, 8, {
                depthBuffer: true,
                stencilBuffer: false,
              });
              const prevTarget = renderer.getRenderTarget();
              try {
                if (renderer.shadowMap.enabled) {
                  renderer.shadowMap.needsUpdate = true;
                  sunLight.shadow.needsUpdate = true;
                }
                renderer.setRenderTarget(warmRt);
                renderer.clear();
                renderer.render(scene, camera);
              } finally {
                renderer.setRenderTarget(prevTarget);
                warmRt.dispose();
              }
              hasWarmedGpuBuffers = true;
            }
          } catch {}
          finally {
            streetMotionInstancer.setShaderWarmup(false);
            whiteBoneInstancer.setShaderWarmup(false);
            cashCoinInstancer.setShaderWarmup(false);
            restoreFinaleWarmup?.();
            for (let ci = warmupCullRestore.length - 1; ci >= 0; ci--) {
              const entry = warmupCullRestore[ci];
              entry.obj.frustumCulled = entry.prevCull;
            }
            for (let wi = warmupNodeRestore.length - 1; wi >= 0; wi--) {
              const entry = warmupNodeRestore[wi];
              entry.obj.visible = entry.prevVis;
              if (entry.attachToScene && !entry.hadParent && entry.obj.parent === scene) {
                scene.remove(entry.obj);
              }
            }
            for (let wi = 0; wi < warmupTrafficRestore.length; wi++) {
              const tr = warmupTrafficRestore[wi];
              tr.veh.root.visible = tr.prevVis;
              if (!tr.hadParent) scene.remove(tr.veh.root);
            }
            if (warmupFireGroup) {
              warmupFireGroup.visible = prevFireVis;
              if (!hadFireParent) scene.remove(warmupFireGroup);
            }
            playerMotoInstance.root.visible = prevMotoVis;
            leadCaramelo.root.visible = prevDogVis;
            rescueHeliRig.root.visible = prevHeliVis;
            if (hardcoreBeachStage) hardcoreBeachStage.group.visible = prevBeachVis;
            corcovadoVista.visible = prevCristoVis;
          }

          if (compilePromise) {
            void compilePromise
              .catch(() => undefined)
              .finally(() => {
                if (!isDisposed) {
                  shadersWarmupPending = false;
                  lazyCompiledDirty = false;
                  shadersWarmedUp = true;
                }
              });
          } else {
            shadersWarmupPending = false;
            lazyCompiledDirty = false;
            shadersWarmedUp = true;
          }
        }
      }

      if (brasilCfg && brasilCfg.road !== 'asphalt') {
        for (let si = 0; si < streetMotionRows.length; si++) streetMotionRows[si].visible = false;
      }
      streetMotionInstancer.sync(streetMotionRows);
      whiteBoneInstancer.sync(whiteBonePool);
      cashCoinInstancer.sync(cashStackPool);

      let perfRenderMsThisFrame = 0;
      try {
        performanceTelemetry.beginRenderPass();
        const perfRenderStartMs = performance.now();
        renderer.render(scene, camera);
        perfRenderMsThisFrame = performance.now() - perfRenderStartMs;
        performanceTelemetry.endRenderPass();
        updateSolarLensFlare(dt, elapsed);
      } catch (err) {
        performanceTelemetry.endRenderPass();
        console.error('[RunnerCanvas render]', err);
      }
      performanceTelemetry.recordFrame({
        frameMs: perfFrameIntervalMs,
        cpuTotalMs: performance.now() - now,
        cpuRenderMs: perfRenderMsThisFrame,
        cpuLodCullMs: perfLodCullMsThisFrame,
        cpuHudMs: perfHudEmitMsThisFrame,
        drawCalls: renderer.info.render.calls,
        triangles: renderer.info.render.triangles,
        lines: renderer.info.render.lines,
        points: renderer.info.render.points,
        geometries: renderer.info.memory.geometries,
        textures: renderer.info.memory.textures,
        programs: renderer.info.programs?.length ?? 0,
        pixelRatio: renderer.getPixelRatio(),
        canvasWidth: renderer.domElement.width,
        canvasHeight: renderer.domElement.height,
        shadowMapEnabled: renderer.shadowMap.enabled && sunLight.castShadow,
        shadowMapSize: renderer.shadowMap.enabled && sunLight.castShadow ? sunLight.shadow.mapSize.x : 0,
        graphicsPreset: graphicsPresetRef.current,
        renderDistance: renderDistanceRef.current,
        fpsLimit: capFps,
        phase: activePhase,
        playMode: playModeRef.current,
        mapId,
        deviceTier: deviceProfile.tier,
      });

      if (!hasNotifiedSceneReady) {
        renderedFramesCount++;
        const lazyRatio = getLazyBuildCompletedRatio();
        const texRatio = isSoftwareGl
          ? 1
          : shadersWarmedUp
          ? 1
          : warmupTexQueue && warmupTexQueue.length > 0
          ? Math.min(1, warmupTexCursor / warmupTexQueue.length)
          : 0;
        const loadPct = isSoftwareGl
          ? Math.round(lazyRatio * 96)
          : Math.round(lazyRatio * 55 + texRatio * 44);
        onInitialLoadProgressRef.current?.(Math.max(4, Math.min(99, loadPct)));
        if (
          (!hasPendingLazyScene() &&
            renderedFramesCount >= 2 &&
            playerMotoInstance !== null &&
            leadCaramelo !== null &&
            trafficPool.length > 0 &&
            (shadersWarmedUp || isSoftwareGl)) ||
          renderedFramesCount >= 220
        ) {
          hasNotifiedSceneReady = true;
          onInitialLoadProgressRef.current?.(100);
          onSceneReadyRef.current?.();
        }
      }

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    tick();

    return () => {
      isDisposed = true;
      if (brasilWorld) {
        brasilAmbience.stop();
        brasilWorld.dispose();
      }
      oldCloudLayer?.dispose();
      if (lensFlareLayerRef.current) {
        lensFlareLayerRef.current.style.display = 'none';
      }
      resumeTickRef.current = null;
      if (suspendTimeoutId) {
        window.clearTimeout(suspendTimeoutId);
        suspendTimeoutId = 0;
      }
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      sound.stopProceduralBikeEngine();
      sound.stopSuperLaserChargeSfx();
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('resize', onResize);
      window.visualViewport?.removeEventListener('resize', onResize);
      containerResizeObserver?.disconnect();
      containerResizeObserver = null;
      canvasEl.removeEventListener('pointerdown', onPointerDown);
      canvasEl.removeEventListener('pointermove', onPointerMove);
      canvasEl.removeEventListener('lostpointercapture', onPointerCancel);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerCancel);
      window.removeEventListener('blur', onWindowBlurForTouch);
      canvasEl.removeEventListener('webglcontextlost', onContextLost);
      canvasEl.removeEventListener('webglcontextrestored', onContextRestored);
      if (playerMotoInstance) {
        playerMotoInstance.dispose();
      }
      if (cutsceneWalkerMotoboy) {
        cutsceneWalkerMotoboy.dispose();
      }
      if (leadCaramelo) {
        leadCaramelo.dispose();
      }
      const disposedFadeableMats = new Set<THREE.Material>();
      for (const grp of trackedFadeableGroups) {
        disposeFadeableEntries(grp, disposedFadeableMats);
      }
      trackedFadeableGroups.clear();
      disposeFadeableEntries(inspectedShowcaseMesh, disposedFadeableMats);
      for (const g of sceneDisposableGeos) g.dispose();
      for (const m of sceneDisposableMats) m.dispose();
      for (const t of sceneDisposableTexs) t.dispose();
      const disposeSubtreeResources = (root: THREE.Object3D | null | undefined) => {
        if (!root) return;
        root.traverse((obj) => {
          const mesh = obj as THREE.Mesh;
          if (mesh.geometry && typeof mesh.geometry.dispose === 'function') {
            mesh.geometry.dispose();
          }
          const mats = Array.isArray(mesh.material) ? mesh.material : mesh.material ? [mesh.material] : [];
          for (const m of mats) {
            if (m && typeof m.dispose === 'function' && !disposedFadeableMats.has(m)) {
              disposedFadeableMats.add(m);
              m.dispose();
            }
          }
        });
      };
      disposeSubtreeResources(explosionGroup);
      disposeSubtreeResources(carameloWarnRig.root);
      disposeSubtreeResources(angerVeinRig);
      disposeSubtreeResources(magnetAuraGroup);
      disposeSubtreeResources(corcovadoVista);
      disposeSubtreeResources(horizonSkyline.group);
      if (beachAndOcean) {
        disposeSubtreeResources(beachAndOcean.group);
        beachAndOcean.sandTex?.dispose();
      }
      for (const hp of heartPickupPool) disposeSubtreeResources(hp.root);
      for (const mp of magnetPickupPool) disposeSubtreeResources(mp.root);
      for (const rm of redMeatPool) disposeSubtreeResources(rm.root);
      for (const mh of manholePool) disposeSubtreeResources(mh.rig.root);
      for (const pz of pizzaZonePool) disposeSubtreeResources(pz.rig.root);
      for (const hn of headNotePool) disposeSubtreeResources(hn.rig.root);
      for (const fp of favelaPairs) {
        disposeSubtreeResources(fp.leftFavela);
        disposeSubtreeResources(fp.rightFavela);
      }
      for (const pp of polePairs) {
        disposeSubtreeResources(pp.leftPole);
        disposeSubtreeResources(pp.rightPole);
      }
      for (const op of orelhaoPairs) {
        disposeSubtreeResources(op.leftOrelhao);
        disposeSubtreeResources(op.rightOrelhao);
      }
      for (const bp of billboardPairs) {
        disposeSubtreeResources(bp.leftBillboard);
        disposeSubtreeResources(bp.rightBillboard);
      }
      for (const sc of sidewalkCaramelos) disposeSubtreeResources(sc.root);
      if (scene.environment && scene.environment !== cachedEnvironmentTexture) {
        scene.environment.dispose();
      }
      skyGeo.dispose();
      infernoSkyTex?.dispose();
      beachDaySkyTex.dispose();
      goldenHeavenSkyTex.dispose();
      dynamicSky.material.dispose();
      speedStreaksInstanced.dispose();
      streakGeo.dispose();
      streakMat.dispose();
      prewarmCoreGeo.dispose();
      prewarmCoreMat.dispose();
      prewarmRingGeo.dispose();
      prewarmRingMat.dispose();
      prewarmBeamGeo.dispose();
      prewarmBeamMat.dispose();
      exhaustInstanced.dispose();
      exhaustGeo.dispose();
      exhaustMat.dispose();
      mudSplashInstanced.dispose();
      mudSplashGeo.dispose();
      mudSplashMat.dispose();
      if (leafSplashTimeoutId) {
        window.clearTimeout(leafSplashTimeoutId);
        leafSplashTimeoutId = 0;
      }
      patchTransientFxState({ leafSplash: null });
      cameraLizardAnim?.dispose();
      macawInstances.forEach((m) => m.dispose());
      scene.remove(camera);
      cashBurstInstanced.dispose();
      cashBurstGeo.dispose();
      cashBurstMat.dispose();
      magnetTrailInstanced.dispose();
      waterSplashInstanced.dispose();
      waterSplashGeo.dispose();
      waterSplashMat.dispose();
      clearGroundFireScorches();
      streetMotionInstancer.dispose();
      whiteBoneInstancer.dispose();
      cashCoinInstancer.dispose();
      groundFireScorchGeo.dispose();
      groundFireRingGeo.dispose();
      groundFireTongueGeo.dispose();
      groundFireScorchMat.dispose();
      groundFireRingMat.dispose();
      groundFireFlameMat.dispose();
      hardcoreFinaleRig?.dispose();
      hardcoreBeachStage?.dispose();
      immunityShieldRig.dispose();
      rescueHeliRig.dispose();
      reviveRingGeo.dispose();
      reviveRingMat.dispose();
      reviveHaloGeo.dispose();
      reviveHaloMat.dispose();
      reviveBeamGeo.dispose();
      reviveBeamMat.dispose();
      sound.stopHelicopterRescueAudio();
      performanceTelemetry.detachRenderer(renderer);
      if (cachedEnvironmentTexture) {
        scene.environment = null;
        cachedEnvironmentTexture.dispose();
        cachedEnvironmentTexture = null;
      }
      renderer.dispose();
    };
  }, [mapId]);

  return (
    <div className="fixed inset-0 w-full h-full overflow-hidden touch-none select-none">
      <div ref={mountRef} className="w-full h-full touch-none" />
      {/* Efeito Lens Flare Solar Cinematográfico (Zero-GC / Zero-setState por frame — atualizado via GPU translate3d) */}
      <div
        ref={lensFlareLayerRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 overflow-hidden select-none"
        style={{
          display: 'none',
          opacity: 0,
          mixBlendMode: detectDevicePerformanceProfile().engine === 'firefox' ? undefined : 'screen',
          contain: 'layout style paint',
          zIndex: 4,
        }}
      >
        <div
          ref={(el) => {
            lensFlareGhostsRef.current[0] = el;
          }}
          className="absolute top-0 left-0 will-change-transform"
          style={{
            width: 340,
            height: 340,
            marginLeft: -170,
            marginTop: -170,
            borderRadius: '9999px',
            background:
              'radial-gradient(circle, rgba(255,253,242,0.52) 0%, rgba(255,232,175,0.28) 18%, rgba(255,190,115,0.10) 36%, rgba(125,211,252,0.11) 52%, rgba(250,204,21,0.14) 58%, rgba(244,114,182,0.10) 64%, rgba(56,189,248,0.06) 71%, transparent 78%)',
          }}
        />
        <div
          ref={(el) => {
            lensFlareGhostsRef.current[1] = el;
          }}
          className="absolute top-0 left-0 will-change-transform"
          style={{
            width: 380,
            height: 380,
            marginLeft: -190,
            marginTop: -190,
            background:
              'conic-gradient(from 8deg, transparent 0deg, rgba(255,248,220,0.22) 3deg, transparent 9deg, transparent 42deg, rgba(255,245,210,0.16) 45deg, transparent 50deg, transparent 86deg, rgba(255,250,235,0.24) 90deg, transparent 95deg, transparent 132deg, rgba(255,236,185,0.15) 135deg, transparent 140deg, transparent 176deg, rgba(255,248,220,0.22) 180deg, transparent 186deg, transparent 222deg, rgba(255,245,210,0.15) 225deg, transparent 230deg, transparent 266deg, rgba(255,250,235,0.24) 270deg, transparent 275deg, transparent 312deg, rgba(255,236,185,0.15) 315deg, transparent 320deg)',
            maskImage:
              'radial-gradient(circle, rgba(0,0,0,1) 0%, rgba(0,0,0,0.45) 45%, transparent 72%)',
            WebkitMaskImage:
              'radial-gradient(circle, rgba(0,0,0,1) 0%, rgba(0,0,0,0.45) 45%, transparent 72%)',
          }}
        />
        <div
          ref={(el) => {
            lensFlareGhostsRef.current[2] = el;
          }}
          className="absolute top-0 left-0 will-change-transform"
          style={{
            width: 82,
            height: 82,
            marginLeft: -41,
            marginTop: -41,
            borderRadius: '9999px',
            background:
              'radial-gradient(circle, rgba(165,243,252,0.38) 0%, rgba(56,189,248,0.20) 58%, rgba(250,204,21,0.14) 84%, transparent 100%)',
          }}
        />
        <div
          ref={(el) => {
            lensFlareGhostsRef.current[3] = el;
          }}
          className="absolute top-0 left-0 will-change-transform"
          style={{
            width: 136,
            height: 136,
            marginLeft: -68,
            marginTop: -68,
            borderRadius: '9999px',
            background:
              'radial-gradient(circle, rgba(254,240,138,0.10) 0%, rgba(134,239,172,0.18) 46%, rgba(251,191,36,0.22) 72%, rgba(244,114,182,0.12) 86%, transparent 96%)',
          }}
        />
        <div
          ref={(el) => {
            lensFlareGhostsRef.current[4] = el;
          }}
          className="absolute top-0 left-0 will-change-transform"
          style={{
            width: 56,
            height: 56,
            marginLeft: -28,
            marginTop: -28,
            borderRadius: '9999px',
            background:
              'radial-gradient(circle, rgba(255,255,255,0.42) 0%, rgba(251,146,60,0.28) 48%, rgba(236,72,153,0.12) 80%, transparent 100%)',
          }}
        />
        <div
          ref={(el) => {
            lensFlareGhostsRef.current[5] = el;
          }}
          className="absolute top-0 left-0 will-change-transform"
          style={{
            width: 210,
            height: 210,
            marginLeft: -105,
            marginTop: -105,
            borderRadius: '9999px',
            background:
              'radial-gradient(circle, rgba(16,185,129,0.03) 0%, rgba(45,212,191,0.09) 48%, rgba(56,189,248,0.16) 72%, rgba(251,191,36,0.13) 82%, rgba(244,63,94,0.10) 90%, transparent 98%)',
          }}
        />
      </div>
    </div>
  );
});
