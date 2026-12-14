import test from 'node:test';
import assert from 'node:assert/strict';
import { computePercentilesAndRates } from './performanceProfiler.ts';

test('computePercentilesAndRates computes steady 60fps and 1% low drops accurately', () => {
  const frames = [
    16.6, 16.7, 16.6, 16.7, 16.6, 16.7, 16.6, 16.7, 16.6, 16.7,
    16.6, 16.7, 16.6, 16.7, 16.6, 16.7, 16.6, 16.7, 16.6, 50.0,
  ];
  const cpu = new Array(20).fill(5.2);
  const render = new Array(20).fill(3.1);
  const lod = new Array(20).fill(0.9);
  const hud = new Array(20).fill(0.4);

  const stats = computePercentilesAndRates(frames, cpu, render, lod, hud);
  assert.ok(stats.avgFps > 50 && stats.avgFps < 60, `Expected avgFps ~54.6, got ${stats.avgFps}`);
  assert.ok(stats.low1PercentFps <= 25, `Expected 1% low to catch 50ms spike, got ${stats.low1PercentFps}`);
  assert.equal(stats.avgCpuTotalMs, 5.2);
  assert.equal(stats.avgCpuRenderMs, 3.1);
  assert.equal(stats.avgCpuLodCullMs, 0.9);
  assert.equal(stats.avgCpuHudMs, 0.4);
});
