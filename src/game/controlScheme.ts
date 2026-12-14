export type GameplayControlScheme = 'drag' | 'buttons';

export const CONTROL_SCHEME_STORAGE_KEY = 'caramelo_control_scheme_v1';
export const DRAG_TUTORIAL_SEEN_KEY = 'caramelo_drag_tutorial_seen_v1';

/**
 * Checks whether the player has already chosen a gameplay control scheme.
 */
export function hasChosenControlScheme(): boolean {
  try {
    const saved = localStorage.getItem(CONTROL_SCHEME_STORAGE_KEY);
    return saved === 'drag' || saved === 'buttons';
  } catch {
    return false;
  }
}

/**
 * Loads the saved gameplay control scheme, defaulting to 'drag' before selection
 * or whenever localStorage is unavailable.
 */
export function loadControlScheme(): GameplayControlScheme {
  try {
    const saved = localStorage.getItem(CONTROL_SCHEME_STORAGE_KEY);
    if (saved === 'drag' || saved === 'buttons') {
      return saved;
    }
  } catch {
    // Ignore storage access failures in restricted environments
  }
  return 'drag';
}

/**
 * Persists the player's selected gameplay control scheme.
 */
export function saveControlScheme(scheme: GameplayControlScheme): void {
  try {
    localStorage.setItem(CONTROL_SCHEME_STORAGE_KEY, scheme);
  } catch {
    // Ignore storage quota or private mode failures
  }
}

/**
 * Checks whether the one-time visual drag tutorial has already been completed.
 */
export function hasSeenDragTutorial(): boolean {
  try {
    return localStorage.getItem(DRAG_TUTORIAL_SEEN_KEY) === '1';
  } catch {
    return false;
  }
}

/**
 * Marks the visual drag tutorial as seen so it does not repeat on every match.
 */
export function markDragTutorialSeen(): void {
  try {
    localStorage.setItem(DRAG_TUTORIAL_SEEN_KEY, '1');
  } catch {
    // Ignore storage quota or private mode failures
  }
}

/**
 * Computes the horizontal pixel distance that corresponds to crossing the entire playable road width.
 */
export function computeDragReferenceSpanPx(viewportWidth: number): number {
  const safeWidth = Number.isFinite(viewportWidth) && viewportWidth > 0 ? viewportWidth : 390;
  return Math.max(175, Math.min(440, safeWidth * 0.52));
}

/**
 * Advances the target lateral road position incrementally from a pointer movement step.
 * Clamps cleanly to [-roadHalfWidth, +roadHalfWidth] so reversing direction at an edge responds immediately.
 */
export function computeIncrementalDragTargetX(params: {
  currentTargetX: number;
  deltaClientX: number;
  viewportWidth: number;
  roadHalfWidth: number;
  invertTouch?: boolean;
  sensitivity?: number;
}): number {
  const {
    currentTargetX,
    deltaClientX,
    viewportWidth,
    roadHalfWidth,
    invertTouch = false,
    sensitivity = 1.0,
  } = params;

  const spanPx = computeDragReferenceSpanPx(viewportWidth);
  const fullRoadSpan = roadHalfWidth * 2;
  const dir = invertTouch ? -1 : 1;
  const deltaMeters = (deltaClientX / spanPx) * fullRoadSpan * dir * sensitivity;
  const nextX = currentTargetX + deltaMeters;
  return Math.max(-roadHalfWidth, Math.min(roadHalfWidth, nextX));
}

export interface ContinuousDragState {
  pointerId: number;
  anchorX: number;
  anchorY: number;
  lastClientX: number;
  lastClientY: number;
  steerEngaged: boolean;
  smoothedStepDx: number;
  lowestRecentY: number;
  highestRecentY: number;
  jumpRefX: number;
  rollRefX: number;
  verticalCooldownUntilMs: number;
  targetX: number;
  movedSinceDown: boolean;
}

export interface ContinuousDragStepResult {
  nextTargetX: number;
  didSteer: boolean;
  triggerJump: boolean;
  triggerRoll: boolean;
}

/**
 * Creates state for a continuous press-and-drag touch joystick session.
 */
export function createContinuousDragState(
  pointerId: number,
  clientX: number,
  clientY: number,
  initialTargetX: number
): ContinuousDragState {
  return {
    pointerId,
    anchorX: clientX,
    anchorY: clientY,
    lastClientX: clientX,
    lastClientY: clientY,
    steerEngaged: false,
    smoothedStepDx: 0,
    lowestRecentY: clientY,
    highestRecentY: clientY,
    jumpRefX: clientX,
    rollRefX: clientX,
    verticalCooldownUntilMs: 0,
    targetX: initialTargetX,
    movedSinceDown: false,
  };
}

/**
 * Advances continuous touch joystick steering + vertical jump/roll gestures while the finger stays pressed.
 * - Ignores initial tremor inside `deadzonePx` (~5px).
 * - Responds immediately in both directions once engaged without requiring release/re-press.
 * - Keeps `state.targetX` clamped to road width so reversing direction near edges responds on the first pixel.
 */
export function stepContinuousDragState(
  state: ContinuousDragState,
  params: {
    clientX: number;
    clientY: number;
    viewportWidth: number;
    roadHalfWidth: number;
    nowMs: number;
    invertTouch?: boolean;
    sensitivity?: number;
    deadzonePx?: number;
  }
): ContinuousDragStepResult {
  const {
    clientX,
    clientY,
    viewportWidth,
    roadHalfWidth,
    nowMs,
    invertTouch = false,
    sensitivity = 1.15,
    deadzonePx = 5,
  } = params;

  let didSteer = false;
  let triggerJump = false;
  let triggerRoll = false;

  const rawDx = clientX - state.lastClientX;
  const rawDy = clientY - state.lastClientY;
  state.lastClientX = clientX;
  state.lastClientY = clientY;

  // Pequena zona morta inicial contra toques involuntários no pouso do dedo
  if (!state.steerEngaged) {
    const distFromAnchorX = Math.abs(clientX - state.anchorX);
    if (distFromAnchorX >= deadzonePx) {
      state.steerEngaged = true;
      const sign = clientX >= state.anchorX ? 1 : -1;
      const effectiveFirstDx = (distFromAnchorX - deadzonePx * 0.5) * sign;
      state.smoothedStepDx = effectiveFirstDx;
      const nextTargetX = computeIncrementalDragTargetX({
        currentTargetX: state.targetX,
        deltaClientX: state.smoothedStepDx,
        viewportWidth,
        roadHalfWidth,
        invertTouch,
        sensitivity,
      });
      if (Math.abs(nextTargetX - state.targetX) > 0.002) {
        didSteer = true;
        state.movedSinceDown = true;
      }
      state.targetX = nextTargetX;
    }
  } else if (Math.abs(rawDx) > 0.15) {
    // Suavização leve de micro-ruído de hardware sem adicionar atraso perceptível
    state.smoothedStepDx = state.smoothedStepDx * 0.18 + rawDx * 0.82;
    const nextTargetX = computeIncrementalDragTargetX({
      currentTargetX: state.targetX,
      deltaClientX: state.smoothedStepDx,
      viewportWidth,
      roadHalfWidth,
      invertTouch,
      sensitivity,
    });
    if (Math.abs(nextTargetX - state.targetX) > 0.002) {
      didSteer = true;
      state.movedSinceDown = true;
    }
    state.targetX = nextTargetX;
  } else {
    state.smoothedStepDx *= 0.4;
  }

  // Referência vertical adaptativa para permitir pular (cima) ou abaixar (baixo) após deslizar pros lados,
  // acompanhando o movimento lateral para não travar nem disparar pulos acidentais em curvas suaves
  if (clientY > state.lowestRecentY) {
    state.lowestRecentY = clientY;
    state.jumpRefX = clientX;
  } else if (Math.abs(rawDx) > 2 && Math.abs(rawDy) < Math.abs(rawDx) * 0.52) {
    state.lowestRecentY += (clientY - state.lowestRecentY) * 0.42;
    state.jumpRefX += (clientX - state.jumpRefX) * 0.52;
  }

  if (clientY < state.highestRecentY) {
    state.highestRecentY = clientY;
    state.rollRefX = clientX;
  } else if (Math.abs(rawDx) > 2 && Math.abs(rawDy) < Math.abs(rawDx) * 0.52) {
    state.highestRecentY += (clientY - state.highestRecentY) * 0.42;
    state.rollRefX += (clientX - state.rollRefX) * 0.52;
  }

  if (nowMs >= state.verticalCooldownUntilMs) {
    const upDist = state.lowestRecentY - clientY;
    const upDx = Math.abs(clientX - state.jumpRefX);
    const downDist = clientY - state.highestRecentY;
    const downDx = Math.abs(clientX - state.rollRefX);

    if (upDist >= 28 && upDist > upDx * 0.9) {
      triggerJump = true;
      state.movedSinceDown = true;
      state.verticalCooldownUntilMs = nowMs + 260;
      state.lowestRecentY = clientY;
      state.highestRecentY = clientY;
      state.jumpRefX = clientX;
      state.rollRefX = clientX;
    } else if (downDist >= 34 && downDist > downDx * 0.9) {
      triggerRoll = true;
      state.movedSinceDown = true;
      state.verticalCooldownUntilMs = nowMs + 260;
      state.lowestRecentY = clientY;
      state.highestRecentY = clientY;
      state.jumpRefX = clientX;
      state.rollRefX = clientX;
    }
  }

  return {
    nextTargetX: state.targetX,
    didSteer,
    triggerJump,
    triggerRoll,
  };
}

/**
 * Computes a gentle residual settle target when lifting the finger so lateral motion
 * stops smoothly without snapping back or overshooting across lanes.
 */
export function computeGentleDragReleaseTargetX(
  currentX: number,
  currentVx: number,
  roadHalfWidth: number
): number {
  const coastOffset = Math.max(-0.18, Math.min(0.18, currentVx * 0.045));
  return Math.max(-roadHalfWidth, Math.min(roadHalfWidth, currentX + coastOffset));
}
