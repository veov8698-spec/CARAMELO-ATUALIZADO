import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getSmartDefaultGraphicsPreset,
  resolveAdaptiveRenderConfig,
  type DevicePerformanceProfile,
} from './devicePerformance.ts';

function makeProfile(overrides: Partial<DevicePerformanceProfile> = {}): DevicePerformanceProfile {
  return {
    engine: 'chromium',
    isMobile: true,
    isWebViewOrTwa: false,
    isLowMemory: false,
    cpuCores: 8,
    deviceMemoryGb: 6,
    nativeDpr: 3,
    maxTextureSize: 4096,
    maxCapabilitiesAnisoHint: 4,
    gpuRenderer: 'Adreno (TM) 642L',
    isSoftwareGl: false,
    tier: 'high',
    tierLabel: 'Mobile • Chromium • Nível Alto',
    ...overrides,
  };
}

test('mobile defaults prioritize smooth framerate without dynamic shadowMap overhead', () => {
  const mobileHigh = makeProfile({ tier: 'high', isMobile: true });
  const mobileMid = makeProfile({ tier: 'mid', isMobile: true });
  const mobileLow = makeProfile({ tier: 'low', isMobile: true });
  const desktopHigh = makeProfile({ tier: 'high', isMobile: false, nativeDpr: 1.5 });

  assert.equal(getSmartDefaultGraphicsPreset(mobileHigh), 'medium');
  assert.equal(getSmartDefaultGraphicsPreset(mobileMid), 'medium');
  assert.equal(getSmartDefaultGraphicsPreset(mobileLow), 'low');
  assert.equal(getSmartDefaultGraphicsPreset(desktopHigh), 'ultra');

  const mobileCfg = resolveAdaptiveRenderConfig('medium', 'medium', mobileHigh);
  assert.ok(mobileCfg.maxPixelRatio >= 1.35);
  assert.equal(mobileCfg.enableProjectedShadows, false);
  assert.equal(mobileCfg.enableContactShadows, true);
  assert.ok(mobileCfg.maxAnisotropyCap >= 2);
  assert.equal(mobileCfg.roadBumpScale, 0);

  const mobileLowCfg = resolveAdaptiveRenderConfig('low', 'medium', mobileLow);
  assert.ok(mobileLowCfg.maxPixelRatio >= 1.1);

  const desktopCfg = resolveAdaptiveRenderConfig('ultra', 'high', desktopHigh);
  assert.equal(desktopCfg.enableProjectedShadows, true);
  assert.ok(desktopCfg.maxPixelRatio >= 1.5);
});

test('firefox desktop calibrates DPR, shadowMapSize and anisotropy for smooth WebRender compositing', () => {
  const firefoxDesktop = makeProfile({
    engine: 'firefox',
    isMobile: false,
    tier: 'high',
    nativeDpr: 2,
    maxCapabilitiesAnisoHint: 16,
  });

  assert.equal(getSmartDefaultGraphicsPreset(firefoxDesktop), 'ultra');
  const ffCfg = resolveAdaptiveRenderConfig('ultra', 'medium', firefoxDesktop);
  assert.equal(ffCfg.enableProjectedShadows, true);
  assert.equal(ffCfg.shadowMapSize, 1024);
  assert.equal(ffCfg.maxAnisotropyCap, 4);
  assert.ok(ffCfg.maxPixelRatio <= 1.35);
});
