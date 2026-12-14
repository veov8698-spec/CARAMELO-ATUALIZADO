import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  CristoSilhouetteHelper,
  HARDCORE_CUTSCENE_TOTAL_DURATION,
  createInitialHardcoreCutsceneState,
  sampleCoastalBeachGroundY,
  stepHardcoreEndingCutscene,
  type HardcoreCutsceneStepResult,
  type HardcoreFinaleActId,
} from './hardcoreCutsceneController';
import {
  createDynamicSkyDomeMaterial,
  sampleHardcoreContinuousBeachGroundY,
  type HardcoreContinuousBeachStage,
  type InfernoFlankingVolcanoesController,
} from './builders';
import { buildHardcoreEndingFinaleRig } from './hardcoreFinaleRig';
import { type MotoInstance } from '../services/motoModelLoader';
import { type MotoboyCutscenePosePhase, type MotoboyInstance } from '../services/motoboyModelLoader';
import { type CarameloInstance } from '../services/carameloModelLoader';
import { DEFAULT_WORLD_CURVE_Y, type PlayerState } from './rules';

test('sampleHardcoreContinuousBeachGroundY models dune, flat sand corridor, and shoreline slope consistently', () => {
  const duneY = sampleHardcoreContinuousBeachGroundY(-16, -2);
  const centerY = sampleHardcoreContinuousBeachGroundY(0, 0);
  const leftFlankY = sampleHardcoreContinuousBeachGroundY(-4, -3);
  const rightFlankY = sampleHardcoreContinuousBeachGroundY(5, -5);
  const oceanSlopeY = sampleHardcoreContinuousBeachGroundY(15, -4);

  assert.ok(duneY > 0.25 && duneY <= 2.6, `left dune should rise smoothly (got ${duneY})`);
  assert.ok(centerY >= -0.02 && centerY <= 0.04, `center sand should be flat near y=0 (got ${centerY})`);
  assert.ok(leftFlankY >= -0.02 && leftFlankY <= 0.04, `left sand corridor stays flat (got ${leftFlankY})`);
  assert.ok(rightFlankY >= -0.02 && rightFlankY <= 0.04, `right sand corridor stays flat (got ${rightFlankY})`);
  assert.ok(oceanSlopeY < -0.1, `right shoreline should slope below 0 toward ocean (got ${oceanSlopeY})`);
  assert.equal(sampleCoastalBeachGroundY(-16, -2), duneY);
});

test('stepHardcoreEndingCutscene executa câmera frontal com balão do Caramelo do Mal, meteoros e corte para portal na praia + câmera lenta', () => {
  const rig = buildHardcoreEndingFinaleRig();
  const state = createInitialHardcoreCutsceneState();
  const camera = new THREE.PerspectiveCamera(60, 16 / 9, 0.1, 500);
  const currentCamLook = new THREE.Vector3(0, 4, -40);
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2('#5e1d19', 0.0046);

  const playerState: PlayerState = {
    lane: 0,
    x: 0.2,
    y: 0,
    vy: 0,
    isJumping: false,
    isRolling: false,
    rollTimer: 0,
    invulnerableTimer: 0,
    hp: 6,
    maxHp: 6,
    score: 5000,
    coins: 200,
    distance: 2400,
    combo: 1,
    speed: 28,
    housesPassed: 80,
  };

  const motoRoot = new THREE.Group();
  const playerMotoInstance: MotoInstance = {
    spec: {} as MotoInstance['spec'],
    root: motoRoot,
    steeringPivot: null,
    frontWheel: null,
    rearWheel: null,
    getExhaustWorldPosition: (out) => out.set(0, 0, 0),
    setRider: () => {},
    setRiderVisible: () => {},
    setRiderDamageFlash: () => {},
    setRiderThermalVision: () => {},
    setRiderBurning: () => {},
    triggerRiderSquash: () => {},
    triggerRiderCashFlash: () => {},
    setPizzaBoxCount: () => {},
    setPizzaAiming: () => {},
    triggerPizzaThrow: () => {},
    setRiderKnockoutFall: () => {},
    update: () => {},
    dispose: () => {},
  };

  const walkerRoot = new THREE.Group();
  const walkerPhases: MotoboyCutscenePosePhase[] = [];
  const cutsceneWalkerMotoboy: MotoboyInstance = {
    id: 'motoboy_1',
    root: walkerRoot,
    mixer: null,
    setFocusState: () => {},
    setCutsceneCinematicPose: (phase) => {
      if (walkerPhases[walkerPhases.length - 1] !== phase) {
        walkerPhases.push(phase);
      }
    },
    update: () => {},
    dispose: () => {},
  };

  const carameloRoot = new THREE.Group();
  const leadCaramelo: CarameloInstance = {
    spec: {} as CarameloInstance['spec'],
    root: carameloRoot,
    mixer: null,
    triggerBonePuff: () => {},
    triggerBiteChomp: () => {},
    setBitePrepFactor: () => {},
    setFireBreathState: () => {},
    setEyeLaserState: () => {},
    setDefeatPose: () => {},
    setSadSitPose: () => {},
    triggerLandingDip: () => {},
    update: () => {},
    dispose: () => {},
  };

  const corcovadoVista = new THREE.Group();
  const cristoMonument = new THREE.Group();
  cristoMonument.name = 'Cristo_Redentor_Summit_Monument';
  cristoMonument.position.set(0, 32, 0);
  corcovadoVista.add(cristoMonument);

  const roadMesh = new THREE.Mesh(new THREE.PlaneGeometry(10, 10), new THREE.MeshBasicMaterial());
  const beachGroup = new THREE.Group();
  beachGroup.visible = false;
  beachGroup.position.set(0, 0, -108);

  const hardcoreBeachStage: HardcoreContinuousBeachStage = {
    group: beachGroup,
    oceanBackdrop: {
      group: new THREE.Group(),
      sandTex: new THREE.Texture() as THREE.CanvasTexture,
      update: () => {},
    },
    sandWind: {
      group: new THREE.Group(),
      update: () => {},
    },
    sandParticles: {
      group: new THREE.Group(),
      update: () => {},
      dispose: () => {},
    },
    dispose: () => {},
  };

  const leftSummitWorld = new THREE.Vector3(-46, 48.55, -116);
  const rightSummitWorld = new THREE.Vector3(46, 48.55, -118);
  const infernoFlankingVolcanoes: InfernoFlankingVolcanoesController = {
    group: new THREE.Group(),
    update: () => {},
    setDestructionState: () => {},
    resetDestruction: () => {},
    getSummitWorldPositions: () => [leftSummitWorld.clone(), rightSummitWorld.clone()],
  };

  const activeHouseSlots = Array.from({ length: 8 }, (_, idx) => ({
    z: 10 - idx * 12,
    leftMesh: new THREE.Group(),
    rightMesh: new THREE.Group(),
  }));

  const infernoSkyTex = new THREE.Texture();
  const heavenGoldenSkyTex = new THREE.Texture();
  const beachMorningSkyTex = new THREE.Texture();
  const dynamicSky = createDynamicSkyDomeMaterial(infernoSkyTex, heavenGoldenSkyTex);

  const roadTex = new THREE.Texture();
  const roadBumpTex = new THREE.Texture();
  const sidewalkTex = new THREE.Texture();

  const worldCurveUniforms = {
    uWorldCurveY: { value: DEFAULT_WORLD_CURVE_Y },
    uInfernoMapMix: { value: 1 },
    uSunsetOrangeMix: { value: 0.2 },
    uNightDarknessMix: { value: 0 },
    uWindowEmissiveIntensity: { value: 1 },
    uLadeiraSlope: { value: 0 },
    uHorizonFogColor: { value: new THREE.Color('#5e1d19') },
    uHorizonFogSkyTint: { value: new THREE.Color('#802c22') },
  };

  const dummyInstanced = new THREE.InstancedMesh(
    new THREE.BoxGeometry(),
    new THREE.MeshBasicMaterial(),
    1,
  );

  const musicStages: Array<'approach' | 'climax' | 'beach' | 'fadeout'> = [];
  const collapseSfxEvents: boolean[] = [];
  let portalSoundCount = 0;

  const actsSeen: HardcoreFinaleActId[] = [];
  const dialogueBeatsSeen = new Set<number>();
  const speakersSeen = new Set<string>();
  let sawFrontCameraInAct1 = false;
  let sawDogVisibleInAct1 = false;
  let sawEvilSpeechBubble = false;
  let peakLightFlash = 0;
  let sawBeachWithoutRoad = false;
  let sawBeachPortalOpen = false;
  let sawBeachPortalClosedAfterLeap = false;
  let sawMotoVisibleOnBeachLeap = false;
  let minCamUpY = Infinity;
  let maxWalkerY = -Infinity;
  let maxWalkerX = -Infinity;
  const _testUp = new THREE.Vector3();

  const dt = 0.05;
  let elapsed = 0;
  let finalResult: HardcoreCutsceneStepResult = {
    status: 'running',
    fadeLight01: 0,
    fadeBlack01: 0,
    showSealTitle: false,
    evilSpeechVisible: false,
    evilSpeechAnchor: { xPct: 50, yPct: 24 },
    finaleDialogueSpeaker: null,
    finaleDialogueBeat: 0,
  };

  for (let step = 0; step < 360; step++) {
    elapsed += dt;
    state.clock = elapsed;
    finalResult = stepHardcoreEndingCutscene({
      state,
      elapsed,
      dt,
      camera,
      currentCamLook,
      playerState,
      playerMotoInstance,
      cutsceneWalkerMotoboy,
      leadCaramelo,
      hardcoreFinaleRig: rig,
      roadMesh,
      hardcoreBeachStage,
      corcovadoVista,
      cristoSilhouette: new CristoSilhouetteHelper(),
      cristoBloomHaloMesh: new THREE.Mesh(),
      horizonSkylineGroup: new THREE.Group(),
      realisticSunGroup: new THREE.Group(),
      favelaVaultedCloudsMesh: new THREE.Mesh(),
      infernoCeilingMountains: { group: new THREE.Group(), update: () => {} },
      infernoFlankingVolcanoes,
      infernoHorizonExitPortal: { group: new THREE.Group(), update: () => {} },
      infernoFlyingCreatures: { group: new THREE.Group(), update: () => {} },
      infernoGroundMeshes: [new THREE.Mesh()],
      activeHouseSlots,
      polePairs: [],
      numHousePairs: activeHouseSlots.length,
      houseStepZ: 10,
      numPolePairs: 0,
      poleStepZ: 10,
      roadTex,
      roadBumpTex,
      sidewalkTex,
      computeRoadOffsetDelta: (advance, mult) => advance * 0.05 * mult,
      dynamicSky,
      skyTextures: {
        inferno: infernoSkyTex,
        heavenGolden: heavenGoldenSkyTex,
        beachMorning: beachMorningSkyTex,
      },
      scene,
      fogColor: new THREE.Color('#5e1d19'),
      sunLight: new THREE.DirectionalLight(),
      hemiLight: new THREE.HemisphereLight(),
      rimLight: new THREE.DirectionalLight(),
      meteorFlashLight: new THREE.PointLight(),
      worldCurveUniforms,
      setNightStreetLightIntensity: () => {},
      updateInfernoFireTime: () => {},
      setDaylightFactor: () => {},
      updateBikeExhaustAndDirt: () => {},
      triggerCustomColorBurst: () => {},
      exhaustInstanced: dummyInstanced,
      sound: {
        setHardcoreFinaleMusicStage: (stage) => {
          musicStages.push(stage);
        },
        playMeteorRockCollapseSfx: (heavy = false) => {
          collapseSfxEvents.push(heavy);
        },
        playSoulLiberationSfx: () => {
          portalSoundCount++;
        },
        playHardcoreSealImpactSfx: () => {
          portalSoundCount++;
        },
        playLandingSfx: () => {},
        playFootstepSfx: () => {},
      },
      addCameraTrauma: () => {},
    });

    if (state.act && actsSeen[actsSeen.length - 1] !== state.act) {
      actsSeen.push(state.act);
    }

    if (state.act === 'inferno_front_chase') {
      if (camera.position.z < state.bikeZ && currentCamLook.z > state.bikeZ) {
        sawFrontCameraInAct1 = true;
      }
      if (leadCaramelo.root.visible) {
        sawDogVisibleInAct1 = true;
      }
      if (finalResult.evilSpeechVisible) {
        sawEvilSpeechBubble = true;
      }
      if (finalResult.finaleDialogueBeat > 0) {
        dialogueBeatsSeen.add(finalResult.finaleDialogueBeat);
      }
      if (finalResult.finaleDialogueSpeaker) {
        speakersSeen.add(finalResult.finaleDialogueSpeaker);
      }
      peakLightFlash = Math.max(peakLightFlash, finalResult.fadeLight01);
    }

    // Garante que a câmera jamais fique de ponta cabeça em nenhum frame da cutscene!
    _testUp.set(0, 1, 0).applyQuaternion(camera.quaternion);
    minCamUpY = Math.min(minCamUpY, _testUp.y);

    if (state.act === 'beach_portal_leap_slowmo') {
      if (hardcoreBeachStage.group.visible && hardcoreBeachStage.group.position.z === 0 && !roadMesh.visible) {
        sawBeachWithoutRoad = true;
      }
      if (rig.exitLightGroup.visible) {
        sawBeachPortalOpen = true;
      } else if (state.portalLeapPlayed && state.clock > 13.8) {
        sawBeachPortalClosedAfterLeap = true;
      }
      if (state.walkerActive && playerMotoInstance.root.visible && !cutsceneWalkerMotoboy.root.visible) {
        sawMotoVisibleOnBeachLeap = true;
      }
    }

    if (state.walkerActive) {
      maxWalkerY = Math.max(maxWalkerY, state.walkerY);
      maxWalkerX = Math.max(maxWalkerX, state.walkerX);
    }

    if (finalResult.status === 'completed') {
      break;
    }
  }

  assert.equal(finalResult.status, 'completed');
  assert.ok(
    state.clock >= HARDCORE_CUTSCENE_TOTAL_DURATION && state.clock <= HARDCORE_CUTSCENE_TOTAL_DURATION + dt,
    `cutscene finished cleanly around ${HARDCORE_CUTSCENE_TOTAL_DURATION}s (got ${state.clock.toFixed(3)}s)`,
  );
  assert.deepEqual(actsSeen, ['inferno_front_chase', 'beach_portal_leap_slowmo']);
  assert.deepEqual(musicStages, ['climax', 'beach']);
  assert.ok(sawFrontCameraInAct1, 'Act 1 camera must film from the front looking back at both heroes');
  assert.ok(sawDogVisibleInAct1, 'Caramelo do Mal must stay visible chasing in Act 1');
  assert.ok(sawEvilSpeechBubble, 'Caramelo do Mal speech bubble must display during Act 1 chase');
  assert.deepEqual([...dialogueBeatsSeen].sort(), [1, 2, 3], 'All 3 dialogue beats must execute in sequence');
  assert.deepEqual([...speakersSeen].sort(), ['caramelo', 'motoboy'], 'Both Caramelo and Motoboy must speak in Act 1');
  assert.ok(collapseSfxEvents.length >= 2, 'meteors must hit houses and street behind in Act 1');
  assert.ok(peakLightFlash >= 0.99, 'Motoboy must pass into 100% full white light before beach cut');
  assert.ok(minCamUpY > 0.85, `camera must NEVER flip upside down (minCamUpY=${minCamUpY})`);
  assert.ok(sawBeachWithoutRoad, 'Act 2 must show wide beach stage without asphalt road');
  assert.ok(sawBeachPortalOpen, 'Light portal must burst open on the beach');
  assert.ok(sawBeachPortalClosedAfterLeap, 'Light portal must close right after Motoboy leaps out');
  assert.ok(sawMotoVisibleOnBeachLeap, 'Motoboy must emerge mounted on the motorcycle (playerMotoInstance) out of the beach portal');
  assert.ok(maxWalkerY > 8.5, `Motoboy + motorcycle must leap diagonally high in slow motion (maxY=${maxWalkerY})`);
  assert.ok(maxWalkerX > 1.0, `Motoboy + motorcycle must travel diagonally forward-right from portal (maxX=${maxWalkerX})`);
  assert.ok(portalSoundCount >= 2, 'portal open and close SFX cues should fire');
  assert.equal(leadCaramelo.root.visible, false);

  rig.dispose();
});

test('gameplay meteor shower strikes side flanks only and avoids center player corridor', () => {
  const rig = buildHardcoreEndingFinaleRig();
  const sideImpacts: Array<{ wx: number; wy: number; wz: number }> = [];

  for (let i = 0; i < 360; i++) {
    rig.updateGameplayMeteors(i * 0.05, 0.05, 0, true, (wx, wy, wz) => {
      sideImpacts.push({ wx, wy, wz });
    });
  }

  assert.ok(sideImpacts.length >= 2, `expected multiple side impacts (got ${sideImpacts.length})`);
  for (const impact of sideImpacts) {
    assert.ok(
      Math.abs(impact.wx) >= 14.0,
      `meteor impact must stay away from player lane [-8.5, +8.5] (got wx=${impact.wx})`,
    );
  }

  rig.dispose();
});

test('hardcore finale rig caches loop ShaderMaterial keys and restores hidden visibility after shader warmup', () => {
  const rig = buildHardcoreEndingFinaleRig();
  rig.reset();

  assert.equal(rig.root.visible, true);
  assert.equal(rig.meteorsGroup.visible, false);
  assert.equal(rig.soulsGroup.children.length, 14);
  assert.equal(rig.bokehMotesGroup.children.length, 16);

  const cacheKeys = new Set<string>();
  rig.root.traverse((obj) => {
    const mat = (obj as THREE.Mesh).material;
    if (!mat) return;
    const mats = Array.isArray(mat) ? mat : [mat];
    for (const m of mats) {
      if (m instanceof THREE.ShaderMaterial && m.customProgramCacheKey) {
        cacheKeys.add(m.customProgramCacheKey());
      }
    }
  });
  assert.ok(cacheKeys.has('hardcore-meteor-trail-v1'));
  assert.ok(cacheKeys.has('hardcore-god-ray-v1'));
  assert.ok(cacheKeys.has('hardcore-mist-layer-v1'));
  assert.ok(cacheKeys.has('hardcore-bokeh-mote-v1'));

  const warmupTextures = rig.getWarmupTextures();
  assert.ok(warmupTextures.length >= 2, 'warmup textures should include heatGlowTex and softGlowTex');

  const restore = rig.prepareForShaderWarmup();
  assert.equal(rig.meteorsGroup.visible, true);
  assert.equal(rig.soulsGroup.visible, true);
  assert.equal(rig.portalClosingGroup.visible, true);
  assert.equal(rig.exitLightGroup.visible, true);
  assert.equal(rig.bokehMotesGroup.visible, true);
  assert.equal(rig.landingDustGroup.visible, true);

  restore();
  assert.equal(rig.meteorsGroup.visible, false);
  assert.equal(rig.soulsGroup.visible, false);
  assert.equal(rig.portalClosingGroup.visible, false);
  assert.equal(rig.exitLightGroup.visible, false);
  assert.equal(rig.bokehMotesGroup.visible, false);
  assert.equal(rig.landingDustGroup.visible, false);

  rig.dispose();
});
