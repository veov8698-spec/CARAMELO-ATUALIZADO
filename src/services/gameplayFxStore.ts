import { useSyncExternalStore } from 'react';
import type { CashDenomination } from '../game/builders';
import type { HudSnapshot } from '../components/RunnerCanvas';
import type { PowerUpId } from '../game/powersCatalog';

export interface RunCashBills {
  n10: number;
  n50: number;
  n100: number;
  n200: number;
}

export interface RunCashState {
  amount: number;
  cashPopActive: boolean;
  lastCashDenom: CashDenomination;
  runBills: RunCashBills;
}

export interface VehiclePassBlurFx {
  id: number;
  side: 'left' | 'right';
  intensity: number;
}

export interface LensSplashFx {
  id: number;
  intensity: number;
}

export interface LeafSplashFx {
  id: number;
  intensity: number;
}

export interface BlueHitFlashFx {
  id: number;
  quality: 'weak' | 'good' | 'perfect';
}

export interface BiteFeedbackBadgeFx {
  id: number;
  text: string;
  tone: 'perfect' | 'good' | 'weak' | 'miss';
}

export interface PowerHudNoticeFx {
  id: number;
  text: string;
  tone: 'info' | 'warn';
  powerId: PowerUpId;
}

export interface TransientFxState {
  vehiclePassBlur: VehiclePassBlurFx | null;
  lensSplash: LensSplashFx | null;
  leafSplash: LeafSplashFx | null;
  blueHitFlash: BlueHitFlashFx | null;
  redDamageFlash: number | null;
  soulLiberatedBadge: number | null;
  biteFeedbackBadge: BiteFeedbackBadgeFx | null;
  dodgeFeedbackBadge: number | null;
  powerHudNotice: PowerHudNoticeFx | null;
}

const DEFAULT_RUN_BILLS: RunCashBills = { n10: 0, n50: 0, n100: 0, n200: 0 };

let runCashState: RunCashState = {
  amount: 0,
  cashPopActive: false,
  lastCashDenom: 10,
  runBills: { ...DEFAULT_RUN_BILLS },
};

let transientFxState: TransientFxState = {
  vehiclePassBlur: null,
  lensSplash: null,
  leafSplash: null,
  blueHitFlash: null,
  redDamageFlash: null,
  soulLiberatedBadge: null,
  biteFeedbackBadge: null,
  dodgeFeedbackBadge: null,
  powerHudNotice: null,
};

const runCashListeners = new Set<() => void>();
const transientFxListeners = new Set<() => void>();

function notifyListeners(listeners: Set<() => void>): void {
  listeners.forEach((listener) => listener());
}

export function getRunCashState(): RunCashState {
  return runCashState;
}

export function subscribeRunCashState(listener: () => void): () => void {
  runCashListeners.add(listener);
  return () => {
    runCashListeners.delete(listener);
  };
}

export function setRunCashState(
  updater: RunCashState | ((prev: RunCashState) => RunCashState)
): void {
  const next = typeof updater === 'function' ? updater(runCashState) : updater;
  if (Object.is(next, runCashState)) return;
  runCashState = next;
  notifyListeners(runCashListeners);
}

export function resetRunCashState(): void {
  setRunCashState({
    amount: 0,
    cashPopActive: false,
    lastCashDenom: 10,
    runBills: { ...DEFAULT_RUN_BILLS },
  });
}

export function useRunCashState(): RunCashState {
  return useSyncExternalStore(subscribeRunCashState, getRunCashState, getRunCashState);
}

export function getTransientFxState(): TransientFxState {
  return transientFxState;
}

export function subscribeTransientFxState(listener: () => void): () => void {
  transientFxListeners.add(listener);
  return () => {
    transientFxListeners.delete(listener);
  };
}

export function setTransientFxState(
  updater: TransientFxState | ((prev: TransientFxState) => TransientFxState)
): void {
  const next = typeof updater === 'function' ? updater(transientFxState) : updater;
  if (Object.is(next, transientFxState)) return;
  transientFxState = next;
  notifyListeners(transientFxListeners);
}

export function patchTransientFxState(patch: Partial<TransientFxState>): void {
  let changed = false;
  for (const key of Object.keys(patch) as Array<keyof TransientFxState>) {
    if (!Object.is(transientFxState[key], patch[key])) {
      changed = true;
      break;
    }
  }
  if (!changed) return;
  setTransientFxState({ ...transientFxState, ...patch });
}

export function resetTransientFxState(): void {
  if (
    transientFxState.vehiclePassBlur === null &&
    transientFxState.lensSplash === null &&
    transientFxState.leafSplash === null &&
    transientFxState.blueHitFlash === null &&
    transientFxState.redDamageFlash === null &&
    transientFxState.soulLiberatedBadge === null &&
    transientFxState.biteFeedbackBadge === null &&
    transientFxState.dodgeFeedbackBadge === null &&
    transientFxState.powerHudNotice === null
  ) {
    return;
  }
  setTransientFxState({
    vehiclePassBlur: null,
    lensSplash: null,
    leafSplash: null,
    blueHitFlash: null,
    redDamageFlash: null,
    soulLiberatedBadge: null,
    biteFeedbackBadge: null,
    dodgeFeedbackBadge: null,
    powerHudNotice: null,
  });
}

export function useTransientFxState(): TransientFxState {
  return useSyncExternalStore(
    subscribeTransientFxState,
    getTransientFxState,
    getTransientFxState
  );
}

/**
 * Checks only the coarse HUD flags read by TropicalVilaRunner itself so frequent
 * coin/bite/combo/speed/heart updates stay isolated inside leaf HUD widgets.
 */
export function hasRootHudStructureChanged(prev: HudSnapshot, next: HudSnapshot): boolean {
  return (
    prev.isIntroCutscene !== next.isIntroCutscene ||
    prev.tutorialPhase !== next.tutorialPhase ||
    prev.brawlFinaleActive !== next.brawlFinaleActive ||
    prev.missionVictorySequenceActive !== next.missionVictorySequenceActive ||
    prev.hardcoreFinaleAct !== next.hardcoreFinaleAct ||
    prev.hardcoreFinaleDialogueBeat !== next.hardcoreFinaleDialogueBeat ||
    Boolean(prev.hardcoreEvilSpeechVisible) !== Boolean(next.hardcoreEvilSpeechVisible)
  );
}
