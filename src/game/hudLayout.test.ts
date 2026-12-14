import test from 'node:test';
import assert from 'node:assert/strict';
import {
  clampHudControlScale,
  computeResponsiveControlMetrics,
  DEFAULT_HUD_CONTROL_SCALE,
  HUD_SCALE_PRESETS,
  MAX_HUD_CONTROL_SCALE,
  MIN_HUD_CONTROL_SCALE,
} from './hudLayout.ts';

test('hudLayout clamps requested scales into [0.80, 1.32] and handles non-finite inputs', () => {
  assert.equal(clampHudControlScale(NaN), DEFAULT_HUD_CONTROL_SCALE);
  assert.equal(clampHudControlScale(0.2), MIN_HUD_CONTROL_SCALE);
  assert.equal(clampHudControlScale(2.5), MAX_HUD_CONTROL_SCALE);
  assert.equal(clampHudControlScale(1.164), 1.16);
  assert.equal(HUD_SCALE_PRESETS.length, 4);
});

test('hudLayout prevents button cluster collision on narrow mobile viewports while preserving full scale on wider screens', () => {
  const narrow = computeResponsiveControlMetrics(1.32, 360);
  assert.ok(narrow.effectiveScale <= 1.08, `Expected safe cap on 360px, got ${narrow.effectiveScale}`);
  assert.equal(narrow.leftOrigin, 'bottom left');
  assert.equal(narrow.rightOrigin, 'bottom right');

  const phone = computeResponsiveControlMetrics(1.15, 390);
  assert.equal(phone.effectiveScale, 1.15);

  const desktop = computeResponsiveControlMetrics(1.3, 1280);
  assert.equal(desktop.effectiveScale, 1.3);
  assert.ok(desktop.buttonGapPx >= 12);
});
