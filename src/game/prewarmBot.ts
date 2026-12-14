export type PrewarmBotStage =
  | 'idle'
  | 'scanning_track'
  | 'compiling_shaders'
  | 'completed';

export interface PrewarmBotState {
  active: boolean;
  done: boolean;
  stage: PrewarmBotStage;
  elapsedSec: number;
  durationSec: number;
  progress: number;
  botX: number;
  botY: number;
  botZ: number;
  botYaw: number;
  camX: number;
  camY: number;
  camZ: number;
  lookX: number;
  lookY: number;
  lookZ: number;
  scanMeters: number;
}

export const DEFAULT_PREWARM_DURATION_SEC = 1.35;
export const PREWARM_MAX_DURATION_SEC = 2.6;

/**
 * Creates initial state for the automated 3D track Pre-Warm Bot ("Bot Renderizador").
 */
export function createPrewarmBotState(
  active = false,
  durationSec = DEFAULT_PREWARM_DURATION_SEC
): PrewarmBotState {
  return {
    active,
    done: !active,
    stage: active ? 'scanning_track' : 'idle',
    elapsedSec: 0,
    durationSec: Math.max(0.45, Math.min(PREWARM_MAX_DURATION_SEC, durationSec)),
    progress: active ? 12 : 0,
    botX: 0,
    botY: 1.35,
    botZ: 8.5,
    botYaw: 0,
    camX: 0,
    camY: 2.55,
    camZ: 12.2,
    lookX: 0,
    lookY: 1.35,
    lookZ: -18,
    scanMeters: 0,
  };
}

/**
 * Advances the automated 3D scout bot along the road ahead (`z = +8.5 -> -142`)
 * while gently panning yaw/lateral position so buildings, street furniture, traffic pool,
 * manholes/water jets, particles, pickups, and sky/ocean/inferno horizon shaders are visited
 * inside the camera frustum and compiled before gameplay begins.
 *
 * Once completed, callers hide and reset the bot cleanly so zero bot artifacts remain in gameplay.
 */
export function stepPrewarmBot(
  state: PrewarmBotState,
  dt: number,
  shadersReady: boolean,
  isSoftwareGl: boolean
): PrewarmBotState {
  if (!state.active || state.done) {
    return state;
  }

  const safeDt = Math.max(0.008, Math.min(0.12, dt));
  const nextElapsed = state.elapsedSec + safeDt;
  const effectiveDuration = isSoftwareGl ? Math.min(0.65, state.durationSec) : state.durationSec;
  const u = Math.max(0, Math.min(1, nextElapsed / Math.max(0.1, effectiveDuration)));
  // Smooth ease-in-out curve along the route
  const eased = u * u * (3 - 2 * u);

  // Travels from +8.5m to -142m covering the entire visible road segment (~150m)
  const botZ = 8.5 - eased * 150.5;
  const sweepOsc = Math.sin(eased * Math.PI * 2.5);
  const botX = sweepOsc * 3.1;
  const botY = 1.25 + Math.abs(Math.sin(eased * Math.PI * 3.0)) * 0.45;
  const botYaw = -sweepOsc * 0.34;

  // Camera glides smoothly right behind and slightly above the bot, panning left/right to sweep side facades & horizon
  const camX = botX * 0.65;
  const camY = 2.65 + (1 - eased) * 0.35;
  const camZ = botZ + 4.4;
  const lookX = botX * 1.15 + sweepOsc * 2.4;
  const lookY = 1.4 + Math.sin(eased * Math.PI) * 0.45;
  const lookZ = botZ - 32.0;

  const canFinish =
    (u >= 1.0 && (shadersReady || isSoftwareGl)) || nextElapsed >= PREWARM_MAX_DURATION_SEC;

  if (canFinish) {
    return {
      ...state,
      active: false,
      done: true,
      stage: 'completed',
      elapsedSec: nextElapsed,
      progress: 100,
      botX,
      botY,
      botZ,
      botYaw,
      camX,
      camY,
      camZ,
      lookX,
      lookY,
      lookZ,
      scanMeters: 150,
    };
  }

  const stage: PrewarmBotStage = u >= 0.72 && !shadersReady ? 'compiling_shaders' : 'scanning_track';
  const rawProgress = 12 + eased * 84;
  const progress = Math.min(shadersReady ? 98 : 94, Math.max(12, Math.round(rawProgress)));

  return {
    ...state,
    active: true,
    done: false,
    stage,
    elapsedSec: nextElapsed,
    progress,
    botX,
    botY,
    botZ,
    botYaw,
    camX,
    camY,
    camZ,
    lookX,
    lookY,
    lookZ,
    scanMeters: Math.round(eased * 150),
  };
}
