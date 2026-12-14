import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getRunCashState,
  getTransientFxState,
  hasRootHudStructureChanged,
  patchTransientFxState,
  resetRunCashState,
  resetTransientFxState,
  setRunCashState,
  setTransientFxState,
  subscribeRunCashState,
  subscribeTransientFxState,
} from './gameplayFxStore.ts';
import type { HudSnapshot } from '../components/RunnerCanvas.tsx';

function makeHud(overrides: Partial<HudSnapshot> = {}): HudSnapshot {
  return {
    score: 0,
    bestScore: 0,
    coins: 0,
    distance: 0,
    hp: 3,
    maxHp: 3,
    combo: 0,
    speed: 13.5,
    housesPassed: 0,
    leftHouseId: 1,
    leftHouseName: 'Casa 1',
    rightHouseId: 2,
    rightHouseName: 'Casa 2',
    ...overrides,
  };
}

test('runCash store updates and resets without notifying when identical', () => {
  resetRunCashState();
  let calls = 0;
  const unsub = subscribeRunCashState(() => {
    calls++;
  });

  setRunCashState((prev) => ({
    ...prev,
    amount: prev.amount + 50,
    cashPopActive: true,
    lastCashDenom: 50,
    runBills: { ...prev.runBills, n50: prev.runBills.n50 + 1 },
  }));
  assert.equal(calls, 1);
  assert.equal(getRunCashState().amount, 50);
  assert.equal(getRunCashState().runBills.n50, 1);

  setRunCashState(getRunCashState());
  assert.equal(calls, 1);

  resetRunCashState();
  assert.equal(getRunCashState().amount, 0);
  assert.equal(getRunCashState().cashPopActive, false);
  unsub();
});

test('transientFx store broadcasts vehiclePassBlur and lensSplash updates', () => {
  resetTransientFxState();
  let calls = 0;
  const unsub = subscribeTransientFxState(() => {
    calls++;
  });

  setTransientFxState((prev) => ({
    ...prev,
    vehiclePassBlur: { id: 1, side: 'left', intensity: 0.85 },
  }));
  assert.equal(calls, 1);
  assert.equal(getTransientFxState().vehiclePassBlur?.side, 'left');

  resetTransientFxState();
  assert.equal(getTransientFxState().vehiclePassBlur, null);
  resetTransientFxState();
  assert.equal(calls, 2);

  patchTransientFxState({
    redDamageFlash: 42,
    blueHitFlash: { id: 9, quality: 'perfect' },
    biteFeedbackBadge: { id: 10, text: 'MORDIDA', tone: 'perfect' },
    dodgeFeedbackBadge: 11,
    soulLiberatedBadge: 12,
    powerHudNotice: { id: 13, text: 'ATIVO', tone: 'info', powerId: 'magnet' },
  });
  assert.equal(calls, 3);
  assert.equal(getTransientFxState().redDamageFlash, 42);
  assert.equal(getTransientFxState().blueHitFlash?.quality, 'perfect');

  // Identical patch should be a no-op
  patchTransientFxState({ redDamageFlash: 42 });
  assert.equal(calls, 3);

  resetTransientFxState();
  assert.equal(calls, 4);
  assert.equal(getTransientFxState().redDamageFlash, null);
  assert.equal(getTransientFxState().blueHitFlash, null);
  assert.equal(getTransientFxState().biteFeedbackBadge, null);
  assert.equal(getTransientFxState().dodgeFeedbackBadge, null);
  assert.equal(getTransientFxState().soulLiberatedBadge, null);
  assert.equal(getTransientFxState().powerHudNotice, null);
  unsub();
});

test('hasRootHudStructureChanged ignores high-frequency bite, combo, and distance changes', () => {
  const base = makeHud({
    biteReady: false,
    combo: 3,
    distance: 50,
    hp: 3,
    isIntroCutscene: false,
    tutorialPhase: 'none',
  });
  const noisyNext = makeHud({
    biteReady: true,
    combo: 9,
    distance: 112,
    hp: 2,
    isIntroCutscene: false,
    tutorialPhase: 'none',
  });
  assert.equal(hasRootHudStructureChanged(base, noisyNext), false);

  const cutsceneChange = makeHud({
    ...noisyNext,
    brawlFinaleActive: true,
  });
  assert.equal(hasRootHudStructureChanged(base, cutsceneChange), true);
});
