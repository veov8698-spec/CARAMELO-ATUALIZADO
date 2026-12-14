import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  MAX_POWERS_PER_GAMEPLAY,
  MAX_REVIVE_STOCK,
  POWER_UPS_CATALOG,
  createEmptyPowerInventory,
  createFreshUsedPowersInRun,
  getPowerActivationEligibility,
  getPowerMaxStock,
  clampStock,
} from './powersCatalog';

test('catálogo possui os 4 poderes consumíveis com durações rápidas (10s/10s/8s), Reviver (máx 5) e preços atualizados', () => {
  assert.equal(POWER_UPS_CATALOG.length, 4);
  assert.deepEqual(
    POWER_UPS_CATALOG.map((p) => p.id),
    ['immunity', 'magnet', 'helicopter', 'revive'],
  );
  const byId = Object.fromEntries(POWER_UPS_CATALOG.map((p) => [p.id, p]));
  assert.equal(byId.immunity.durationSec, 10);
  assert.equal(byId.magnet.durationSec, 10);
  assert.equal(byId.helicopter.durationSec, 8);
  assert.equal(byId.revive.durationSec, 0);
  assert.equal(byId.revive.triggerMode, 'passive_death');
  assert.equal(getPowerMaxStock('revive'), MAX_REVIVE_STOCK);
  assert.equal(MAX_REVIVE_STOCK, 5);
  assert.equal(MAX_POWERS_PER_GAMEPLAY, 5);
  assert.ok(byId.immunity.price >= 4000);
  assert.ok(byId.magnet.price >= 3500);
  assert.ok(byId.helicopter.price >= 12000);
  assert.ok(byId.revive.price >= 8000);
});

test('bloqueia ativação fora da corrida, sem estoque ou helicóptero no Inferno', () => {
  const empty = createEmptyPowerInventory();
  const unused = createFreshUsedPowersInRun();

  const locked = getPowerActivationEligibility({
    powerId: 'immunity',
    stock: { ...empty, immunity: 2 },
    usedInRun: unused,
    powersUsedCount: 0,
    isInfernoMap: false,
    immunityActive: false,
    magnetActive: false,
    helicopterActive: false,
    isGameplayReady: false,
  });
  assert.equal(locked.canActivate, false);
  assert.equal(locked.status, 'cutscene_locked');

  const noStock = getPowerActivationEligibility({
    powerId: 'magnet',
    stock: empty,
    usedInRun: unused,
    powersUsedCount: 0,
    isInfernoMap: false,
    immunityActive: false,
    magnetActive: false,
    helicopterActive: false,
    isGameplayReady: true,
  });
  assert.equal(noStock.canActivate, false);
  assert.equal(noStock.status, 'out_of_stock');

  const heliInfernoBlocked = getPowerActivationEligibility({
    powerId: 'helicopter',
    stock: { immunity: 2, magnet: 2, helicopter: 2, revive: 0 },
    usedInRun: unused,
    powersUsedCount: 0,
    isInfernoMap: true,
    immunityActive: false,
    magnetActive: false,
    helicopterActive: false,
    isGameplayReady: true,
  });
  assert.equal(heliInfernoBlocked.canActivate, false);
  assert.equal(heliInfernoBlocked.status, 'inferno_blocked');
});

test('aplica limite total de 5 poderes na gameplay e bloqueia duplicação ativa', () => {
  const stock = { immunity: 10, magnet: 10, helicopter: 10, revive: 5 };
  const unused = createFreshUsedPowersInRun();

  const ok = getPowerActivationEligibility({
    powerId: 'immunity',
    stock,
    usedInRun: unused,
    powersUsedCount: 4,
    isInfernoMap: false,
    immunityActive: false,
    magnetActive: false,
    helicopterActive: false,
    isGameplayReady: true,
  });
  assert.equal(ok.canActivate, true);
  assert.equal(ok.status, 'available');

  const activeBlock = getPowerActivationEligibility({
    powerId: 'immunity',
    stock,
    usedInRun: { ...unused, immunity: true },
    powersUsedCount: 1,
    isInfernoMap: false,
    immunityActive: true,
    magnetActive: false,
    helicopterActive: false,
    isGameplayReady: true,
  });
  assert.equal(activeBlock.canActivate, false);
  assert.equal(activeBlock.status, 'active');

  const limitBlock = getPowerActivationEligibility({
    powerId: 'immunity',
    stock,
    usedInRun: { ...unused, immunity: true },
    powersUsedCount: 5,
    isInfernoMap: false,
    immunityActive: false,
    magnetActive: false,
    helicopterActive: false,
    isGameplayReady: true,
  });
  assert.equal(limitBlock.canActivate, false);
  assert.equal(limitBlock.status, 'gameplay_limit_reached');

  const revivePassive = getPowerActivationEligibility({
    powerId: 'revive',
    stock,
    usedInRun: unused,
    powersUsedCount: 5,
    isInfernoMap: true,
    immunityActive: false,
    magnetActive: false,
    helicopterActive: false,
    isGameplayReady: true,
  });
  assert.equal(revivePassive.canActivate, false);
  assert.equal(revivePassive.status, 'passive_auto');
});

test('bloqueia sobreposição incompatível entre Imunidade e Helicóptero, mas permite Ímã com ambos', () => {
  const stock = { immunity: 3, magnet: 3, helicopter: 3, revive: 2 };
  const unused = createFreshUsedPowersInRun();

  const heliBlockedWhileImmune = getPowerActivationEligibility({
    powerId: 'helicopter',
    stock,
    usedInRun: { ...unused, immunity: true },
    powersUsedCount: 1,
    isInfernoMap: false,
    immunityActive: true,
    magnetActive: false,
    helicopterActive: false,
    isGameplayReady: true,
  });
  assert.equal(heliBlockedWhileImmune.canActivate, false);
  assert.equal(heliBlockedWhileImmune.status, 'incompatible_active');

  const immuneBlockedWhileHeli = getPowerActivationEligibility({
    powerId: 'immunity',
    stock,
    usedInRun: { ...unused, helicopter: true },
    powersUsedCount: 1,
    isInfernoMap: false,
    immunityActive: false,
    magnetActive: false,
    helicopterActive: true,
    isGameplayReady: true,
  });
  assert.equal(immuneBlockedWhileHeli.canActivate, false);
  assert.equal(immuneBlockedWhileHeli.status, 'incompatible_active');

  const magnetWithHeli = getPowerActivationEligibility({
    powerId: 'magnet',
    stock,
    usedInRun: { ...unused, helicopter: true },
    powersUsedCount: 1,
    isInfernoMap: false,
    immunityActive: false,
    magnetActive: false,
    helicopterActive: true,
    isGameplayReady: true,
  });
  assert.equal(magnetWithHeli.canActivate, true);
  assert.equal(magnetWithHeli.status, 'available');
});

test('modo Caramelo restringe poderes exclusivamente para Imunidade Espectral e Segunda Chance (Reviver)', async () => {
  const { isPowerAllowedForPlayMode, getAllowedPowersForPlayMode } = await import('./powersCatalog');

  assert.equal(isPowerAllowedForPlayMode('immunity', 'caramelo'), true);
  assert.equal(isPowerAllowedForPlayMode('revive', 'caramelo'), true);
  assert.equal(isPowerAllowedForPlayMode('magnet', 'caramelo'), false);
  assert.equal(isPowerAllowedForPlayMode('helicopter', 'caramelo'), false);

  assert.deepEqual(
    getAllowedPowersForPlayMode('caramelo').map((spec) => spec.id),
    ['immunity', 'revive'],
  );
  assert.deepEqual(
    getAllowedPowersForPlayMode('moto').map((spec) => spec.id),
    ['immunity', 'magnet', 'helicopter', 'revive'],
  );

  const fullStock = { immunity: 3, magnet: 3, helicopter: 3, revive: 2 };
  const unused = createFreshUsedPowersInRun();

  const magnetInCaramelo = getPowerActivationEligibility({
    powerId: 'magnet',
    stock: fullStock,
    usedInRun: unused,
    powersUsedCount: 0,
    isInfernoMap: false,
    immunityActive: false,
    magnetActive: false,
    helicopterActive: false,
    isGameplayReady: true,
    playMode: 'caramelo',
  });
  assert.equal(magnetInCaramelo.canActivate, false);
  assert.equal(magnetInCaramelo.status, 'moto_only_blocked');

  const heliInCaramelo = getPowerActivationEligibility({
    powerId: 'helicopter',
    stock: fullStock,
    usedInRun: unused,
    powersUsedCount: 0,
    isInfernoMap: false,
    immunityActive: false,
    magnetActive: false,
    helicopterActive: false,
    isGameplayReady: true,
    playMode: 'caramelo',
  });
  assert.equal(heliInCaramelo.canActivate, false);
  assert.equal(heliInCaramelo.status, 'moto_only_blocked');

  const immunityInCaramelo = getPowerActivationEligibility({
    powerId: 'immunity',
    stock: fullStock,
    usedInRun: unused,
    powersUsedCount: 0,
    isInfernoMap: false,
    immunityActive: false,
    magnetActive: false,
    helicopterActive: false,
    isGameplayReady: true,
    playMode: 'caramelo',
  });
  assert.equal(immunityInCaramelo.canActivate, true);
  assert.equal(immunityInCaramelo.status, 'available');
});

test('clampStock sanitiza valores inválidos e limites (incluindo máx 5 do Reviver)', () => {
  assert.equal(clampStock(-5), 0);
  assert.equal(clampStock(Number.NaN), 0);
  assert.equal(clampStock(3.9), 3);
  assert.equal(clampStock(250), 99);
  assert.equal(clampStock(12, getPowerMaxStock('revive')), 5);
});
