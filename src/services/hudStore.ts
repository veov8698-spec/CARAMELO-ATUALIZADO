import { useRef, useSyncExternalStore } from 'react';
import type { HudSnapshot } from '../components/RunnerCanvas';

type Listener = () => void;

let currentHudSnapshot: HudSnapshot | null = null;
const listeners = new Set<Listener>();

export function getHudSnapshot(): HudSnapshot | null {
  return currentHudSnapshot;
}

export function setHudSnapshot(next: HudSnapshot | null): void {
  if (Object.is(currentHudSnapshot, next)) return;
  currentHudSnapshot = next;
  listeners.forEach((listener) => listener());
}

export function subscribeHudSnapshot(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function shallowEqualHudSlice<T extends Record<string, unknown>>(a: T, b: T): boolean {
  if (Object.is(a, b)) return true;
  const keysA = Object.keys(a);
  const keysB = Object.keys(b);
  if (keysA.length !== keysB.length) return false;
  for (let i = 0; i < keysA.length; i++) {
    const k = keysA[i];
    if (!Object.prototype.hasOwnProperty.call(b, k) || !Object.is(a[k], b[k])) {
      return false;
    }
  }
  return true;
}

export function useHudSelector<T>(
  selector: (hud: HudSnapshot | null) => T,
  equalityFn: (a: T, b: T) => boolean = Object.is,
): T {
  const cacheRef = useRef<{ initialized: boolean; value: T }>({
    initialized: false,
    value: undefined as T,
  });

  const getSelected = (): T => {
    const nextValue = selector(currentHudSnapshot);
    if (cacheRef.current.initialized && equalityFn(cacheRef.current.value, nextValue)) {
      return cacheRef.current.value;
    }
    cacheRef.current.initialized = true;
    cacheRef.current.value = nextValue;
    return nextValue;
  };

  return useSyncExternalStore(subscribeHudSnapshot, getSelected, getSelected);
}
