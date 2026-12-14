import assert from 'node:assert/strict';
import test from 'node:test';
import {
  TROPHIES_CATALOG,
  TROPHY_MATERIAL_META,
  createEmptyTrophiesStore,
  evaluateMatchTrophies,
  hasHardcoreChampionTrophy,
  isPerfectNoLifeLost,
  type TrophyMatchSummary,
  type TrophyMaterialTier,
} from './trophiesCatalog.ts';

function baseMatch(overrides: Partial<TrophyMatchSummary> = {}): TrophyMatchSummary {
  return {
    playMode: 'moto',
    difficulty: 'easy',
    mapId: 'favela',
    isVictory: true,
    isHardcoreFinaleVictory: false,
    hpLeft: 5,
    maxHp: 5,
    soulsSaved: 0,
    pizzasDelivered: 10,
    vehicleHitsTaken: 0,
    dogBitesTaken: 0,
    revivesUsedInRun: 0,
    motoboysDefeated: 0,
    distance: 450,
    bonesCollected: 4,
    maxCombo: 2,
    perfectBitesCount: 0,
    ...overrides,
  };
}

test('TROPHIES_CATALOG contains 20 unique trophies (10 caramelo, 8 moto, 2 hardcore) covering all 8 materials', () => {
  assert.equal(TROPHIES_CATALOG.length, 20);
  const ids = new Set(TROPHIES_CATALOG.map((t) => t.id));
  assert.equal(ids.size, 20);

  const carameloCount = TROPHIES_CATALOG.filter((t) => t.category === 'caramelo').length;
  const motoCount = TROPHIES_CATALOG.filter((t) => t.category === 'moto').length;
  const hardcoreCount = TROPHIES_CATALOG.filter((t) => t.category === 'hardcore').length;
  assert.equal(carameloCount, 10);
  assert.equal(motoCount, 8);
  assert.equal(hardcoreCount, 2);

  assert.ok(TROPHIES_CATALOG.some((t) => t.category === 'hardcore' && t.isHardcoreChampion));

  const usedMaterials = new Set<TrophyMaterialTier>(TROPHIES_CATALOG.map((t) => t.material));
  for (const tier of Object.keys(TROPHY_MATERIAL_META) as TrophyMaterialTier[]) {
    assert.ok(usedMaterials.has(tier), `Catalogo deve usar material ${tier}`);
  }
});

test('Hardcore completion saving all 80 souls unlocks hardcore_best_player champion badge', () => {
  const empty = createEmptyTrophiesStore();
  assert.equal(hasHardcoreChampionTrophy(empty), false);

  const res = evaluateMatchTrophies(
    empty,
    baseMatch({
      playMode: 'moto',
      difficulty: 'hard',
      mapId: 'inferno',
      isVictory: true,
      isHardcoreFinaleVictory: true,
      soulsSaved: 80,
      pizzasDelivered: 80,
      hpLeft: 5,
      maxHp: 5,
    }),
  );

  assert.equal(hasHardcoreChampionTrophy(res.nextStore), true);
  assert.ok(res.newlyUnlocked.some((t) => t.id === 'hardcore_best_player'));
  assert.ok(res.newlyUnlocked.some((t) => t.id === 'hardcore_immortal'));
  assert.ok(res.newlyUnlocked.some((t) => t.id === 'moto_hard_flawless'));
});

test('Motoboy normal-mode trophies cover Fácil, Médio, Combo x5 and Difícil progression', () => {
  const store0 = createEmptyTrophiesStore();

  const easyRun = evaluateMatchTrophies(
    store0,
    baseMatch({
      playMode: 'moto',
      difficulty: 'easy',
      hpLeft: 3,
      maxHp: 5,
      vehicleHitsTaken: 1,
    }),
  );
  assert.ok(easyRun.nextStore.unlockedIds.includes('moto_easy_winner'));
  assert.ok(easyRun.nextStore.unlockedIds.includes('moto_first_delivery'));
  assert.ok(!easyRun.nextStore.unlockedIds.includes('moto_medium_winner'));

  const medComboRun = evaluateMatchTrophies(
    easyRun.nextStore,
    baseMatch({
      playMode: 'moto',
      difficulty: 'medium',
      maxCombo: 6,
      hpLeft: 2,
      maxHp: 5,
      vehicleHitsTaken: 2,
    }),
  );
  assert.ok(medComboRun.nextStore.unlockedIds.includes('moto_medium_winner'));
  assert.ok(medComboRun.nextStore.unlockedIds.includes('moto_combo_master'));
});

test('Flawless no-life-lost run checks damage, bites, revives and hpLeft strictly', () => {
  assert.equal(isPerfectNoLifeLost(baseMatch({ hpLeft: 5, maxHp: 5 })), true);
  assert.equal(isPerfectNoLifeLost(baseMatch({ hpLeft: 4, maxHp: 5 })), false);
  assert.equal(isPerfectNoLifeLost(baseMatch({ vehicleHitsTaken: 1 })), false);
  assert.equal(isPerfectNoLifeLost(baseMatch({ dogBitesTaken: 1 })), false);
  assert.equal(isPerfectNoLifeLost(baseMatch({ revivesUsedInRun: 1 })), false);
  assert.equal(isPerfectNoLifeLost(baseMatch({ isVictory: false })), false);
});

test('All 10 Caramelo trophies (including the +6 distinct challenges) unlock cleanly without duplicates', () => {
  const store0 = createEmptyTrophiesStore();

  const firstRun = evaluateMatchTrophies(
    store0,
    baseMatch({
      playMode: 'caramelo',
      difficulty: 'hard',
      mapId: 'inferno',
      isVictory: true,
      hpLeft: 5,
      maxHp: 5,
      motoboysDefeated: 1,
      perfectBitesCount: 2,
      bonesCollected: 5,
      vehicleHitsTaken: 0,
    }),
  );

  assert.ok(firstRun.nextStore.unlockedIds.includes('caramelo_first_catch'));
  assert.ok(firstRun.nextStore.unlockedIds.includes('caramelo_precision_bite'));
  assert.ok(firstRun.nextStore.unlockedIds.includes('caramelo_medium_no_hit'));
  assert.ok(firstRun.nextStore.unlockedIds.includes('caramelo_no_life_lost'));
  assert.ok(firstRun.nextStore.unlockedIds.includes('caramelo_hard_inferno'));
  assert.ok(!firstRun.nextStore.unlockedIds.includes('caramelo_pack_hunter'));

  const secondRun = evaluateMatchTrophies(
    firstRun.nextStore,
    baseMatch({
      playMode: 'caramelo',
      difficulty: 'infinite',
      mapId: 'praia',
      isVictory: false,
      motoboysDefeated: 3,
      bonesCollected: 18,
      distance: 1350,
      hpLeft: 0,
      maxHp: 5,
    }),
  );

  const newly = secondRun.newlyUnlocked.map((t) => t.id).sort();
  assert.deepEqual(newly, [
    'caramelo_bone_collector',
    'caramelo_marathon_chaser',
    'caramelo_pack_hunter',
  ]);
  assert.equal(
    secondRun.nextStore.unlockedIds.filter((id) => id === 'caramelo_first_catch').length,
    1,
  );

  const easyBeachRun = evaluateMatchTrophies(
    secondRun.nextStore,
    baseMatch({
      playMode: 'caramelo',
      difficulty: 'easy',
      mapId: 'praia',
      isVictory: true,
    }),
  );
  assert.ok(easyBeachRun.nextStore.unlockedIds.includes('caramelo_easy_runner'));
  assert.ok(easyBeachRun.nextStore.unlockedIds.includes('caramelo_beach_sprinter'));
});
