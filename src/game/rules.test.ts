import test from 'node:test';
import assert from 'node:assert/strict';
import {
  HOUSE_VARIATIONS,
  LANE_WIDTH,
  createInitialPlayerState,
  shiftLane,
  triggerJump,
  triggerRoll,
  stepPlayerPhysics,
  checkObstacleCollision,
  applyConeHit,
  applyCoinPickup,
  getHouseVariationByIndex,
  computeHorizonCurveOffsets,
  computeRoadTextureOffsetDelta,
  type TrackObstacle,
} from './rules';

test('30 distinct Brazilian house variations are defined with valid spacing and colors', () => {
  assert.equal(HOUSE_VARIATIONS.length, 30);
  const ids = new Set(HOUSE_VARIATIONS.map((h) => h.id));
  assert.equal(ids.size, 30);

  const names = new Set(HOUSE_VARIATIONS.map((h) => h.name));
  assert.equal(names.size, 30);

  for (const house of HOUSE_VARIATIONS) {
    assert.ok(house.width >= 6.5 && house.width <= 9.0, `Valid width for ${house.name}`);
    assert.ok(house.spacingAfter >= 3.5 && house.spacingAfter <= 5.5, `Valid spacing for ${house.name}`);
    assert.match(house.wallColor, /^#[0-9A-Fa-f]{6}$/);
  }
});

test('lane shifting clamps cleanly between left (-1), center (0), and right (+1)', () => {
  let state = createInitialPlayerState();
  assert.equal(state.lane, 0);

  state = shiftLane(state, -1, LANE_WIDTH);
  assert.equal(state.lane, -1);

  // Additional left shifts clamp nearest lane at -1 (road shoulder clamp)
  state = shiftLane(state, -1, LANE_WIDTH);
  assert.equal(state.lane, -1);

  // Reset to center before testing right clamp & smooth convergence
  state = createInitialPlayerState();
  state = shiftLane(state, 1, LANE_WIDTH);
  assert.equal(state.lane, 1);

  state = shiftLane(state, 1, LANE_WIDTH);
  assert.equal(state.lane, 1); // clamped

  state = createInitialPlayerState();
  state = shiftLane(state, 1, LANE_WIDTH);
  // Step physics moves x toward target lane X
  for (let i = 0; i < 25; i++) {
    state = stepPlayerPhysics(state, 0.03);
  }
  assert.ok(Math.abs(state.x - LANE_WIDTH) < 0.12);
});

test('jump and roll physics allow clearing traffic cones and ducking overhead banners', () => {
  let state = createInitialPlayerState();
  const cone: TrackObstacle = {
    id: 1,
    z: 0,
    lane: 0,
    kind: 'cone_single',
    width: 0.9,
    height: 0.95,
    minY: 0,
    hit: false,
    knockbackVx: 0,
    knockbackVy: 0,
    knockbackVz: 0,
    rotX: 0,
    rotZ: 0,
  };

  // Standing in same lane at z=0 collides with cone
  assert.equal(checkObstacleCollision(state, cone), true);

  // Trigger jump and step until airborne above cone height
  state = triggerJump(state);
  for (let i = 0; i < 8; i++) {
    state = stepPlayerPhysics(state, 0.03);
  }
  assert.ok(state.y > 1.0, 'Player should be airborne above cone');
  assert.equal(checkObstacleCollision(state, cone), false);

  // Overhead banner requires rolling
  const banner: TrackObstacle = {
    id: 2,
    z: 0,
    lane: 0,
    kind: 'overhead_banner',
    width: 1.8,
    height: 1.2,
    minY: 1.05,
    hit: false,
    knockbackVx: 0,
    knockbackVy: 0,
    knockbackVz: 0,
    rotX: 0,
    rotZ: 0,
  };
  let groundState = createInitialPlayerState();
  assert.equal(checkObstacleCollision(groundState, banner), true);

  groundState = triggerRoll(groundState);
  assert.equal(checkObstacleCollision(groundState, banner), false);
});

test('cone hit decrements HP with invulnerability window and coin pickup increments score', () => {
  let state = createInitialPlayerState();
  assert.equal(state.hp, 5);

  state = applyConeHit(state);
  assert.equal(state.hp, 4);
  assert.ok(state.invulnerableTimer > 0);

  // Hit while invulnerable does not reduce HP
  state = applyConeHit(state);
  assert.equal(state.hp, 4);

  state = applyCoinPickup(state);
  assert.equal(state.coins, 1);
  assert.ok(state.score >= 50);

  assert.equal(getHouseVariationByIndex(0).id, 1);
  assert.equal(getHouseVariationByIndex(29).id, 30);
  assert.equal(getHouseVariationByIndex(30).id, 1);
});

test('downhill ladeira and horizon curvature keep player zone grounded and plunge steeply toward the coast', () => {
  const atPlayer = computeHorizonCurveOffsets(0);
  assert.equal(atPlayer.dy, 0);
  assert.equal(atPlayer.dx, 0);

  const midDist = computeHorizonCurveOffsets(-44, 0.0011, 0.0002, 0.185);
  const farDist = computeHorizonCurveOffsets(-104, 0.0011, 0.0002, 0.185);

  assert.ok(midDist.dy < -8.0, 'Mid-distance ladeira drops steeply downward');
  assert.ok(farDist.dy < midDist.dy * 2.5, 'Far ladeira plunges deep toward the lower coastal city');
  assert.ok(farDist.dx > midDist.dx, 'Lateral curve scales quadratically with distance');

  const uvDelta = computeRoadTextureOffsetDelta(12, 24);
  assert.equal(uvDelta, 0.5);
  assert.equal(computeRoadTextureOffsetDelta(0, 24), 0);
});

test('automatic LOD, Distance Culling, Behind-Gameplay Culling, and Occlusion Culling optimize scene objects', async () => {
  const {
    computeObjectLodAndCulling,
    evaluateFavelaOcclusion,
    FOG_DISTANCE_NEAR,
    FOG_DISTANCE_FAR,
    MAX_CULL_DISTANCE_HOUSE_Z,
  } = await import('./rules');

  // Fog distance smoothly covers the max cull distance
  assert.ok(FOG_DISTANCE_NEAR < FOG_DISTANCE_FAR);
  assert.ok(FOG_DISTANCE_FAR >= MAX_CULL_DISTANCE_HOUSE_Z);

  // Behind-Gameplay Culling: objects completely behind the camera (z > 14.5) are culled
  const behind = computeObjectLodAndCulling(16.0, 0);
  assert.equal(behind.visible, false);

  // Objects just passing the player (z = 6.0) remain visible until they clear the camera frustum
  const justPassed = computeObjectLodAndCulling(6.0, 0);
  assert.equal(justPassed.visible, true);

  // LOD0: close objects (0..48m ahead) render at full detail (lod = 0)
  const nearObj = computeObjectLodAndCulling(-18.0, 0);
  assert.equal(nearObj.visible, true);
  assert.equal(nearObj.lod, 0);

  // LOD1: medium distance objects (48..88m ahead) switch to medium detail (lod = 1)
  const midObj = computeObjectLodAndCulling(-64.0, 0);
  assert.equal(midObj.visible, true);
  assert.equal(midObj.lod, 1);

  // LOD2: far objects (88..132m ahead) switch to low-poly silhouette (lod = 2) inside Fog Distance
  const farObj = computeObjectLodAndCulling(-105.0, 0);
  assert.equal(farObj.visible, true);
  assert.equal(farObj.lod, 2);

  // Distance Culling: objects beyond maxCullDistance (> 152m) are completely culled
  const tooFar = computeObjectLodAndCulling(-160.0, 0);
  assert.equal(tooFar.visible, false);

  // Occlusion Culling: 2-story foreground sobrado occludes lower favela retaining tier while keeping upper favela visible
  const occNear = evaluateFavelaOcclusion(-10.0, 'left', -2.6, true);
  assert.equal(occNear.fullyOccluded, false);
  assert.equal(occNear.lowerTierOccluded, true);

  const occFarBehind = evaluateFavelaOcclusion(16.5, 'right', 0, false);
  assert.equal(occFarBehind.fullyOccluded, true);

  const { computeDistantHouseOpacity, computeFavelaFadeOpacity } = await import('./rules');
  assert.equal(computeDistantHouseOpacity(-20, 0), 1.0);
  const midFade = computeDistantHouseOpacity(-90, 0);
  assert.ok(midFade < 1.0 && midFade > 0.56, 'Distant house ahead fades smoothly');
  assert.equal(computeDistantHouseOpacity(-130, 0), 0.56);

  // Upper & distant favela houses wait longer before smoothly fading out ("fassas as casas de tras esperando mais um pouco pra sumir")
  assert.equal(computeFavelaFadeOpacity(-30, 0, false), 1.0);
  assert.equal(computeFavelaFadeOpacity(-30, 0, true), 0.94);
  const farUpperFavela = computeFavelaFadeOpacity(-95, 0, true);
  assert.ok(farUpperFavela < 0.7 && farUpperFavela >= 0.22);
});

test('houses follow exact world curvature drop and mountain vista sits further away with optimized mesh segments', async () => {
  const {
    CRISTO_STATUE_SCALE,
    MOUNTAIN_VISTA_Z,
    computeWorldCurvatureDropY,
    computeMountainVistaPlacement,
  } = await import('./rules');

  // Near player (z >= -4), curvature drop is 0 so foreground houses sit at flat sidewalk level
  assert.equal(computeWorldCurvatureDropY(0), 0);
  assert.equal(computeWorldCurvatureDropY(-4), 0);

  // Far ahead at z = -104 (dist = 100m), curvature drops by 0.0011 * 10000 = 11.0m for both road and houses
  const dropAt104 = computeWorldCurvatureDropY(-104);
  assert.ok(Math.abs(dropAt104 - 11.0) < 1e-6);

  // Mountain is placed further back (z = -168 instead of -144)
  const vista = computeMountainVistaPlacement();
  assert.ok(MOUNTAIN_VISTA_Z <= -165, 'Mountain is positioned further away in the horizon');
  assert.equal(vista.z, MOUNTAIN_VISTA_Z);
  assert.ok(CRISTO_STATUE_SCALE >= 0.45 && CRISTO_STATUE_SCALE <= 0.58, 'Scale constant valid');
  assert.ok(vista.curvedBaseY > 1.0 && vista.curvedBaseY < 2.5, 'Mountain base stays grounded after world curvature');
  assert.ok(vista.radialSegmentsMain <= 20 && vista.heightSegmentsMain <= 14, 'Optimized low-poly mountain segment budget');
});

test('progressive speed increases smoothly over time across easy, medium, and hard modes', () => {
  let easyState = createInitialPlayerState('easy');
  let medState = createInitialPlayerState('medium');
  let hardState = createInitialPlayerState('hard');

  const easyStart = easyState.speed;
  const medStart = medState.speed;
  const hardStart = hardState.speed;

  assert.ok(easyStart < medStart && medStart < hardStart, 'Starting speed scales with difficulty');

  for (let i = 0; i < 200; i++) {
    easyState = stepPlayerPhysics(easyState, 0.05, 'easy');
    medState = stepPlayerPhysics(medState, 0.05, 'medium');
    hardState = stepPlayerPhysics(hardState, 0.05, 'hard');
  }

  assert.ok(easyState.speed > easyStart + 0.5, 'Easy mode speed increases over time');
  assert.ok(medState.speed > medStart + 1.0, 'Medium mode speed increases over time');
  assert.ok(hardState.speed > hardStart + 1.5, 'Hard mode speed increases over time');
  assert.ok(easyState.speed < medState.speed && medState.speed < hardState.speed);
});

test('caramelo escape goal meters and hardcore end blackout transition scale properly', async () => {
  const { getCarameloEscapeGoalMeters, computeHardcoreEndBlackoutMix } = await import('./rules');

  assert.equal(getCarameloEscapeGoalMeters('easy'), 1500);
  assert.equal(getCarameloEscapeGoalMeters('medium'), 1850);
  assert.equal(getCarameloEscapeGoalMeters('hard'), 2250);
  assert.equal(getCarameloEscapeGoalMeters('extreme'), 1750);
  assert.equal(getCarameloEscapeGoalMeters('infinite'), 2100);

  assert.equal(computeHardcoreEndBlackoutMix(0.0, false), 0);
  assert.equal(computeHardcoreEndBlackoutMix(0.78, false), 0);
  const midBlackout = computeHardcoreEndBlackoutMix(0.885, false);
  assert.ok(midBlackout > 0.45 && midBlackout < 0.55);
  assert.equal(computeHardcoreEndBlackoutMix(1.0, false), 1);
  assert.equal(computeHardcoreEndBlackoutMix(0.2, true), 1);
});

test('caramelo mode is unlocked for all difficulties and caramelo diabo in other modes requires clearing hardcore', async () => {
  const {
    isCarameloModeUnlockedForOtherModes,
    canUsePlayModeInDifficulty,
    canUseCarameloDiaboInDifficulty,
  } = await import('./rules');

  const none = { clearedMoto: false, clearedCaramelo: false };
  const onlyMoto = { clearedMoto: true, clearedCaramelo: false };
  const onlyCaramelo = { clearedMoto: false, clearedCaramelo: true };
  const both = { clearedMoto: true, clearedCaramelo: true };

  assert.equal(isCarameloModeUnlockedForOtherModes(none), true);

  // Modo Caramelo e Modo Motoboy liberados para todos em todas as dificuldades
  for (const diff of ['easy', 'medium', 'hard', 'extreme', 'infinite']) {
    assert.equal(canUsePlayModeInDifficulty('caramelo', diff, none), true);
    assert.equal(canUsePlayModeInDifficulty('moto', diff, none), true);
  }

  // Caramelo Diabo no Hardcore é sempre jogável
  assert.equal(canUseCarameloDiaboInDifficulty('extreme', none), true);
  assert.equal(canUseCarameloDiaboInDifficulty('extreme', false), true);

  // Caramelo Diabo nos outros modos só libera após zerar o Hardcore
  for (const diff of ['easy', 'medium', 'hard', 'infinite']) {
    assert.equal(canUseCarameloDiaboInDifficulty(diff, none), false);
    assert.equal(canUseCarameloDiaboInDifficulty(diff, false), false);
    assert.equal(canUseCarameloDiaboInDifficulty(diff, onlyMoto), true);
    assert.equal(canUseCarameloDiaboInDifficulty(diff, onlyCaramelo), true);
    assert.equal(canUseCarameloDiaboInDifficulty(diff, both), true);
    assert.equal(canUseCarameloDiaboInDifficulty(diff, true), true);
  }
});

test('pizza delivery mission goals match updated counts per difficulty', async () => {
  const { getPizzaMissionGoal } = await import('./rules');
  assert.equal(getPizzaMissionGoal('easy'), 20);
  assert.equal(getPizzaMissionGoal('medium'), 40);
  assert.equal(getPizzaMissionGoal('hard'), 60);
  assert.equal(getPizzaMissionGoal('extreme'), 80);
  assert.equal(getPizzaMissionGoal('infinite'), 0);
});

test('manhole jet collision requires passing squarely over jet center and respects hardcore spawn grace', async () => {
  const { isDirectManholeJetCollision, getPostCutsceneTrafficGraceSeconds } = await import('./rules');

  // Exatamente no centro da coluna do jato -> acerta (Caramelo e Motoboy)
  assert.equal(isDirectManholeJetCollision(0.0, 0.0, 0.0, 0.0), true);
  assert.equal(isDirectManholeJetCollision(0.25, 0.2, 0.0, 0.35), true);
  // Se passar ao lado ou fora do centro -> desvia limpo, sem perda de vida
  assert.equal(isDirectManholeJetCollision(0.42, 0.0, 0.0, 0.0), false);
  assert.equal(isDirectManholeJetCollision(0.62, 0.0, 0.0, 0.0), false);
  assert.equal(isDirectManholeJetCollision(0.0, 0.0, 0.0, 0.55), false);
  // Pulando alto por cima do jato -> desvia limpo
  assert.equal(isDirectManholeJetCollision(0.0, 1.25, 0.0, 0.0), false);

  assert.ok(getPostCutsceneTrafficGraceSeconds('extreme') >= 2.2);
  assert.ok(getPostCutsceneTrafficGraceSeconds('easy') >= 2.6);
  assert.ok(getPostCutsceneTrafficGraceSeconds('medium') >= 2.6);
  assert.ok(getPostCutsceneTrafficGraceSeconds('hard') >= 2.6);
  assert.ok(getPostCutsceneTrafficGraceSeconds('infinite') >= 2.6);
});

test('vehicle collision subtracts 1 heart on easy, 2 on medium, 3 on hard, and kills on hardcore for moto mode', async () => {
  const { getVehicleCollisionDamage, getInitialLivesForDifficulty } = await import('./rules');

  assert.equal(getVehicleCollisionDamage('moto', 'easy', getInitialLivesForDifficulty('easy')), 1);
  assert.equal(getVehicleCollisionDamage('moto', 'medium', getInitialLivesForDifficulty('medium')), 2);
  assert.equal(getVehicleCollisionDamage('moto', 'hard', getInitialLivesForDifficulty('hard')), 3);
  assert.equal(
    getVehicleCollisionDamage('moto', 'extreme', getInitialLivesForDifficulty('extreme')),
    getInitialLivesForDifficulty('extreme'),
  );
  assert.equal(
    getVehicleCollisionDamage('moto', 'infinite', getInitialLivesForDifficulty('infinite')),
    getInitialLivesForDifficulty('infinite'),
  );

  assert.equal(getVehicleCollisionDamage('caramelo', 'easy', 10), 1);
  assert.equal(getVehicleCollisionDamage('caramelo', 'medium', 5), 3);
  assert.equal(getVehicleCollisionDamage('caramelo', 'hard', 4), 4);
  assert.equal(getVehicleCollisionDamage('caramelo', 'extreme', 6), 6);
  assert.equal(getVehicleCollisionDamage('caramelo', 'infinite', getInitialLivesForDifficulty('infinite')),
    getInitialLivesForDifficulty('infinite'),
  );
});

test('single-tap jump fires immediately on ground, cancels roll, and tolerates tiny near-ground landing height', async () => {
  const { createInitialPlayerState, triggerSingleTapJump, triggerRoll } = await import('./rules');
  const base = createInitialPlayerState('medium');

  const grounded = triggerSingleTapJump(base);
  assert.equal(grounded.jumped, true);
  assert.equal(grounded.state.isJumping, true);
  assert.ok(grounded.state.vy > 9);

  // Rolling can jump immediately on a single tap
  const rolling = triggerRoll(base);
  const rollJump = triggerSingleTapJump(rolling);
  assert.equal(rollJump.jumped, true);
  assert.equal(rollJump.state.isRolling, false);

  // Tapping slightly before touching down (y <= 0.08, descending) also jumps immediately
  const landingSoon = { ...base, isJumping: true, y: 0.05, vy: -3.2 };
  const bufferedLanding = triggerSingleTapJump(landingSoon);
  assert.equal(bufferedLanding.jumped, true);

  // High mid-air cannot double-jump directly
  const midAir = { ...base, isJumping: true, y: 0.9, vy: 4.5 };
  assert.equal(triggerSingleTapJump(midAir).jumped, false);
});

test('hold-to-jump keeps air arc smooth and higher than tap-release in both moto and caramelo modes', async () => {
  const { createInitialPlayerState, triggerSingleTapJump } = await import('./rules');

  for (const isCarameloMode of [false, true]) {
    let released = triggerSingleTapJump(createInitialPlayerState('medium')).state;
    let held = triggerSingleTapJump(createInitialPlayerState('medium')).state;

    let releasedPeakY = 0;
    let heldPeakY = 0;
    let heldHeightSum = 0;
    let releasedHeightSum = 0;

    for (let i = 0; i < 22; i++) {
      released = stepPlayerPhysics(released, 0.03, 'medium', isCarameloMode, false);
      held = stepPlayerPhysics(held, 0.03, 'medium', isCarameloMode, true);
      releasedPeakY = Math.max(releasedPeakY, released.y);
      heldPeakY = Math.max(heldPeakY, held.y);
      heldHeightSum += held.y;
      releasedHeightSum += released.y;
    }

    assert.ok(
      heldPeakY > releasedPeakY + 0.35,
      `Expected higher hold peak for ${isCarameloMode ? 'caramelo' : 'moto'}: held=${heldPeakY}, released=${releasedPeakY}`,
    );
    assert.ok(
      heldHeightSum > releasedHeightSum,
      `Expected longer air hang while holding jump for ${isCarameloMode ? 'caramelo' : 'moto'}`,
    );
  }
});

test('shouldTriggerManholeLensSplash triggers across full vertical/lateral jet plume while computeTimeOfDayAtmosphereConfig avoids red sunset sky', async () => {
  const {
    shouldTriggerManholeLensSplash,
    isDirectManholeJetCollision,
    computeTimeOfDayAtmosphereConfig,
  } = await import('./rules');

  // Plume hit while jumping high above lethal damage hitbox still triggers water/lava splash on lens
  assert.equal(isDirectManholeJetCollision(0.0, 2.1, 0.0, 0.0), false);
  assert.equal(shouldTriggerManholeLensSplash(0.0, 2.1, 0.0, 0.0), true);
  assert.equal(shouldTriggerManholeLensSplash(0.65, 0.4, 0.0, 0.8), true);
  assert.equal(shouldTriggerManholeLensSplash(1.5, 0.4, 0.0, 0.0), false);
  assert.equal(shouldTriggerManholeLensSplash(0.0, 0.4, 0.0, 1.8), false);

  const sunset = computeTimeOfDayAtmosphereConfig('sunset_dramatic');
  assert.equal(sunset.fogColorHex, '#DCEEFF');
  assert.equal(sunset.skyTintHex, '#FEF3C7');
  assert.equal(sunset.hemiSkyColorHex, '#BAE6FD');
});

test('isFirstTimeEasyTutorialEligible only activates on unseen easy non-inferno runs', async () => {
  const { isFirstTimeEasyTutorialEligible } = await import('./rules');

  assert.equal(isFirstTimeEasyTutorialEligible('easy', false, false), true);
  assert.equal(isFirstTimeEasyTutorialEligible('easy', false, true), false);
  assert.equal(isFirstTimeEasyTutorialEligible('easy', true, false), false);
  assert.equal(isFirstTimeEasyTutorialEligible('medium', false, false), false);
  assert.equal(isFirstTimeEasyTutorialEligible('hard', false, false), false);
  assert.equal(isFirstTimeEasyTutorialEligible('extreme', false, false), false);
  assert.equal(isFirstTimeEasyTutorialEligible('infinite', false, false), false);
});

test('computeMercadinhoSignLayout keeps signs and awnings clear of roofs, balconies, and poles across all commercial houses', async () => {
  const { HOUSE_VARIATIONS, isMercadinhoOrBarSpec, computeMercadinhoSignLayout } = await import('./rules');

  const commercialSpecs = HOUSE_VARIATIONS.filter((spec) => isMercadinhoOrBarSpec(spec));
  assert.ok(commercialSpecs.length > 0);

  for (const spec of commercialSpecs) {
    for (const side of ['left', 'right'] as const) {
      const layout = computeMercadinhoSignLayout(spec, side);
      const groundH = spec.stories === 2 ? spec.height * 0.52 : spec.height;

      // Main sign bottom sits strictly above the awning roof, and stays below 2nd-story windows
      assert.ok(layout.mainSignY - layout.mainSignH * 0.5 >= layout.awningY + 0.12);
      assert.ok(layout.mainSignW <= spec.width - 0.5);
      if (spec.stories === 2) {
        assert.ok(layout.mainSignY + layout.mainSignH * 0.5 <= groundH + 0.42);
      }

      // Blade wing stays compact along the corner column and clear of the lower awning
      assert.ok(layout.wingW <= 1.15);
      assert.ok(layout.wingY - layout.wingH * 0.5 >= layout.awningY + 0.14);
      assert.ok(layout.wingZ + layout.wingW * 0.5 <= layout.maxPropReachZ + 0.15);

      // Awning and street props stay safely behind utility poles (~5.3m+ inside sidewalk)
      assert.ok(layout.awningZ + layout.awningDepth * 0.5 <= layout.maxPropReachZ + 0.05);
      assert.ok(layout.maxPropReachZ - layout.zSurface <= 1.45);
    }
  }
});


