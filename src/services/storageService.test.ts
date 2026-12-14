import test from 'node:test';
import assert from 'node:assert/strict';
import { isAdmModeUser, isInfiniteMoneyUser, getSkinPurchaseCost, storage } from './storageService';
import { apiService } from './apiService';
import {
  OSSO_COIN_BRL_VALUE,
  brlToOssoCoins,
  ossoCoinsToBrl,
} from '../data/currencyConfig';
import { INITIAL_SKINS } from '../data/initialData';
import type { User } from '../types';

const BASE_STATS: User['stats'] = {
  maiorPontuacao: 0,
  motoqueirosMordidos: 0,
  chinelosDesviados: 0,
  distanciaKm: 0,
  conquistasDesbloqueadas: 0,
  totalConquistas: 10,
  statusQuebrada: 'Filhote de Calçada',
};

test('ADM mode and infinite coins are strictly blocked for guests and regular players', () => {
  assert.equal(isAdmModeUser(null), false);
  assert.equal(isAdmModeUser(undefined), false);
  assert.equal(isInfiniteMoneyUser(null), false);
  assert.equal(isInfiniteMoneyUser(undefined), false);

  const spoofedPlayer: User = {
    id: 'usr-player-99',
    nickname: 'kelvin-googe-lex',
    email: 'valdir@example.com',
    role: 'player',
    ossoCoins: 500,
    skinEquipadaId: 'skin-tradicional',
    status: 'Ativo',
    criadoEm: '2026-10-01T00:00:00Z',
    ultimoAcesso: '2026-10-01T00:00:00Z',
    stats: BASE_STATS,
    inventarioSkinIds: ['skin-tradicional'],
  };

  assert.equal(isAdmModeUser(spoofedPlayer), false);
  assert.equal(isInfiniteMoneyUser(spoofedPlayer), false);
});

test('ADM mode allows authenticated admin/root accounts and never auto-authenticates as ADM guest', () => {
  const adminUser: User = {
    id: 'usr-valdir-01',
    nickname: 'Valdir ADM',
    email: 'valdir@caramelorun.com',
    role: 'admin',
    ossoCoins: 999999999,
    hasInfiniteCoins: true,
    skinEquipadaId: 'skin-tradicional',
    status: 'Ativo',
    criadoEm: '2026-10-01T00:00:00Z',
    ultimoAcesso: '2026-10-01T00:00:00Z',
    stats: BASE_STATS,
    inventarioSkinIds: ['skin-tradicional'],
  };

  const rootUser: User = {
    ...adminUser,
    id: 'usr-custom-root',
    role: 'root',
  };

  assert.equal(isAdmModeUser(adminUser), true);
  assert.equal(isInfiniteMoneyUser(adminUser), true);
  assert.equal(isAdmModeUser(rootUser), true);
  assert.equal(storage.getCurrentUser(), null);
});

test('OssoCoin currency rate is R$ 0.002 and INITIAL_SKINS match BRL pricing', () => {
  assert.equal(OSSO_COIN_BRL_VALUE, 0.002);
  assert.equal(ossoCoinsToBrl(1), 0);
  assert.equal(ossoCoinsToBrl(500), 1);
  assert.equal(ossoCoinsToBrl(1000), 2);
  assert.equal(ossoCoinsToBrl(5000), 10);
  assert.equal(ossoCoinsToBrl(15000), 30);
  assert.equal(ossoCoinsToBrl(50000), 100);
  assert.equal(brlToOssoCoins(1), 500);
  assert.equal(brlToOssoCoins(3.5), 1750);
  assert.equal(brlToOssoCoins(19.9), 9950);

  for (const skin of INITIAL_SKINS) {
    assert.equal(skin.precoMoedas, brlToOssoCoins(skin.precoReais));
  }

  const juliete = INITIAL_SKINS.find((s) => s.id === 'skin-juliete')!;
  const julieteCost = getSkinPurchaseCost(juliete);
  assert.equal(julieteCost.denom, 'ossoCoins');
  assert.equal(julieteCost.originalTotalOssoCoins, 1750);
  assert.equal(julieteCost.displayTotalOssoCoins, 1488);
});

test('novas contas registradas e guests sempre iniciam com 0 OssoCoins', () => {
  const uniqueSuffix = Date.now().toString();
  const regResult = storage.registerUser(`CarameloZero_${uniqueSuffix}`, `zero_${uniqueSuffix}@test.local`);
  assert.equal(regResult.success, true);
  assert.equal(regResult.user?.ossoCoins, 0);

  const guestUser = storage.loginAsGuest(`GuestZero_${uniqueSuffix}`);
  assert.equal(guestUser.ossoCoins, 0);
  storage.logout();
});

test('equipSkin nao reverte selecao quando servidor esta offline ou em cliques rapidos concorrentes', async () => {
  const uniqueSuffix = Date.now().toString();
  const reg = storage.registerUser(`GarageTester_${uniqueSuffix}`, `garage_${uniqueSuffix}@test.local`);
  assert.equal(reg.success, true);

  // Concede duas skins extras para testar troca na garagem
  const cur = storage.getCurrentUser()!;
  storage.setCurrentUser({
    ...cur,
    inventarioSkinIds: ['skin-tradicional', 'skin-juliete', 'skin-cria'],
  });

  const origEquipApi = apiService.equipSkin.bind(apiService);
  const origGetToken = apiService.getAuthToken.bind(apiService);

  try {
    (apiService as any).getAuthToken = () => 'fake-session-token';

    // Caso 1: backend offline / erro 500 de proxy não pode reverter a seleção do usuário
    (apiService as any).equipSkin = async () => ({
      success: false,
      offline: true,
      error: 'Servidor offline',
    });
    assert.equal(storage.equipSkin('skin-juliete'), true);
    await new Promise((r) => setTimeout(r, 15));
    assert.equal(storage.getCurrentUser()?.skinEquipadaId, 'skin-juliete');

    // Caso 2: cliques rápidos (skin-cria depois de skin-juliete) — resposta atrasada antiga não sobrescreve
    let resolveSlow!: (v: any) => void;
    let callIdx = 0;
    (apiService as any).equipSkin = (_uid: string, skinId: string) => {
      callIdx += 1;
      if (callIdx === 1) {
        return new Promise((resolve) => {
          resolveSlow = resolve;
        });
      }
      return Promise.resolve({
        success: true,
        user: { ...storage.getCurrentUser()!, skinEquipadaId: skinId },
      });
    };

    assert.equal(storage.equipSkin('skin-tradicional'), true);
    assert.equal(storage.equipSkin('skin-cria'), true);
    await new Promise((r) => setTimeout(r, 15));
    // Agora a resposta atrasada do primeiro clique chega por último:
    resolveSlow({
      success: true,
      user: { ...storage.getCurrentUser()!, skinEquipadaId: 'skin-tradicional' },
    });
    await new Promise((r) => setTimeout(r, 15));
    assert.equal(storage.getCurrentUser()?.skinEquipadaId, 'skin-cria');
  } finally {
    (apiService as any).equipSkin = origEquipApi;
    (apiService as any).getAuthToken = origGetToken;
    storage.logout();
  }
});
