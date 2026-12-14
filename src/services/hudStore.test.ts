import assert from 'node:assert/strict';
import test from 'node:test';
import {
  getHudSnapshot,
  setHudSnapshot,
  shallowEqualHudSlice,
  subscribeHudSnapshot,
} from './hudStore.ts';
import type { HudSnapshot } from '../components/RunnerCanvas.tsx';

function makeHud(overrides: Partial<HudSnapshot> = {}): HudSnapshot {
  return {
    score: 0,
    bestScore: 0,
    coins: 0,
    distance: 0,
    hp: 3,
    maxHp: 3,
    combo: 1,
    speed: 0,
    housesPassed: 0,
    leftHouseId: 1,
    leftHouseName: 'Casa 1',
    rightHouseId: 2,
    rightHouseName: 'Casa 2',
    ...overrides,
  };
}

test('hudStore broadcasts snapshot updates and unsubscribes cleanly', () => {
  setHudSnapshot(null);
  assert.equal(getHudSnapshot(), null);

  let notifications = 0;
  const unsubscribe = subscribeHudSnapshot(() => {
    notifications++;
  });

  const snap1 = makeHud({ score: 150, speed: 42 });
  setHudSnapshot(snap1);
  assert.equal(getHudSnapshot(), snap1);
  assert.equal(notifications, 1);

  setHudSnapshot(snap1);
  assert.equal(notifications, 1);

  unsubscribe();
  setHudSnapshot(makeHud({ score: 300 }));
  assert.equal(notifications, 1);
  setHudSnapshot(null);
});

test('shallowEqualHudSlice prevents re-renders when unrelated fields change', () => {
  const a = { speed: 55, coins: 12 };
  const b = { speed: 55, coins: 12 };
  const c = { speed: 56, coins: 12 };
  assert.equal(shallowEqualHudSlice(a, b), true);
  assert.equal(shallowEqualHudSlice(a, c), false);
});
