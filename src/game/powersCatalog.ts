/**
 * Catálogo, persistência e regras de ativação dos Poderes Especiais consumíveis.
 * Inclui poderes ativos (limite de 5 usos por gameplay) e o poder automático Segunda Chance / Reviver (até 5 no estoque).
 */

export type PowerUpId = 'immunity' | 'magnet' | 'helicopter' | 'revive';

export interface PowerUpSpec {
  id: PowerUpId;
  name: string;
  shortLabel: string;
  badgeText: string;
  durationSec: number;
  price: number;
  hotkey: '1' | '2' | '3' | 'R';
  maxStock: number;
  triggerMode: 'active' | 'passive_death';
  description: string;
  accentGradient: string;
  borderColor: string;
  glowColor: string;
}

export type PowerInventoryMap = Record<PowerUpId, number>;
export type UsedPowersInRunMap = Record<PowerUpId, boolean>;

export const MAX_POWERS_PER_GAMEPLAY = 5;
export const MAX_REVIVE_STOCK = 5;

export type PowerPlayMode = 'moto' | 'caramelo';

export type PowerActivationStatus =
  | 'available'
  | 'active'
  | 'used_in_run'
  | 'gameplay_limit_reached'
  | 'inferno_blocked'
  | 'moto_only_blocked'
  | 'out_of_stock'
  | 'incompatible_active'
  | 'passive_auto'
  | 'cutscene_locked';

export function isPowerAllowedForPlayMode(
  powerId: PowerUpId,
  playMode?: PowerPlayMode,
): boolean {
  if (playMode === 'caramelo') {
    return powerId === 'immunity' || powerId === 'revive';
  }
  return true;
}

export function getAllowedPowersForPlayMode(playMode?: PowerPlayMode): PowerUpSpec[] {
  return POWER_UPS_CATALOG.filter((spec) => isPowerAllowedForPlayMode(spec.id, playMode));
}

export const POWER_UPS_CATALOG: readonly PowerUpSpec[] = [
  {
    id: 'immunity',
    name: 'Imunidade Espectral',
    shortLabel: 'Imune',
    badgeText: '10s • Espectro',
    durationSec: 10,
    price: 4000,
    hotkey: '1',
    maxStock: 99,
    triggerMode: 'active',
    description:
      'Forma espectral azulada e translúcida por 10s: atravessa trânsito, bueiros e ataques sem sofrer dano.',
    accentGradient: 'from-[#38bdf8] via-[#0284c7] to-[#1e3a8a]',
    borderColor: '#7dd3fc',
    glowColor: 'rgba(56, 189, 248, 0.78)',
  },
  {
    id: 'magnet',
    name: 'Ímã de Moedas',
    shortLabel: 'Ímã 10s',
    badgeText: '10s • Puxão',
    durationSec: 10,
    price: 3500,
    hotkey: '2',
    maxStock: 99,
    triggerMode: 'active',
    description:
      'Atrai automaticamente moedas e ossos da pista voando direto para você durante 10 segundos.',
    accentGradient: 'from-[#fb7185] via-[#dc2626] to-[#7f1d1d]',
    borderColor: '#7dd3fc',
    glowColor: 'rgba(239, 68, 68, 0.7)',
  },
  {
    id: 'helicopter',
    name: 'Resgate Helicóptero',
    shortLabel: 'Resgate BR',
    badgeText: '8s • Turbo BR',
    durationSec: 8,
    price: 12000,
    hotkey: '3',
    maxStock: 99,
    triggerMode: 'active',
    description:
      'Helicóptero brasileiro desce do Cristo Redentor, turbo e entrega automática de pizzas por 8s (fora do Inferno).',
    accentGradient: 'from-[#4ade80] via-[#16a34a] to-[#1d4ed8]',
    borderColor: '#facc15',
    glowColor: 'rgba(250, 204, 21, 0.78)',
  },
  {
    id: 'revive',
    name: 'Segunda Chance',
    shortLabel: 'Reviver',
    badgeText: 'Auto • Até 5',
    durationSec: 0,
    price: 8500,
    hotkey: 'R',
    maxStock: MAX_REVIVE_STOCK,
    triggerMode: 'passive_death',
    description:
      'Renasce automaticamente ao morrer batendo em carros, bueiros ou pelo Caramelo! Estoque máximo de até 5.',
    accentGradient: 'from-[#fde047] via-[#f97316] to-[#be123c]',
    borderColor: '#fef08a',
    glowColor: 'rgba(250, 204, 21, 0.85)',
  },
];

export const POWER_INVENTORY_MAX_PER_SLOT = 99;

export function getPowerMaxStock(powerId: PowerUpId): number {
  return powerId === 'revive' ? MAX_REVIVE_STOCK : POWER_INVENTORY_MAX_PER_SLOT;
}

export function createEmptyPowerInventory(): PowerInventoryMap {
  return {
    immunity: 0,
    magnet: 0,
    helicopter: 0,
    revive: 0,
  };
}

export function createFreshUsedPowersInRun(): UsedPowersInRunMap {
  return {
    immunity: false,
    magnet: false,
    helicopter: false,
    revive: false,
  };
}

export function getPowerSpecById(id: PowerUpId): PowerUpSpec {
  return POWER_UPS_CATALOG.find((p) => p.id === id) ?? POWER_UPS_CATALOG[0];
}

function getStorageKeyForUser(userId?: string | null): string {
  const safeId = (userId || 'guest').trim() || 'guest';
  return `caramelo_powers_inventory_v1_${safeId}`;
}

export function loadPowerInventory(userId?: string | null): PowerInventoryMap {
  const base = createEmptyPowerInventory();
  if (typeof window === 'undefined') return base;
  try {
    const raw = window.localStorage.getItem(getStorageKeyForUser(userId));
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<PowerInventoryMap>;
    return {
      immunity: clampStock(parsed.immunity, getPowerMaxStock('immunity')),
      magnet: clampStock(parsed.magnet, getPowerMaxStock('magnet')),
      helicopter: clampStock(parsed.helicopter, getPowerMaxStock('helicopter')),
      revive: clampStock(parsed.revive, getPowerMaxStock('revive')),
    };
  } catch {
    return base;
  }
}

export function savePowerInventory(inv: PowerInventoryMap, userId?: string | null): PowerInventoryMap {
  const sanitized: PowerInventoryMap = {
    immunity: clampStock(inv.immunity, getPowerMaxStock('immunity')),
    magnet: clampStock(inv.magnet, getPowerMaxStock('magnet')),
    helicopter: clampStock(inv.helicopter, getPowerMaxStock('helicopter')),
    revive: clampStock(inv.revive, getPowerMaxStock('revive')),
  };
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(getStorageKeyForUser(userId), JSON.stringify(sanitized));
    } catch {
      // Ignore storage quota issues cleanly
    }
  }
  return sanitized;
}

export function clampStock(val: unknown, maxLimit = POWER_INVENTORY_MAX_PER_SLOT): number {
  if (typeof val !== 'number' || !Number.isFinite(val)) return 0;
  return Math.max(0, Math.min(maxLimit, Math.floor(val)));
}

export interface PowerEligibilityContext {
  powerId: PowerUpId;
  stock: PowerInventoryMap;
  usedInRun?: UsedPowersInRunMap;
  powersUsedCount?: number;
  playMode?: PowerPlayMode;
  isInfernoMap?: boolean;
  immunityActive: boolean;
  magnetActive: boolean;
  helicopterActive: boolean;
  isGameplayReady: boolean;
}

export function getRemainingGameplayPowerUses(powersUsedCount = 0): number {
  const used = Math.max(0, Math.floor(Number.isFinite(powersUsedCount) ? powersUsedCount : 0));
  return Math.max(0, MAX_POWERS_PER_GAMEPLAY - used);
}

/**
 * Avalia de forma determinística se um poder pode ser ativado agora na partida,
 * aplicando limite máximo de 5 poderes ativos por gameplay, bloqueio do Helicóptero no Inferno,
 * ativação automática ao morrer no caso do Reviver (até 5 no estoque) e proteção contra incompatibilidades.
 */
export function getPowerActivationEligibility(ctx: PowerEligibilityContext): {
  canActivate: boolean;
  status: PowerActivationStatus;
  reason: string;
} {
  if (ctx.powerId === 'revive') {
    const reviveStock = ctx.stock.revive ?? 0;
    if (reviveStock <= 0) {
      return {
        canActivate: false,
        status: 'out_of_stock',
        reason: 'Sem cargas — compre na Loja de Poderes',
      };
    }
    return {
      canActivate: false,
      status: 'passive_auto',
      reason: `Ativação automática ao sofrer dano fatal (${reviveStock}/${MAX_REVIVE_STOCK})`,
    };
  }

  if (!isPowerAllowedForPlayMode(ctx.powerId, ctx.playMode)) {
    return {
      canActivate: false,
      status: 'moto_only_blocked',
      reason: 'Disponível apenas no Modo Motoboy',
    };
  }

  if (!ctx.isGameplayReady) {
    return {
      canActivate: false,
      status: 'cutscene_locked',
      reason: 'Aguarde a corrida iniciar',
    };
  }

  if (ctx.powerId === 'helicopter' && ctx.isInfernoMap) {
    return {
      canActivate: false,
      status: 'inferno_blocked',
      reason: 'Helicóptero removido no Inferno',
    };
  }

  const activeNow =
    (ctx.powerId === 'immunity' && ctx.immunityActive) ||
    (ctx.powerId === 'magnet' && ctx.magnetActive) ||
    (ctx.powerId === 'helicopter' && ctx.helicopterActive);

  if (activeNow) {
    return {
      canActivate: false,
      status: 'active',
      reason: 'Poder em ação agora',
    };
  }

  if (getRemainingGameplayPowerUses(ctx.powersUsedCount ?? 0) <= 0) {
    return {
      canActivate: false,
      status: 'gameplay_limit_reached',
      reason: `Limite de ${MAX_POWERS_PER_GAMEPLAY} poderes na gameplay atingido`,
    };
  }

  if ((ctx.stock[ctx.powerId] ?? 0) <= 0) {
    return {
      canActivate: false,
      status: 'out_of_stock',
      reason: 'Sem cargas — compre na Loja de Poderes',
    };
  }

  if (ctx.powerId === 'immunity' && ctx.helicopterActive) {
    return {
      canActivate: false,
      status: 'incompatible_active',
      reason: 'Incompatível enquanto o Resgate Aéreo estiver ativo',
    };
  }

  if (ctx.powerId === 'helicopter' && ctx.immunityActive) {
    return {
      canActivate: false,
      status: 'incompatible_active',
      reason: 'Incompatível enquanto a Imunidade estiver ativa',
    };
  }

  return {
    canActivate: true,
    status: 'available',
    reason: 'Pronto para ativar',
  };
}
