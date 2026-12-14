import test from 'node:test';
import assert from 'node:assert/strict';
import {
  RANK_TIERS,
  buildProgressiveMissionsForRank,
  evaluateMatchCompetitiveProgress,
  getChallengeStageForRank,
  type PlayerRankingState,
} from './rankingSystem';

test('getChallengeStageForRank maps 20 ranks cleanly onto 4 difficulty stages', () => {
  assert.equal(getChallengeStageForRank(0).id, 'intro');
  assert.equal(getChallengeStageForRank(3).label, 'Inicial');

  assert.equal(getChallengeStageForRank(4).id, 'intermediate');
  assert.equal(getChallengeStageForRank(9).label, 'Intermediário');

  assert.equal(getChallengeStageForRank(10).id, 'advanced');
  assert.equal(getChallengeStageForRank(14).label, 'Avançado');

  assert.equal(getChallengeStageForRank(15).id, 'extreme');
  assert.equal(getChallengeStageForRank(19).label, 'Extremo');
});

test('progressive challenge curve increases targets fairly from intro to extreme while keeping fair HP requirements', () => {
  const intro = buildProgressiveMissionsForRank(0);
  const inter = buildProgressiveMissionsForRank(6);
  const adv = buildProgressiveMissionsForRank(12);
  const ext = buildProgressiveMissionsForRank(19);

  assert.ok(intro.length >= 4);
  assert.equal(intro.length, ext.length);
  assert.equal(intro[0].challengeStage, 'intro');
  assert.equal(inter[0].challengeStage, 'intermediate');
  assert.equal(adv[0].challengeStage, 'advanced');
  assert.equal(ext[0].challengeStage, 'extreme');

  const pizzaIntro = intro.find((m) => m.metric === 'pizza_deliveries')!;
  const pizzaInter = inter.find((m) => m.metric === 'pizza_deliveries')!;
  const pizzaAdv = adv.find((m) => m.metric === 'pizza_deliveries')!;
  const pizzaExt = ext.find((m) => m.metric === 'pizza_deliveries')!;

  assert.ok(pizzaIntro.target < pizzaInter.target);
  assert.ok(pizzaInter.target < pizzaAdv.target);
  assert.ok(pizzaAdv.target < pizzaExt.target);

  for (const m of [...intro, ...inter, ...adv, ...ext]) {
    assert.ok(m.cashReward >= 30 && m.cashReward <= 100, `reward out of bounds: ${m.cashReward}`);
    if (m.requiredMinHp !== undefined) {
      assert.ok(m.requiredMinHp <= 4, `HP requirement too high for medium/hard modes: ${m.requiredMinHp}`);
    }
  }
});

test('evaluateMatchCompetitiveProgress updates dog_dodges accurately and preserves cumulative progress', () => {
  const state: PlayerRankingState = {
    trophies: 120,
    highestTrophies: 120,
    competitivePoints: 500,
    totalMatches: 2,
    motoWins: 1,
    carameloWins: 1,
    bestMotoCombo: 3,
    bestCarameloCombo: 3,
    totalPizzasDelivered: 8,
    totalBonesCollected: 10,
    missions: [
      {
        id: 'daily_test_dodge',
        title: 'Desviar Cães',
        description: 'Desvie',
        mode: 'moto',
        frequency: 'daily',
        metric: 'dog_dodges',
        progress: 2,
        target: 6,
        trophiesReward: 30,
        cashReward: 40,
        claimed: false,
        challengeStage: getChallengeStageForRank(1).id,
      },
      {
        id: 'season_keep_progress',
        title: 'Maratona',
        description: 'Vitórias',
        mode: 'caramelo',
        frequency: 'season',
        metric: 'motoboys_captured',
        progress: 4,
        target: 10,
        trophiesReward: 90,
        cashReward: 100,
        claimed: false,
      },
    ],
    lastDailyResetDay: new Date().toISOString().slice(0, 10),
  };

  assert.equal(RANK_TIERS.length, 20);

  const res = evaluateMatchCompetitiveProgress(state, {
    mode: 'moto',
    isVictory: true,
    score: 2500,
    distance: 700,
    hpLeft: 4,
    pizzasDelivered: 5,
    dodgeCount: 3,
    cashEarnedInRun: 80,
    maxPickupCombo: 4,
    bonesCollected: 0,
    bitesLanded: 0,
    motoboysDefeated: 0,
    vehicleHitsTaken: 0,
  });

  const dodgeMission = res.nextState.missions.find((m) => m.id === 'daily_test_dodge')!;
  const seasonMission = res.nextState.missions.find((m) => m.id === 'season_keep_progress')!;
  assert.equal(dodgeMission.progress, 5);
  assert.equal(seasonMission.progress, 4);
  assert.ok(res.nextState.trophies >= 120);
});
