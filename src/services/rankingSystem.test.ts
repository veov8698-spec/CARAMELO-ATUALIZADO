import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DAILY_MISSION_INTERVAL_MS,
  RANK_TIERS,
  buildProgressiveMissionsForRank,
  evaluateDailyNotificationSchedule,
  getRankTierByTrophies,
  normalizeMissionCashRewards,
  type DailyMissionCycleState,
  type PlayerRankingState,
} from './rankingSystem';

function makeDummyRankingState(rankIndex = 0): PlayerRankingState {
  return {
    trophies: rankIndex * 400,
    highestTrophies: rankIndex * 400,
    competitivePoints: 0,
    totalMatches: 0,
    motoWins: 0,
    carameloWins: 0,
    bestMotoCombo: 1,
    bestCarameloCombo: 1,
    totalPizzasDelivered: 0,
    totalBonesCollected: 0,
    missions: buildProgressiveMissionsForRank(rankIndex),
    lastDailyResetDay: '2026-11-13',
  };
}

test('todas as missoes possuem recompensas equilibradas entre 30 e 100 OssoCoins', () => {
  for (let rankIndex = 0; rankIndex < RANK_TIERS.length; rankIndex += 1) {
    const missions = buildProgressiveMissionsForRank(rankIndex);
    assert.ok(missions.length >= 10, `rank ${rankIndex} deve ter missoes completas`);
    for (const m of missions) {
      assert.ok(
        m.cashReward >= 30 && m.cashReward <= 100,
        `missao ${m.id} no rank ${rankIndex} teve recompensa fora de [30..100]: ${m.cashReward}`,
      );
      if (m.frequency === 'daily') {
        assert.ok(
          m.cashReward === 30 || m.cashReward === 40,
          `missao diaria ${m.id} deve pagar 30 ou 40 (obtido ${m.cashReward})`,
        );
      }
      if (m.frequency === 'season') {
        assert.equal(m.cashReward, 100, `missao season ${m.id} deve pagar 100`);
      }
    }
  }
});

test('normalizeMissionCashRewards corrige missoes antigas com valores altos acima de 100', () => {
  const legacyMissions = buildProgressiveMissionsForRank(2).map((m) => ({
    ...m,
    cashReward: m.frequency === 'season' ? 2400 : 850,
  }));
  const normalized = normalizeMissionCashRewards(legacyMissions, 2);
  for (const m of normalized) {
    assert.ok(
      m.cashReward >= 30 && m.cashReward <= 100,
      `missao legada ${m.id} nao normalizada: ${m.cashReward}`,
    );
  }
});

test('evaluateDailyNotificationSchedule dispara na chegada inicial, aguarda 24h e respeita toggle desativado', () => {
  const state = makeDummyRankingState(1);
  const t0 = 1_794_600_000_000;
  const emptyCycle: DailyMissionCycleState = {
    lastNotifiedAtMs: 0,
    lastDismissedAtMs: 0,
    featuredMissionId: '',
    cycleCount: 0,
  };

  // 1. Primeira abertura com notificacao ativa -> dispara missao diaria
  const first = evaluateDailyNotificationSchedule({
    nowMs: t0,
    enabled: true,
    cycleState: emptyCycle,
    rankingState: state,
  });
  assert.equal(first.shouldShow, true);
  assert.equal(first.isNew24hCycle, true);
  assert.equal(first.mission.frequency, 'daily');
  assert.equal(first.nextCycleState.cycleCount, 1);

  // 2. 12 horas depois -> ainda dentro da janela de 24h, nao reenvia
  const mid = evaluateDailyNotificationSchedule({
    nowMs: t0 + 12 * 60 * 60 * 1000,
    enabled: true,
    cycleState: first.nextCycleState,
    rankingState: state,
  });
  assert.equal(mid.shouldShow, false);
  assert.equal(mid.isNew24hCycle, false);

  // 3. Exatamente 24h depois -> chega nova missao diaria (rotacionada)
  const nextDay = evaluateDailyNotificationSchedule({
    nowMs: t0 + DAILY_MISSION_INTERVAL_MS,
    enabled: true,
    cycleState: first.nextCycleState,
    rankingState: state,
  });
  assert.equal(nextDay.shouldShow, true);
  assert.equal(nextDay.isNew24hCycle, true);
  assert.equal(nextDay.nextCycleState.cycleCount, 2);
  assert.notEqual(
    nextDay.mission.id,
    first.mission.id,
    'missao diaria de 24h deve rotacionar para outra diaria',
  );

  // 4. Quando o jogador desativa nas configuracoes -> shouldShow fica false mesmo completando 24h
  const mutedDay = evaluateDailyNotificationSchedule({
    nowMs: t0 + DAILY_MISSION_INTERVAL_MS * 2,
    enabled: false,
    cycleState: nextDay.nextCycleState,
    rankingState: state,
  });
  assert.equal(mutedDay.shouldShow, false);
});

test('RANK_TIERS possui 20 patentes progressivas e unicas em ordem crescente', () => {
  assert.equal(RANK_TIERS.length, 20);
  const ids = new Set(RANK_TIERS.map((r) => r.id));
  assert.equal(ids.size, 20);
  for (let i = 0; i < RANK_TIERS.length; i += 1) {
    assert.equal(RANK_TIERS[i].index, i);
    if (i > 0) {
      assert.ok(
        RANK_TIERS[i].minTrophies > RANK_TIERS[i - 1].minTrophies,
        `Patente ${i} deve exigir mais pontos que ${i - 1}`,
      );
    }
    assert.equal(getRankTierByTrophies(RANK_TIERS[i].minTrophies).id, RANK_TIERS[i].id);
  }
});
