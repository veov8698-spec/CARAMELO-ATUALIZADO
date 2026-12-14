import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createPrewarmBotState,
  PREWARM_MAX_DURATION_SEC,
  stepPrewarmBot,
} from './prewarmBot.ts';

test('prewarmBot scans forward along the route, raises progress, and completes only when shaders are ready or timeout', () => {
  let state = createPrewarmBotState(true, 1.0);
  assert.equal(state.active, true);
  assert.equal(state.done, false);

  const zPositions: number[] = [];
  for (let i = 0; i < 6; i++) {
    state = stepPrewarmBot(state, 0.12, false, false);
    zPositions.push(state.botZ);
  }
  assert.ok(zPositions[zPositions.length - 1] < zPositions[0], 'Bot must move forward down the track');
  assert.ok(state.progress >= 20 && state.progress <= 94);

  // Step past nominal duration while shaders still report false -> enters compiling_shaders
  for (let i = 0; i < 4; i++) {
    state = stepPrewarmBot(state, 0.1, false, false);
  }
  assert.equal(state.done, false);
  assert.equal(state.stage, 'compiling_shaders');

  // Completing as soon as shaders report ready
  state = stepPrewarmBot(state, 0.05, true, false);
  assert.equal(state.done, true);
  assert.equal(state.active, false);
  assert.equal(state.progress, 100);
  assert.equal(state.stage, 'completed');
});

test('prewarmBot guarantees completion at safety timeout even if shadersReady stays false', () => {
  let state = createPrewarmBotState(true, 1.2);
  let steps = 0;
  while (!state.done && steps < 60) {
    state = stepPrewarmBot(state, 0.1, false, false);
    steps++;
  }
  assert.equal(state.done, true);
  assert.equal(state.progress, 100);
  assert.ok(state.elapsedSec <= PREWARM_MAX_DURATION_SEC + 0.15);
});
