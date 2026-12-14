export const HUD_CONTROL_SCALE_STORAGE_KEY = 'caramelo_hud_control_scale_v1';
export const MIN_HUD_CONTROL_SCALE = 0.8;
export const MAX_HUD_CONTROL_SCALE = 1.32;
export const DEFAULT_HUD_CONTROL_SCALE = 1.0;

export type HudScalePresetId = 'compact' | 'normal' | 'large' | 'xlarge';

export interface HudScalePreset {
  id: HudScalePresetId;
  scale: number;
}

export const HUD_SCALE_PRESETS: readonly HudScalePreset[] = [
  { id: 'compact', scale: 0.85 },
  { id: 'normal', scale: 1.0 },
  { id: 'large', scale: 1.15 },
  { id: 'xlarge', scale: 1.3 },
];

/**
 * Clamps the HUD control scale into the safe organized range [0.80, 1.32].
 */
export function clampHudControlScale(raw: number): number {
  if (!Number.isFinite(raw)) return DEFAULT_HUD_CONTROL_SCALE;
  return Math.round(Math.min(MAX_HUD_CONTROL_SCALE, Math.max(MIN_HUD_CONTROL_SCALE, raw)) * 100) / 100;
}

/**
 * Loads the persisted on-screen control button scale from localStorage.
 */
export function loadHudControlScale(): number {
  try {
    if (typeof localStorage === 'undefined') return DEFAULT_HUD_CONTROL_SCALE;
    const saved = localStorage.getItem(HUD_CONTROL_SCALE_STORAGE_KEY);
    if (!saved) return DEFAULT_HUD_CONTROL_SCALE;
    return clampHudControlScale(Number(saved));
  } catch {
    return DEFAULT_HUD_CONTROL_SCALE;
  }
}

/**
 * Persists the player's chosen HUD button scale preference.
 */
export function saveHudControlScale(scale: number): number {
  const clamped = clampHudControlScale(scale);
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(HUD_CONTROL_SCALE_STORAGE_KEY, String(clamped));
    }
  } catch {
    // Ignore storage quota or private mode failures
  }
  return clamped;
}

export interface ResponsiveHudMetrics {
  effectiveScale: number;
  leftOrigin: 'bottom left';
  rightOrigin: 'bottom right';
  /** Extra horizontal gap (px) so enlarged buttons never crowd or collide. */
  buttonGapPx: number;
}

/**
 * Computes responsive scale and spacing metrics for bottom HUD button groups
 * so increasing button size stays cleanly anchored in the lower corners and
 * never causes left/right clusters to collide on narrow mobile screens.
 */
export function computeResponsiveControlMetrics(
  requestedScale: number,
  viewportWidth: number
): ResponsiveHudMetrics {
  const safeReq = clampHudControlScale(requestedScale);
  const safeW = Number.isFinite(viewportWidth) && viewportWidth > 0 ? viewportWidth : 390;

  // On ultra-narrow viewports (e.g. 320-380px), cap effective growth smoothly so
  // left steering buttons + right action cluster keep at least ~36px breathing room.
  const maxSafeForWidth =
    safeW < 345
      ? 0.98
      : safeW < 375
      ? 1.08
      : safeW < 410
      ? 1.16
      : MAX_HUD_CONTROL_SCALE;

  const effectiveScale = Math.min(safeReq, maxSafeForWidth);
  const buttonGapPx = effectiveScale >= 1.14 ? 14 : effectiveScale >= 1.0 ? 12 : 10;

  return {
    effectiveScale: Math.round(effectiveScale * 1000) / 1000,
    leftOrigin: 'bottom left',
    rightOrigin: 'bottom right',
    buttonGapPx,
  };
}
