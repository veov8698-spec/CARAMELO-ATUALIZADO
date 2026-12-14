import React, { useEffect, useRef, useState } from 'react';
import { Lock, ShieldCheck, Trophy } from 'lucide-react';
import type { GameDifficulty, HudSnapshot, MapId } from '../RunnerCanvas';
import type { PlayMode } from '../../services/carameloModelLoader';
import { isDiaboCarameloId } from '../../services/carameloModelLoader';
import type { MotoboyCharacterId } from '../../services/motoboyModelLoader';
import { CartoonHeartIcon } from '../common/CartoonHeartHUD';
import { MagnetBuffHudOverlay } from './MagnetBuffHudOverlay';
import { PowerUpArtwork } from './PowerUpArtwork';
import { getInitialLivesForDifficulty } from '../../game/rules';
import {
  MAX_POWERS_PER_GAMEPLAY,
  MAX_REVIVE_STOCK,
  createFreshUsedPowersInRun,
  getAllowedPowersForPlayMode,
  getPowerActivationEligibility,
  getRemainingGameplayPowerUses,
  type PowerInventoryMap,
  type PowerUpId,
} from '../../game/powersCatalog';
import { shallowEqualHudSlice, useHudSelector } from '../../services/hudStore';
import { useI18n, getLocalizedPower, getLocalizedPowerEligibilityReason } from '../../i18n';

export type ControlTriggerHandle = React.RefObject<{
  left: () => void;
  right: () => void;
  jump: () => void;
  roll: () => void;
  wheelie?: () => void;
  bite?: () => void;
  throwPizza?: () => void;
  activatePower?: (powerId: PowerUpId) => boolean;
} | null>;

/**
 * Compara apenas flags discretas de fase/cutscene para evitar re-renderizar todo o TropicalVilaRunner a 12Hz.
 */
export function hasDiscreteHudStructureChanged(prev: HudSnapshot, next: HudSnapshot): boolean {
  return (
    Boolean(prev.isIntroCutscene) !== Boolean(next.isIntroCutscene) ||
    Boolean(prev.brawlFinaleActive) !== Boolean(next.brawlFinaleActive) ||
    Boolean(prev.missionVictorySequenceActive) !== Boolean(next.missionVictorySequenceActive) ||
    (prev.hardcoreFinaleAct ?? '') !== (next.hardcoreFinaleAct ?? '') ||
    (prev.hardcoreFinaleDialogueBeat ?? 0) !== (next.hardcoreFinaleDialogueBeat ?? 0) ||
    Boolean(prev.hardcoreEvilSpeechVisible) !== Boolean(next.hardcoreEvilSpeechVisible) ||
    (prev.tutorialPhase ?? '') !== (next.tutorialPhase ?? '')
  );
}

const HELI_WARP_STREAKS = [2, 5, 9, 13, 87, 91, 95, 98];

export const HeliTurboOverlay = React.memo(function HeliTurboOverlay() {
  const { helicopterActive, helicopterStage } = useHudSelector(
    (h) => ({
      helicopterActive: Boolean(h?.helicopterActive),
      helicopterStage: h?.helicopterStage ?? null,
    }),
    shallowEqualHudSlice
  );

  if (
    !helicopterActive ||
    (helicopterStage !== 'lifting' &&
      helicopterStage !== 'flying' &&
      helicopterStage !== 'descending')
  ) {
    return null;
  }

  return (
    <div
      className="fixed inset-0 pointer-events-none z-[17] overflow-hidden"
      aria-hidden="true"
      style={{ animation: 'heliSpeedPulse 0.9s ease-in-out infinite' }}
    >
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse at 50% 48%, transparent 56%, rgba(56, 189, 248, 0.14) 84%, rgba(250, 204, 21, 0.22) 100%)',
        }}
      />
      <div
        className="absolute inset-y-0 left-0 w-[18%] sm:w-[14%]"
        style={{
          background:
            'linear-gradient(to right, rgba(56, 189, 248, 0.18), rgba(14, 165, 233, 0.05) 60%, transparent)',
        }}
      />
      <div
        className="absolute inset-y-0 right-0 w-[18%] sm:w-[14%]"
        style={{
          background:
            'linear-gradient(to left, rgba(56, 189, 248, 0.18), rgba(14, 165, 233, 0.05) 60%, transparent)',
        }}
      />
      {HELI_WARP_STREAKS.map((xPct, idx) => (
        <div
          key={xPct}
          className="absolute top-0 h-[42%] w-[2px] sm:w-[3px] rounded-full"
          style={{
            left: `${xPct}%`,
            background:
              idx % 2 === 0
                ? 'linear-gradient(to bottom, transparent, rgba(254, 240, 138, 0.85), rgba(56, 189, 248, 0.72), transparent)'
                : 'linear-gradient(to bottom, transparent, rgba(255, 255, 255, 0.85), rgba(74, 222, 128, 0.65), transparent)',
            animation: `heliSpeedWarpStreak ${340 + (idx % 4) * 55}ms linear ${idx * 45}ms infinite`,
          }}
        />
      ))}
    </div>
  );
});

export const DaylightAndGlareOverlays = React.memo(function DaylightAndGlareOverlays({
  active3DMapId,
}: {
  active3DMapId: MapId;
}) {
  const { daylightFactor, headlightGlareIntensity, reviveRebirthActive, reviveRebirthNonce } =
    useHudSelector(
      (h) => ({
        daylightFactor: h?.daylightFactor ?? 1,
        headlightGlareIntensity: h?.headlightGlareIntensity ?? 0,
        reviveRebirthActive: Boolean(h?.reviveRebirthActive),
        reviveRebirthNonce: h?.reviveRebirthNonce ?? 0,
      }),
      shallowEqualHudSlice
    );

  return (
    <>
      {active3DMapId !== 'inferno' && daylightFactor > 0.25 && (
        <div
          className="fixed inset-0 pointer-events-none z-[14] overflow-hidden"
          aria-hidden="true"
          style={{
            opacity: Math.min(1, daylightFactor * 0.85),
            background:
              'radial-gradient(circle at 92% 6%, rgba(254,240,138,0.34) 0%, rgba(251,191,36,0.14) 22%, rgba(251,191,36,0) 52%)',
          }}
        />
      )}

      {headlightGlareIntensity > 0.02 && (
        <div
          className="fixed inset-0 pointer-events-none z-[24] overflow-hidden transition-opacity duration-75"
          aria-hidden="true"
          style={{
            opacity: Math.min(0.92, headlightGlareIntensity * 0.95),
            background:
              'radial-gradient(circle at 50% 48%, rgba(255,255,255,0.92) 0%, rgba(254,240,138,0.68) 24%, rgba(251,191,36,0.22) 55%, rgba(0,0,0,0) 82%)',
          }}
        />
      )}

      {reviveRebirthActive && (
        <div
          key={`rebirth-aura-${reviveRebirthNonce}`}
          className="fixed inset-0 pointer-events-none z-[29] overflow-hidden flex items-start justify-center pt-24 sm:pt-28"
          aria-hidden="true"
          style={{
            background:
              'radial-gradient(circle at 50% 62%, rgba(254,240,138,0.46) 0%, rgba(251,191,36,0.22) 34%, rgba(251,146,60,0) 68%)',
          }}
        >
          <div className="px-5 py-2 rounded-full bg-gradient-to-r from-[#fef08a] via-[#f59e0b] to-[#fb7185] border-[3px] border-[#1f0901] shadow-[0_4px_0_#1f0901] flex items-center gap-2">
            <span className="text-lg sm:text-xl leading-none">🔥💖</span>
            <span
              className="font-fun font-black text-sm sm:text-lg text-white uppercase tracking-wider leading-none"
              style={{ paintOrder: 'stroke fill', WebkitTextStroke: '3px #1f0901' }}
            >
              SEGUNDA CHANCE! RENASCENDO!
            </span>
          </div>
        </div>
      )}
    </>
  );
});

export const GroundComboOverlay = React.memo(function GroundComboOverlay({
  playMode,
}: {
  playMode: PlayMode;
}) {
  const {
    count,
    nonce,
    timeLeftRatio,
    playerNormX,
    playerNormY,
    comboBreakNonce,
    comboBreakBroken,
    comboBreakMode,
  } = useHudSelector(
    (h) => {
      const c = h?.pickupComboCount ?? 0;
      const activeCombo = c >= 5;
      return {
        count: c,
        nonce: h?.pickupComboNonce ?? 0,
        timeLeftRatio: activeCombo ? Math.round((h?.pickupComboTimeRatio ?? 1) * 50) / 50 : 1,
        playerNormX: activeCombo ? h?.playerScreenPos?.x ?? 0.5 : 0.5,
        playerNormY: activeCombo ? h?.playerScreenPos?.y ?? 0.58 : 0.58,
        comboBreakNonce: h?.comboBreakEvent?.nonce ?? 0,
        comboBreakBroken: h?.comboBreakEvent?.brokenCombo ?? 0,
        comboBreakMode: h?.comboBreakEvent?.mode ?? ('moto' as const),
      };
    },
    shallowEqualHudSlice
  );

  const [comboPopActive, setComboPopActive] = useState(false);
  const [activeComboBreak, setActiveComboBreak] = useState<{
    brokenCombo: number;
    nonce: number;
    mode: 'moto' | 'caramelo';
  } | null>(null);
  const lastPickupComboNonceRef = useRef(0);
  const lastComboBreakNonceRef = useRef(0);

  useEffect(() => {
    if (nonce <= 0 || nonce === lastPickupComboNonceRef.current) return;
    lastPickupComboNonceRef.current = nonce;
    if (count < 5) return;
    setComboPopActive(true);
    const t = window.setTimeout(() => setComboPopActive(false), 320);
    return () => window.clearTimeout(t);
  }, [nonce, count]);

  useEffect(() => {
    if (comboBreakNonce <= 0 || comboBreakNonce === lastComboBreakNonceRef.current) {
      return;
    }
    lastComboBreakNonceRef.current = comboBreakNonce;
    const ev = { brokenCombo: comboBreakBroken, nonce: comboBreakNonce, mode: comboBreakMode };
    setActiveComboBreak(ev);
    const targetNonce = comboBreakNonce;
    const t = window.setTimeout(() => {
      setActiveComboBreak((cur) => (cur?.nonce === targetNonce ? null : cur));
    }, 880);
    return () => window.clearTimeout(t);
  }, [comboBreakNonce, comboBreakBroken, comboBreakMode]);

  if (count < 5 && (activeComboBreak === null || activeComboBreak.brokenCombo < 5)) {
    return null;
  }

  const playerX = playerNormX * 100;
  const playerY = playerNormY * 100;
  const isRightSide = (Math.abs(nonce) % 2) === 0;
  const posX = isRightSide
    ? Math.min(88, Math.max(60, playerX + 18))
    : Math.max(12, Math.min(40, playerX - 18));
  const groundY = Math.min(72, Math.max(54, playerY + 2 + ((Math.abs(nonce) % 3) - 1) * 1.5));
  const scaleBoost = Math.min(1.15, 1 + Math.max(0, count - 1) * 0.03);
  const isBoneMode = playMode === 'caramelo';
  const isUrgent = timeLeftRatio < 0.35;
  const slideAnimation = isRightSide
    ? 'groundSmoothSlideRight 1.55s cubic-bezier(0.18, 1, 0.32, 1) forwards'
    : 'groundSmoothSlideLeft 1.55s cubic-bezier(0.18, 1, 0.32, 1) forwards';

  return (
    <div
      className="fixed inset-0 pointer-events-none z-20 overflow-hidden"
      aria-hidden="true"
      style={{ contain: 'layout style paint' }}
    >

      {activeComboBreak && activeComboBreak.brokenCombo >= 5 ? (() => {
        const breakBoneMode = activeComboBreak.mode === 'caramelo';
        return (
          <div
            key={`break-${activeComboBreak.nonce}`}
            style={{ left: `${posX}%`, top: `${groundY}%` }}
            className="absolute -translate-x-1/2 -translate-y-1/2 select-none pointer-events-none"
          >
            <div className="relative flex flex-col items-center justify-center">
              <div
                style={{
                  clipPath: 'polygon(0 0, 100% 0, 100% 48%, 0 56%)',
                  animation: 'cinematicHalfTop 0.78s cubic-bezier(0.22, 1, 0.36, 1) forwards',
                }}
                className="flex flex-col items-center"
              >
                <span
                  className={`font-fun font-black text-2xl sm:text-3xl tracking-tight leading-none ${
                    breakBoneMode ? 'text-[#fef3c7]' : 'text-[#fde047]'
                  }`}
                  style={{
                    paintOrder: 'stroke fill',
                    WebkitTextStroke: '4px #180c05',
                    textShadow: '0 3px 0 #7f1d1d',
                  }}
                >
                  {activeComboBreak.brokenCombo}x
                </span>
              </div>

              <div
                style={{
                  clipPath: 'polygon(0 54%, 100% 46%, 100% 100%, 0 100%)',
                  animation: 'cinematicHalfBottom 0.78s cubic-bezier(0.22, 1, 0.36, 1) forwards',
                }}
                className="absolute inset-0 flex flex-col items-center"
              >
                <span
                  className={`font-fun font-black text-2xl sm:text-3xl tracking-tight leading-none ${
                    breakBoneMode ? 'text-[#fca5a5]' : 'text-[#fb7185]'
                  }`}
                  style={{
                    paintOrder: 'stroke fill',
                    WebkitTextStroke: '4px #180c05',
                    textShadow: '0 3px 0 #450a0a',
                  }}
                >
                  {activeComboBreak.brokenCombo}x
                </span>
              </div>

              <div
                style={{ animation: 'cinematicSlashBlade 0.55s ease-out forwards' }}
                className="absolute top-1/2 left-1/2 w-20 sm:w-28 h-1.5 rounded-full bg-gradient-to-r from-transparent via-white to-transparent shadow-[0_0_14px_#ef4444,0_0_6px_#ffffff]"
              />

              <span
                className="mt-0.5 font-fun font-black text-[10px] text-[#fca5a5] uppercase tracking-wider"
                style={{
                  paintOrder: 'stroke fill',
                  WebkitTextStroke: '2.5px #180c05',
                  textShadow: '0 1.5px 0 #450a0a',
                }}
              >
                ✂️ QUEBROU!
              </span>
            </div>
          </div>
        );
      })() : count >= 5 ? (
        <div
          key={`ground-combo-${nonce}`}
          style={{
            left: `${posX}%`,
            top: `${groundY}%`,
            animation: slideAnimation,
            opacity: Math.max(0.3, Math.min(1, timeLeftRatio * 1.5)),
          }}
          className="absolute -translate-x-1/2 -translate-y-1/2 select-none pointer-events-none transition-opacity duration-150"
        >
          <div
            style={{
              transform: `scale(${comboPopActive ? scaleBoost * 1.12 : scaleBoost})`,
            }}
            className="relative flex flex-col items-center transition-transform duration-150"
          >
            <div className="relative flex items-center justify-center">
              <svg viewBox="0 0 180 156" className="w-16 h-14 sm:w-18 sm:h-16 overflow-visible">
                <defs>
                  <radialGradient id={`comicBurstRed-${nonce}`} cx="50%" cy="46%" r="56%">
                    <stop offset="0%" stopColor="#ff4530" />
                    <stop offset="60%" stopColor="#e11d23" />
                    <stop offset="100%" stopColor="#991b1b" />
                  </radialGradient>
                  <radialGradient id={`comicBurstYellow-${nonce}`} cx="50%" cy="44%" r="52%">
                    <stop offset="0%" stopColor="#fff875" />
                    <stop offset="42%" stopColor="#fbb024" />
                    <stop offset="82%" stopColor="#f97316" />
                    <stop offset="100%" stopColor="#ea580c" />
                  </radialGradient>
                </defs>
                <g stroke="#180c05" strokeLinecap="round" fill="none">
                  <path d="M 32 20 Q 22 30 24 44" strokeWidth="4.6" />
                  <path d="M 20 28 Q 12 38 15 50" strokeWidth="3.4" />
                </g>
                <polygon
                  points="38,12 48,22 34,20"
                  fill="#facc15"
                  stroke="#180c05"
                  strokeWidth="2.6"
                  strokeLinejoin="round"
                />
                <polygon
                  points="
                    90,6 104,36 140,18 132,54 170,68 144,92
                    168,120 132,122 126,152 96,134 68,152 62,122
                    22,124 40,94 12,72 46,58 38,24 74,38
                  "
                  fill={`url(#comicBurstRed-${nonce})`}
                  stroke="#180c05"
                  strokeWidth="6.5"
                  strokeLinejoin="round"
                />
                <polygon
                  points="
                    90,18 100,42 128,30 122,58 152,70 132,90
                    150,110 122,112 116,136 94,122 72,136 68,112
                    36,114 48,90 26,72 54,62 48,34 76,42
                  "
                  fill={`url(#comicBurstYellow-${nonce})`}
                  stroke="#180c05"
                  strokeWidth="4"
                  strokeLinejoin="round"
                />
                <path
                  d="M 90 22 L 98 42 L 122 34"
                  fill="none"
                  stroke="#ffffff"
                  strokeWidth="3"
                  strokeLinecap="round"
                  opacity="0.85"
                />
              </svg>

              <div className="absolute inset-0 flex flex-col items-center justify-center -translate-y-0.5">
                <div className="relative transform -rotate-3 select-none flex items-center justify-center">
                  <span
                    aria-hidden="true"
                    className="absolute top-[2px] left-[1.2px] font-fun font-black text-lg sm:text-xl tracking-tighter text-[#180c05]"
                    style={{
                      WebkitTextStroke: '3.8px #180c05',
                      paintOrder: 'stroke fill',
                      textShadow: '0 2px 0 #180c05',
                    }}
                  >
                    {count}X
                  </span>
                  <span
                    className="relative font-fun font-black text-lg sm:text-xl tracking-tighter leading-none text-[#fffb8f]"
                    style={{
                      paintOrder: 'stroke fill',
                      WebkitTextStroke: '3px #180c05',
                      textShadow: '0 1.2px 0 #ea580c, 0 2.4px 0 #92400e',
                    }}
                  >
                    {count}X
                  </span>
                </div>

                <div className="relative -mt-0.5 transform -rotate-2 select-none flex items-center justify-center">
                  <span
                    aria-hidden="true"
                    className="absolute top-[1.5px] left-[1px] font-fun font-black text-[8px] sm:text-[9.5px] tracking-wider text-[#180c05]"
                    style={{
                      WebkitTextStroke: '3px #180c05',
                      paintOrder: 'stroke fill',
                    }}
                  >
                    COMBO
                  </span>
                  <span
                    className="relative font-fun font-black text-[8px] sm:text-[9.5px] tracking-wider text-[#ffffff] uppercase leading-none"
                    style={{
                      paintOrder: 'stroke fill',
                      WebkitTextStroke: '2.2px #180c05',
                      textShadow: '0 1px 0 #180c05',
                    }}
                  >
                    COMBO
                  </span>
                </div>
              </div>

              <div
                className={`absolute ${
                  isRightSide ? '-left-3.5 sm:-left-4.5' : '-right-3.5 sm:-right-4.5'
                } -top-1 flex items-center justify-center pointer-events-none`}
              >
                {isBoneMode ? (
                  <div className="w-6 h-6 sm:w-7 sm:h-7 flex items-center justify-center flex-shrink-0">
                    <svg viewBox="0 0 44 32" className="w-full h-full">
                      <g transform="rotate(-15 22 16)">
                        <circle cx="9" cy="11" r="5.5" fill="#fffbeb" stroke="#180c05" strokeWidth="2.8" />
                        <circle cx="9" cy="21" r="5.5" fill="#fef3c7" stroke="#180c05" strokeWidth="2.8" />
                        <circle cx="35" cy="11" r="5.5" fill="#fffbeb" stroke="#180c05" strokeWidth="2.8" />
                        <circle cx="35" cy="21" r="5.5" fill="#fef3c7" stroke="#180c05" strokeWidth="2.8" />
                        <rect x="9" y="12" width="26" height="8" rx="3.5" fill="#fffbeb" stroke="#180c05" strokeWidth="2.8" />
                        <path d="M12 13 Q22 11 32 13" fill="none" stroke="#fde047" strokeWidth="2.2" strokeLinecap="round" />
                      </g>
                    </svg>
                  </div>
                ) : (
                  <div className="relative w-6 h-6 sm:w-7 sm:h-7 flex items-center justify-center flex-shrink-0">
                    <img src="/images/coins/coin_50.png" alt="OssoCoin" className="w-full h-full object-contain" draggable={false} />
                  </div>
                )}
              </div>
            </div>

            <div className="mt-0.5 w-16 sm:w-20 h-1.5 rounded-full bg-[#180c05] p-[1px] shadow-[0_3px_8px_rgba(0,0,0,0.8)] border border-yellow-400/90 overflow-hidden">
              <div
                className={`w-full h-full rounded-full ${
                  isUrgent
                    ? 'bg-gradient-to-r from-red-500 to-rose-400 animate-pulse'
                    : count >= 6
                    ? 'bg-gradient-to-r from-amber-400 via-yellow-300 to-white'
                    : 'bg-gradient-to-r from-emerald-400 via-yellow-300 to-lime-300'
                }`}
                style={{
                  transform: `scaleX(${Math.max(0.06, Math.min(1, timeLeftRatio))})`,
                  transformOrigin: 'left center',
                }}
              />
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
});

export const TopLeftLivesAndPizzas = React.memo(function TopLeftLivesAndPizzas({
  phase,
  difficulty,
  playMode,
  effectiveCarameloId,
  equippedMotoboyId,
  caramelo3DThumbs,
  motoboy3DThumbs,
  effectiveDevGodMode,
}: {
  phase: string;
  difficulty: GameDifficulty;
  playMode: PlayMode;
  effectiveCarameloId: string;
  equippedMotoboyId: MotoboyCharacterId;
  caramelo3DThumbs: Record<string, string>;
  motoboy3DThumbs: Record<string, string>;
  effectiveDevGodMode: boolean;
}) {
  const { tr } = useI18n();
  const initialLives = getInitialLivesForDifficulty(difficulty);
  const {
    hp,
    maxHp,
    pizzasLeft,
    lastPizzaDeliveredNonce,
    wheelieBalanceRatio,
    motoboyCurbFallen,
    motoboyCurbWobbleRatio,
    magnetActive,
    magnetTimeLeft,
    magnetTimeRatio,
    magnetPickupNonce,
  } = useHudSelector(
    (h) => ({
      hp: h?.hp ?? initialLives,
      maxHp: h?.maxHp ?? initialLives,
      pizzasLeft: h?.pizzasLeft ?? 20,
      lastPizzaDeliveredNonce: h?.lastPizzaDeliveredNonce ?? 0,
      wheelieBalanceRatio: h?.wheelieBalanceRatio ?? 0,
      motoboyCurbFallen: Boolean(h?.motoboyCurbFallen),
      motoboyCurbWobbleRatio: h?.motoboyCurbWobbleRatio ?? 0,
      magnetActive: h?.magnetActive,
      magnetTimeLeft: h?.magnetTimeLeft,
      magnetTimeRatio: h?.magnetTimeRatio,
      magnetPickupNonce: h?.magnetPickupNonce,
    }),
    shallowEqualHudSlice
  );

  const prevHpRef = useRef<number>(initialLives);
  const [brokenHeartIndex, setBrokenHeartIndex] = useState<number | null>(null);
  const [healedHeartIndex, setHealedHeartIndex] = useState<number | null>(null);
  const lastPizzaNonceRef = useRef<number>(0);
  const [pizzaCounterPop, setPizzaCounterPop] = useState(false);

  useEffect(() => {
    if (hp < prevHpRef.current) {
      setBrokenHeartIndex(hp);
      const t = window.setTimeout(() => setBrokenHeartIndex(null), 650);
      prevHpRef.current = hp;
      return () => window.clearTimeout(t);
    }
    if (hp > prevHpRef.current) {
      setHealedHeartIndex(hp - 1);
      const t = window.setTimeout(() => setHealedHeartIndex(null), 650);
      prevHpRef.current = hp;
      return () => window.clearTimeout(t);
    }
    prevHpRef.current = hp;
  }, [hp]);

  useEffect(() => {
    if (lastPizzaDeliveredNonce <= 0) {
      lastPizzaNonceRef.current = 0;
      return;
    }
    if (lastPizzaDeliveredNonce === lastPizzaNonceRef.current) return;
    lastPizzaNonceRef.current = lastPizzaDeliveredNonce;
    setPizzaCounterPop(true);
    const t = window.setTimeout(() => setPizzaCounterPop(false), 450);
    return () => window.clearTimeout(t);
  }, [lastPizzaDeliveredNonce]);

  const maxHearts = maxHp || initialLives;
  const useCompactHearts = maxHearts > 5;
  const isLowLife = hp > 0 && (playMode === 'caramelo' ? hp <= 1 : hp <= 2);
  const portraitUrl =
    playMode === 'caramelo'
      ? caramelo3DThumbs[effectiveCarameloId]
      : motoboy3DThumbs[equippedMotoboyId];

  return (
    <div className="justify-self-start min-w-0 flex flex-col gap-1.5 sm:gap-2 items-start">
      <div className="flex flex-col items-start gap-2 pointer-events-auto select-none">
        <div className="relative flex items-center pt-2 pl-1">
          <div className="relative z-20 flex-shrink-0">
            <svg
              viewBox="0 0 40 26"
              className="absolute -top-4 sm:-top-5 left-0.5 w-6 h-4 sm:w-7 sm:h-5 -rotate-12 z-30"
            >
              <path
                d="M4 22 L7 6 L15 14 L20 3 L25 14 L33 6 L36 22 Z"
                fill="#ffffff"
                stroke="#09090b"
                strokeWidth="3.5"
                strokeLinejoin="round"
              />
            </svg>
            <svg
              viewBox="0 0 100 100"
              className="absolute -inset-2.5 w-[calc(100%+20px)] h-[calc(100%+20px)] pointer-events-none -z-10"
            >
              <polygon points="82,4 99,0 91,17" fill="#ef4444" />
              <polygon points="0,78 14,96 3,99" fill="#dc2626" />
              <circle cx="4" cy="70" r="3.5" fill="#ef4444" />
            </svg>
            <div
              className={`relative w-13 h-13 sm:w-16 sm:h-16 -skew-x-12 overflow-hidden bg-gradient-to-b from-[#dc2626] via-[#991b1b] to-[#18181b] border-[3px] border-white outline outline-[4px] outline-[#09090b] shadow-[0_5px_0_#09090b] ${
                isLowLife ? 'animate-pulse' : ''
              }`}
            >
              <div
                className="absolute inset-0 opacity-35"
                style={{
                  background:
                    'linear-gradient(135deg, rgba(255,255,255,0.28) 0%, transparent 45%, rgba(0,0,0,0.55) 100%)',
                }}
              />
              {portraitUrl ? (
                <img
                  src={portraitUrl}
                  alt="Personagem"
                  className="relative z-10 w-full h-full object-cover scale-[1.28] skew-x-12 translate-y-0.5"
                  draggable={false}
                />
              ) : (
                <div className="relative z-10 w-full h-full flex items-center justify-center skew-x-12 text-xl">
                  {playMode === 'caramelo' ? '🐕' : '🏍️'}
                </div>
              )}
            </div>
          </div>

          <div className="relative z-10 -ml-3 sm:-ml-3.5 -skew-x-12 bg-[#09090b] border-[3px] border-white outline outline-[4px] outline-[#09090b] shadow-[0_5px_0_#09090b] pl-5 sm:pl-6 pr-3.5 sm:pr-5 py-1.5 sm:py-2 flex items-center">
            <svg viewBox="0 0 60 50" className="absolute -right-3 -bottom-2.5 w-10 h-8 pointer-events-none -z-10">
              <polygon points="10,38 56,18 38,44 52,42 22,50" fill="#ef4444" />
            </svg>
            <div className="flex items-center flex-wrap gap-1 sm:gap-1.5 max-w-[140px] min-[390px]:max-w-[175px] sm:max-w-none skew-x-12">
              {Array.from({ length: maxHearts }).map((_, i) => (
                <CartoonHeartIcon
                  key={i}
                  size={useCompactHearts ? 'md' : 'lg'}
                  blackBackdrop={true}
                  active={i < hp}
                  isBreaking={brokenHeartIndex === i}
                  isHealing={healedHeartIndex === i}
                  lowLife={isLowLife}
                />
              ))}
            </div>
          </div>
        </div>

        {isLowLife && (
          <div className="flex items-center gap-1.5 px-3 py-0.5 -skew-x-12 rounded-lg bg-[#09090b] border-2 border-red-400 outline outline-[3px] outline-black shadow-[0_3px_0_#000000] ml-1">
            <span className="font-fun font-black text-sm text-red-500 leading-none skew-x-12">!!</span>
            <span
              className="font-fun font-black text-[11px] sm:text-xs text-red-400 uppercase tracking-wider leading-none skew-x-12"
              style={{ paintOrder: 'stroke fill', WebkitTextStroke: '2px #09090b' }}
            >
              VIDA BAIXA!
            </span>
          </div>
        )}

        {((playMode === 'moto' && difficulty !== 'infinite') || difficulty === 'infinite' || effectiveDevGodMode) && (
          <div className="flex flex-wrap items-center gap-3 ml-1.5 mt-0.5">
            {playMode === 'moto' && difficulty !== 'infinite' && (
              <div className={`flex items-center gap-2 transition-transform duration-200 ${pizzaCounterPop ? 'scale-115' : 'scale-100'}`}>
                <div className="w-8 h-8 sm:w-10 sm:h-10 flex items-center justify-center flex-shrink-0 cartoon-icon-float">
                  <svg viewBox="0 0 36 36" className="w-full h-full">
                    <path d="M6 10 Q18 3 30 10 L18 32 Z" fill="#f59e0b" stroke="#09090b" strokeWidth="2.8" strokeLinejoin="round" />
                    <path d="M8.5 12 Q18 6.5 27.5 12 L18 29.5 Z" fill="#fde047" stroke="#09090b" strokeWidth="1.8" strokeLinejoin="round" />
                    <circle cx="15" cy="15.5" r="2.2" fill="#ef4444" stroke="#09090b" strokeWidth="1.2" />
                    <circle cx="21" cy="16.5" r="2.0" fill="#dc2626" stroke="#09090b" strokeWidth="1.2" />
                    <circle cx="18" cy="22" r="2.0" fill="#dc2626" stroke="#09090b" strokeWidth="1.2" />
                  </svg>
                </div>
                <span
                  className="font-fun font-black text-xl sm:text-2xl text-[#fef08a] tracking-wide leading-none"
                  style={{
                    paintOrder: 'stroke fill',
                    WebkitTextStroke: '3.8px #09090b',
                    textShadow: '0 2.5px 0 #09090b',
                  }}
                >
                  ×{pizzasLeft}
                </span>
              </div>
            )}

            {difficulty === 'infinite' && (
              <span
                className="font-fun font-black text-xs sm:text-sm text-cyan-200 uppercase tracking-wider leading-none"
                style={{ paintOrder: 'stroke fill', WebkitTextStroke: '2.8px #082f49' }}
              >
                ♾️ INFINITO
              </span>
            )}

            {effectiveDevGodMode && (
              <span
                className="inline-flex items-center gap-1 font-fun font-black text-xs sm:text-sm text-emerald-300 uppercase tracking-wider leading-none"
                style={{ paintOrder: 'stroke fill', WebkitTextStroke: '2.8px #064e3b' }}
              >
                <ShieldCheck className="w-4 h-4 text-emerald-300" />
                <span>{tr('DEUS • ADM')}</span>
              </span>
            )}
          </div>
        )}
      </div>

      {playMode === 'moto' && wheelieBalanceRatio > 0.15 && (
        <div className="flex items-center gap-2.5 pointer-events-auto ml-1">
          <div className="px-2.5 py-1 rounded-xl bg-[#1f0901]/90 border border-[#fde047] flex items-center gap-1.5 shadow">
            <span className="font-fun font-black text-[10px] text-[#fde047] uppercase">{tr('GRAU')}</span>
            <div className="w-12 h-2 rounded-full bg-stone-800 overflow-hidden">
              <div
                className={`w-full h-full rounded-full origin-left transition-transform duration-100 will-change-transform ${wheelieBalanceRatio > 0.72 ? 'bg-red-500' : 'bg-emerald-400'}`}
                style={{ transform: `scaleX(${Math.min(1, Math.max(0, wheelieBalanceRatio))})` }}
              />
            </div>
          </div>
        </div>
      )}

      {playMode === 'caramelo' && (motoboyCurbFallen || motoboyCurbWobbleRatio >= 0.42) && (
        <div className="flex flex-col items-start gap-1 pointer-events-none">
          {motoboyCurbFallen ? (
            <div className="inline-flex items-center gap-1.5 bg-[#09090b] px-3 py-1 rounded-xl border-2 border-[#ef4444] text-[10px] sm:text-xs font-fun font-black text-[#fef08a] uppercase tracking-wider shadow-[0_3px_0_#09090b]">
              <span>{tr('💥 CAIU NA CALÇADA! PEGUE O MOTOBOY AGORA!')}</span>
            </div>
          ) : (
            <div className="inline-flex items-center gap-2 bg-[#09090b]/95 px-2.5 py-1 rounded-xl border border-amber-400/80 shadow-[0_3px_0_#09090b]">
              <span className="text-[9.5px] sm:text-[10px] font-fun font-black text-amber-300 uppercase">
                {tr('⚠️ RASPANDO CALÇADA!')}
              </span>
              <div className="w-16 h-2 rounded-full bg-zinc-800 border border-zinc-700 overflow-hidden">
                <div
                  className="w-full h-full bg-gradient-to-r from-amber-400 via-orange-500 to-red-500 origin-left transition-transform duration-100 will-change-transform"
                  style={{ transform: `scaleX(${Math.min(1, Math.max(0, motoboyCurbWobbleRatio))})` }}
                />
              </div>
            </div>
          )}
        </div>
      )}

      <MagnetBuffHudOverlay
        phase={phase}
        magnetActive={magnetActive}
        magnetTimeLeft={magnetTimeLeft}
        magnetTimeRatio={magnetTimeRatio}
        magnetPickupNonce={magnetPickupNonce}
      />
    </div>
  );
});

export const TopCenterRouteBar = React.memo(function TopCenterRouteBar({
  difficulty,
  playMode,
  effectiveCarameloId,
}: {
  difficulty: GameDifficulty;
  playMode: PlayMode;
  effectiveCarameloId: string;
}) {
  const { tr } = useI18n();
  const s = useHudSelector(
    (h) => ({
      brawlFinaleActive: Boolean(h?.brawlFinaleActive),
      missionVictorySequenceActive: Boolean(h?.missionVictorySequenceActive),
      pizzaMissionGoal: h?.pizzaMissionGoal ?? 0,
      pizzasDelivered: h?.pizzasDelivered ?? 0,
      motoboyEscapeProgress: h?.motoboyEscapeProgress ?? 0,
      motoboyEscapeGoalMeters: h?.motoboyEscapeGoalMeters ?? 1800,
      motoboyEscapeMeters: h?.motoboyEscapeMeters ?? 0,
      distance: Math.floor(h?.distance ?? 0),
      carameloAttackWarning: Boolean(h?.carameloAttackWarning),
      bitePrecisionActive: Boolean(h?.bitePrecisionActive),
      biteReady: Boolean(h?.biteReady),
      meatBoostActive: Boolean(h?.meatBoostActive),
      motoboyCurbFallen: Boolean(h?.motoboyCurbFallen),
    }),
    shallowEqualHudSlice
  );

  const visible =
    (playMode === 'caramelo' && !s.brawlFinaleActive) ||
    (playMode === 'moto' && !s.missionVictorySequenceActive && s.pizzaMissionGoal > 0);
  if (!visible) return null;

  const isMotoModeBar = playMode === 'moto';
  const isInfMoto = isMotoModeBar && difficulty === 'infinite';
  const deliveredPizzas = s.pizzasDelivered;
  const pizzaGoal = isInfMoto ? 20 : s.pizzaMissionGoal || 20;
  const pizzaWaveDone = isInfMoto ? deliveredPizzas % 20 : deliveredPizzas;

  const progressPct = isMotoModeBar
    ? Math.max(0, Math.min(100, (pizzaWaveDone / Math.max(1, pizzaGoal)) * 100))
    : Math.max(0, Math.min(100, s.motoboyEscapeProgress * 100));

  const isUrgentEscape = progressPct >= 75;
  const metersLeft = Math.max(0, s.motoboyEscapeGoalMeters - s.motoboyEscapeMeters);
  const barTitle = isMotoModeBar
    ? isUrgentEscape
      ? tr('🔥 QUASE LÁ! POUCAS PIZZAS!')
      : difficulty === 'extreme'
      ? tr('🔥 HARDCORE • ENTREGAS')
      : tr('🍕 ROTA ATÉ A VITÓRIA')
    : difficulty === 'infinite'
    ? tr('♾️ PERSEGUIÇÃO INFINITA')
    : isUrgentEscape
    ? tr('⚠️ ELE VAI ESCAPAR!')
    : difficulty === 'extreme'
    ? tr('🔥 ROTA HARDCORE DO MOTOBOY')
    : tr('🏍️ ROTA DE FUGA DO MOTOBOY');

  const barCounterText = isMotoModeBar
    ? isInfMoto
      ? `${deliveredPizzas} 🍕`
      : `${deliveredPizzas}/${pizzaGoal} 🍕`
    : difficulty === 'infinite'
    ? `${s.distance}m`
    : `${metersLeft}m`;

  const motoTrackPct = Math.max(20, Math.min(96, 18 + progressPct * 0.78));
  const isDogSurging = isMotoModeBar
    ? s.carameloAttackWarning
    : s.bitePrecisionActive || s.biteReady || s.meatBoostActive || s.motoboyCurbFallen;
  const dogTrackPct = Math.max(4, motoTrackPct - (isDogSurging ? 6.5 : 12.0));
  const isDiaboChase = difficulty === 'extreme' || isDiaboCarameloId(effectiveCarameloId);

  return (
    <div className="w-full" style={{ contain: 'layout style' }}>
      <div className="flex items-center justify-between gap-2 mb-1.5 px-1 leading-none">
        <span
          className={`font-fun font-black text-[10px] sm:text-[11px] uppercase tracking-wider ${
            isUrgentEscape ? (isMotoModeBar ? 'text-[#86efac]' : 'text-[#fca5a5]') : 'text-[#fde047]'
          }`}
          style={{
            paintOrder: 'stroke fill',
            WebkitTextStroke: '3px #09090b',
            textShadow: '0 2px 0 #09090b',
          }}
        >
          {barTitle}
        </span>
        <span className="px-2 py-0.5 rounded-full bg-black/65 border border-amber-400/55 font-mono font-black text-[10px] sm:text-[11px] text-white shadow-[0_2px_0_#09090b] flex-shrink-0">
          {barCounterText}
        </span>
      </div>

      <div className="relative flex items-center gap-1.5 pr-1">
        <div className="relative flex-1 h-4 sm:h-4.5 rounded-full bg-gradient-to-b from-[#292524]/95 via-[#18181b]/95 to-[#09090b]/95 border-[2px] border-[#09090b] shadow-[0_3px_0_rgba(9,9,11,0.95),0_6px_14px_rgba(0,0,0,0.5)] overflow-visible">
          <div className="absolute inset-0 rounded-full overflow-hidden">
            <div
              className={`w-full h-full origin-left will-change-transform transition-transform duration-150 ${
                isMotoModeBar
                  ? 'bg-gradient-to-r from-[#d97706]/85 via-[#facc15]/90 to-[#4ade80]/95'
                  : isUrgentEscape
                  ? 'bg-gradient-to-r from-[#f59e0b]/85 via-[#ef4444]/90 to-[#dc2626]/95'
                  : 'bg-gradient-to-r from-[#22c55e]/80 via-[#facc15]/85 to-[#f97316]/90'
              }`}
              style={{ transform: `scaleX(${(motoTrackPct / 100).toFixed(4)})` }}
            />
            <div className="absolute inset-y-0 left-0 right-0 flex items-center pointer-events-none opacity-80" aria-hidden="true">
              <div className="w-full h-[2px] bg-[repeating-linear-gradient(90deg,#fef08a_0_8px,transparent_8px_15px)]" />
            </div>
          </div>

          <div
            className="absolute inset-y-0 left-0 w-full pointer-events-none z-20 will-change-transform transition-transform duration-150"
            style={{ transform: `translate3d(${dogTrackPct.toFixed(2)}%, 0, 0)` }}
          >
            <div className="absolute left-0 top-1/2 -translate-x-1/2 -translate-y-[54%] flex items-center">
              <div className="flex flex-col gap-[2px] -mr-0.5 opacity-85">
                <span className="w-2 h-[2px] rounded-full bg-amber-300 shadow" />
                <span className="w-3 h-[2px] rounded-full bg-white shadow" />
              </div>
              <svg viewBox="0 0 36 32" className="w-7 h-6 sm:w-8 sm:h-7">
                <path d="M4 17 Q1 12 4 9" fill="none" stroke={isDiaboChase ? '#dc2626' : '#f59e0b'} strokeWidth="3" strokeLinecap="round" />
                <ellipse cx="15" cy="19" rx="9" ry="6" fill={isDiaboChase ? '#991b1b' : '#d97706'} stroke="#09090b" strokeWidth="2.2" />
                <path d="M9 14 L21 15 L14 21 L5 19 Z" fill={isDiaboChase ? '#18181b' : '#dc2626'} stroke="#09090b" strokeWidth="1.6" strokeLinejoin="round" />
                <path d="M10 23 L7 29 M20 23 L25 28" stroke={isDiaboChase ? '#7f1d1d' : '#b45309'} strokeWidth="3" strokeLinecap="round" />
                <circle cx="25" cy="13" r="6.5" fill={isDiaboChase ? '#b91c1c' : '#f59e0b'} stroke="#09090b" strokeWidth="2.2" />
                <path d="M21 8 L17 15 L22 14 Z" fill={isDiaboChase ? '#450a0a' : '#92400e'} stroke="#09090b" strokeWidth="1.6" strokeLinejoin="round" />
                {isDiaboChase && <path d="M23 7 L21 2 M27 7 L28 2" stroke="#fde047" strokeWidth="2.2" strokeLinecap="round" />}
                <ellipse cx="29" cy="14.5" rx="3.8" ry="2.6" fill="#fef3c7" stroke="#09090b" strokeWidth="1.5" />
                <circle cx="32" cy="13.5" r="1.4" fill="#09090b" />
                <circle cx="26.5" cy="11.5" r="1.4" fill={isDiaboChase ? '#fef08a' : '#09090b'} />
              </svg>
            </div>
          </div>

          <div
            className="absolute inset-y-0 left-0 w-full pointer-events-none z-30 will-change-transform transition-transform duration-150"
            style={{ transform: `translate3d(${motoTrackPct.toFixed(2)}%, 0, 0)` }}
          >
            <div className="absolute left-0 top-1/2 -translate-x-1/2 -translate-y-[58%] flex items-center">
              <svg viewBox="0 0 40 34" className="w-8 h-7 sm:w-9 sm:h-8">
                <circle cx="3" cy="24" r="2.2" fill="#e5e7eb" opacity="0.8" />
                <circle cx="6.5" cy="22" r="1.6" fill="#fef08a" opacity="0.9" />
                <circle cx="11" cy="25" r="5" fill="#18181b" stroke="#09090b" strokeWidth="1.5" />
                <circle cx="11" cy="25" r="2.2" fill="#d4d4d8" />
                <circle cx="30" cy="25" r="5" fill="#18181b" stroke="#09090b" strokeWidth="1.5" />
                <circle cx="30" cy="25" r="2.2" fill="#d4d4d8" />
                <rect x="6" y="12" width="9" height="8" rx="1.8" fill="#ef4444" stroke="#09090b" strokeWidth="2" />
                <path d="M8 16 L13 16" stroke="#fde047" strokeWidth="1.8" strokeLinecap="round" />
                <path d="M11 23 L19 16 L28 17 L30 24 Z" fill="#f59e0b" stroke="#09090b" strokeWidth="2" strokeLinejoin="round" />
                <path d="M17 17 L21 10 L26 14" fill="none" stroke="#1e293b" strokeWidth="4.2" strokeLinecap="round" strokeLinejoin="round" />
                <circle cx="22.5" cy="7.5" r="5" fill="#facc15" stroke="#09090b" strokeWidth="2" />
                <path d="M23 5.5 L27.5 6.5 L27 9 L22.5 8.5 Z" fill="#0ea5e9" stroke="#09090b" strokeWidth="1.3" />
              </svg>
            </div>
          </div>
        </div>

        <div className="relative flex-shrink-0 -mr-0.5 flex items-center justify-center w-6 h-6 sm:w-7 sm:h-7">
          <svg viewBox="0 0 32 32" className="w-full h-full overflow-visible">
            <rect x="4" y="3" width="3" height="26" rx="1.5" fill="#fde047" stroke="#09090b" strokeWidth="1.6" />
            <circle cx="5.5" cy="3" r="2.2" fill="#f59e0b" stroke="#09090b" strokeWidth="1.4" />
            <path d="M7 5 Q15 3 21 6 Q26 8 29 5 L29 17 Q25 19 20 17 Q14 15 7 17 Z" fill="#ffffff" stroke="#09090b" strokeWidth="2" strokeLinejoin="round" />
            <rect x="8.5" y="6.2" width="4.5" height="4.5" fill="#09090b" />
            <rect x="17.5" y="6.6" width="4.5" height="4.5" fill="#09090b" />
            <rect x="13" y="10.7" width="4.5" height="4.5" fill="#09090b" />
            <rect x="22" y="10.8" width="5" height="4.5" fill="#09090b" />
          </svg>
        </div>
      </div>
    </div>
  );
});

export const TopRightScoreTelemetry = React.memo(function TopRightScoreTelemetry({
  playMode,
}: {
  playMode: PlayMode;
}) {
  const { intlLocale } = useI18n();
  const { bonesCollected, distance, score } = useHudSelector(
    (h) => ({
      bonesCollected: h?.bonesCollected ?? 0,
      distance: Math.floor(h?.distance ?? 0),
      score: Math.floor(h?.score ?? 0),
    }),
    shallowEqualHudSlice
  );

  return (
    <div className="flex items-center justify-end gap-2.5 sm:gap-3 pr-0.5">
      {playMode === 'caramelo' && (
        <div className="flex items-center gap-1">
          <svg viewBox="0 0 32 20" className="w-4 h-3 flex-shrink-0">
            <circle cx="6" cy="6" r="4" fill="#ffffff" stroke="#451a03" strokeWidth="2.2" />
            <circle cx="6" cy="14" r="4" fill="#ffffff" stroke="#451a03" strokeWidth="2.2" />
            <circle cx="26" cy="6" r="4" fill="#ffffff" stroke="#451a03" strokeWidth="2.2" />
            <circle cx="26" cy="14" r="4" fill="#ffffff" stroke="#451a03" strokeWidth="2.2" />
            <rect x="6" y="6.5" width="20" height="7" rx="3" fill="#ffffff" stroke="#451a03" strokeWidth="2.2" />
            <rect x="7" y="7.5" width="18" height="5" fill="#ffffff" />
          </svg>
          <span
            className="font-fun font-black text-xs text-white leading-none"
            style={{ paintOrder: 'stroke fill', WebkitTextStroke: '2.4px #09090b' }}
          >
            ×{bonesCollected}
          </span>
        </div>
      )}

      <span
        className="font-fun font-black text-sm sm:text-lg md:text-xl text-[#e0f2fe] tracking-wide leading-none whitespace-nowrap tabular-nums"
        style={{
          paintOrder: 'stroke fill',
          WebkitTextStroke: '3px #0c4a6e',
          textShadow: '0 2px 0 #0c4a6e',
        }}
      >
        {distance}m
      </span>

      <div className="flex items-center gap-1.5">
        <Trophy className="w-5 h-5 sm:w-6 sm:h-6 text-[#fef08a] fill-[#f59e0b] stroke-[#09090b] stroke-[2.2]" />
        <span
          className="font-fun font-black text-sm sm:text-lg md:text-xl text-white leading-none whitespace-nowrap tabular-nums"
          style={{
            paintOrder: 'stroke fill',
            WebkitTextStroke: '3px #09090b',
            textShadow: '0 2px 0 #09090b',
          }}
        >
          {score.toLocaleString(intlLocale)}
        </span>
      </div>
    </div>
  );
});

export const CarameloAttackWarningBadge = React.memo(function CarameloAttackWarningBadge() {
  const { tr } = useI18n();
  const warning = useHudSelector((h) => Boolean(h?.carameloAttackWarning));
  if (!warning) return null;
  return (
    <div className="inline-flex items-center gap-1.5 bg-gradient-to-r from-[#dc2626] via-[#f97316] to-[#facc15] text-white px-3.5 py-1 rounded-full border-[2.5px] border-[#1f0901] font-fun font-black text-[11px] sm:text-xs uppercase tracking-wider shadow-[0_3.5px_0_#7f1d1d] animate-bounce">
      <span>{tr('🚨 FAIXA VERMELHA NO CHÃO! DESVIE!')}</span>
    </div>
  );
});

export const HardcoreDialogueAndFadeOverlays = React.memo(function HardcoreDialogueAndFadeOverlays({
  motoboy3DThumbs,
  equippedMotoboyId,
  typedEvilSpeech,
  activeSpeechFullLen,
}: {
  motoboy3DThumbs: Record<string, string>;
  equippedMotoboyId: MotoboyCharacterId;
  typedEvilSpeech: string;
  activeSpeechFullLen: number;
}) {
  const { speaker, anchorYPct, fadeLight, fadeBlack } = useHudSelector(
    (h) => ({
      speaker:
        h?.hardcoreFinaleDialogueSpeaker ??
        (h?.hardcoreEvilSpeechVisible ? ('caramelo' as const) : null),
      anchorYPct: h?.hardcoreEvilSpeechAnchor?.yPct ?? 22,
      fadeLight: h?.hardcoreFadeLight01 ?? 0,
      fadeBlack: h?.hardcoreFadeBlack01 ?? 0,
    }),
    shallowEqualHudSlice
  );

  const isMotoboySpeaker = speaker === 'motoboy';
  const speakerThumb = isMotoboySpeaker
    ? motoboy3DThumbs[equippedMotoboyId]
    : '/images/caramelo_mal_bravo.jpg';

  return (
    <>
      {speaker && (
        <div
          className="fixed z-30 pointer-events-none select-none left-1/2 -translate-x-1/2 -translate-y-1/2 w-[92vw] max-w-[460px] flex justify-center"
          style={{ top: `${Math.max(16, Math.min(28, anchorYPct))}%` }}
        >
          <div className={`flex items-center gap-3 sm:gap-4 ${isMotoboySpeaker ? 'flex-row-reverse' : 'flex-row evil-speech-rage'}`}>
            <div className="relative flex-shrink-0 w-16 h-16 sm:w-20 sm:h-20 rounded-2xl overflow-hidden border-[3px] border-[#fde047] outline outline-[2.5px] outline-[#150200] shadow-[0_6px_18px_rgba(0,0,0,0.9)] bg-black">
              {speakerThumb ? (
                <img
                  src={speakerThumb}
                  alt={isMotoboySpeaker ? 'Motoboy' : 'Caramelo do Mal Bravo'}
                  className="w-full h-full object-cover scale-105"
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center bg-gradient-to-b from-amber-500 to-red-700 text-2xl sm:text-3xl">
                  🏍️
                </div>
              )}
            </div>
            <p
              className={`font-fun font-black text-[16px] sm:text-[22px] leading-[1.15] uppercase tracking-[0.05em] text-[#fde047] max-w-[230px] sm:max-w-[330px] ${
                isMotoboySpeaker ? 'text-right' : 'text-left'
              }`}
              style={{
                paintOrder: 'stroke fill',
                WebkitTextStroke: '5px #140300',
                textShadow: isMotoboySpeaker
                  ? '0 0 14px rgba(253, 224, 71, 0.85), 0 4px 0 #140300, 0 6px 14px rgba(0, 0, 0, 0.9)'
                  : '0 0 16px rgba(249, 115, 22, 0.92), 0 4px 0 #140300, 0 6px 16px rgba(0, 0, 0, 0.95)',
              }}
            >
              <span>{typedEvilSpeech}</span>
              {typedEvilSpeech.length < activeSpeechFullLen && (
                <span className="inline-block ml-1 animate-pulse text-[#fef08a] font-black">▌</span>
              )}
            </p>
          </div>
        </div>
      )}

      {fadeLight > 0.005 && (
        <div
          className="fixed inset-0 pointer-events-none z-[119]"
          style={{
            opacity: Math.max(0, Math.min(1, fadeLight)),
            background: '#ffffff',
          }}
        />
      )}

      <div
        className="fixed inset-0 bg-black pointer-events-none z-[120]"
        style={{ opacity: Math.max(0, Math.min(1, fadeBlack)) }}
      />
    </>
  );
});

export const BitePrecisionBarOverlay = React.memo(function BitePrecisionBarOverlay({
  controlTriggerRef,
}: {
  controlTriggerRef: ControlTriggerHandle;
}) {
  const { tr } = useI18n();
  const { active, brawlFinale, marker } = useHudSelector(
    (h) => ({
      active: Boolean(h?.bitePrecisionActive),
      brawlFinale: Boolean(h?.brawlFinaleActive),
      marker: h?.bitePrecisionMarker ?? 0.5,
    }),
    shallowEqualHudSlice
  );

  if (!active || brawlFinale) return null;

  return (
    <div className="absolute bottom-28 sm:bottom-32 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center gap-2 select-none pointer-events-auto">
      <button
        type="button"
        onPointerDown={(e) => {
          e.preventDefault();
          controlTriggerRef.current?.bite?.();
        }}
        className="group flex flex-col items-center gap-1.5 cursor-pointer touch-none active:scale-95 transition-transform"
        aria-label={tr('Confirmar precisão da mordida')}
      >
        <div className="px-3.5 py-1 rounded-full bg-gradient-to-b from-[#fde047] via-[#f59e0b] to-[#b45309] border-[2.5px] border-[#1f0901] shadow-[0_4px_0_#1f0901] flex items-center gap-1.5">
          <span className="font-fun font-black text-[11px] sm:text-xs text-[#1f0901] uppercase tracking-wider leading-none">
            {tr('🎯 PARE NO VERDE! TOQUE EM MORDER!')}
          </span>
        </div>

        <div className="relative pt-4 pb-1 px-1">
          <div
            className="absolute inset-0 z-20 pointer-events-none will-change-transform"
            style={{
              transform: `translate3d(${Math.min(99, Math.max(1, marker * 100)).toFixed(2)}%, 0, 0)`,
            }}
          >
            <div className="absolute left-0 top-0 bottom-0 -translate-x-1/2 flex flex-col items-center">
              <svg viewBox="0 0 28 22" className="w-6 h-5 -mt-0.5 flex-shrink-0">
                <polygon points="3,2 25,2 14,20" fill="#ffffff" stroke="#1f0901" strokeWidth="3.2" strokeLinejoin="round" />
                <polygon points="8,5 20,5 14,15" fill="#38bdf8" />
              </svg>
              <div className="w-1.5 flex-1 rounded-full bg-white border-[2px] border-[#1f0901] shadow-[0_0_8px_rgba(255,255,255,0.9)] -mt-1" />
            </div>
          </div>

          <div className="relative w-[268px] sm:w-[336px] h-6 sm:h-7 rounded-full border-[3.5px] border-[#1f0901] shadow-[0_6px_0_#1f0901,0_10px_22px_rgba(0,0,0,0.85)] overflow-hidden flex">
            <div style={{ width: '16%' }} className="h-full bg-gradient-to-b from-[#f87171] via-[#ef4444] to-[#b91c1c] border-r-2 border-[#1f0901]/60" />
            <div style={{ width: '14%' }} className="h-full bg-gradient-to-b from-[#fdba74] via-[#f97316] to-[#c2410c] border-r-2 border-[#1f0901]/60" />
            <div style={{ width: '11%' }} className="h-full bg-gradient-to-b from-[#fef08a] via-[#facc15] to-[#ca8a04] border-r-2 border-[#1f0901]/70" />
            <div style={{ width: '18%' }} className="relative h-full bg-gradient-to-b from-[#86efac] via-[#22c55e] to-[#15803d] border-r-2 border-[#1f0901]/70 flex items-center justify-center shadow-[inset_0_0_10px_rgba(255,255,255,0.65)]">
              <div className="w-1 h-3.5 rounded-full bg-white/90 shadow-sm" />
            </div>
            <div style={{ width: '11%' }} className="h-full bg-gradient-to-b from-[#fef08a] via-[#facc15] to-[#ca8a04] border-r-2 border-[#1f0901]/60" />
            <div style={{ width: '14%' }} className="h-full bg-gradient-to-b from-[#fdba74] via-[#f97316] to-[#c2410c] border-r-2 border-[#1f0901]/60" />
            <div style={{ width: '16%' }} className="h-full bg-gradient-to-b from-[#f87171] via-[#ef4444] to-[#b91c1c]" />
            <div className="absolute inset-x-1 top-0.5 h-2 rounded-full bg-white/35 pointer-events-none" />
          </div>
        </div>
      </button>
    </div>
  );
});

export const MotoboyFloatingHeartsOverlay = React.memo(function MotoboyFloatingHeartsOverlay() {
  const { brawlFinale, visible, posX, posY, maxHp, curHp } = useHudSelector(
    (h) => ({
      brawlFinale: Boolean(h?.brawlFinaleActive),
      visible: Boolean(h?.motoboyScreenPos?.visible),
      posX: h?.motoboyScreenPos?.x ?? 0.5,
      posY: h?.motoboyScreenPos?.y ?? 0.5,
      maxHp: h?.targetMotoboyMaxHp ?? 10,
      curHp: h?.targetMotoboyHp ?? 10,
    }),
    shallowEqualHudSlice
  );

  const prevMotoboyHpRef = useRef(10);
  const [brokenMotoboyHearts, setBrokenMotoboyHearts] = useState<number[]>([]);

  useEffect(() => {
    const prev = prevMotoboyHpRef.current;
    if (curHp < prev) {
      const lostIndices: number[] = [];
      for (let i = Math.max(0, curHp); i < prev; i++) {
        lostIndices.push(i);
      }
      setBrokenMotoboyHearts(lostIndices);
      prevMotoboyHpRef.current = curHp;
      const t = window.setTimeout(() => setBrokenMotoboyHearts([]), 680);
      return () => window.clearTimeout(t);
    }
    if (curHp > prev) {
      setBrokenMotoboyHearts([]);
    }
    prevMotoboyHpRef.current = curHp;
  }, [curHp]);

  if (brawlFinale || !visible) return null;

  return (
    <div
      style={{
        transform: `translate3d(${(posX * 100).toFixed(2)}vw, ${(posY * 100).toFixed(2)}vh, 0) translate(-50%, -100%)`,
      }}
      className="fixed left-0 top-0 pointer-events-none z-20 flex flex-wrap items-center justify-center gap-0.5 max-w-[132px] sm:max-w-[154px] select-none will-change-transform"
    >
      {Array.from({ length: maxHp }).map((_, idx) => {
        const isAlive = idx < curHp;
        const isBreaking = brokenMotoboyHearts.includes(idx);
        if (!isAlive && !isBreaking) return null;
        return (
          <CartoonHeartIcon
            key={idx}
            size="sm"
            blackBackdrop
            active={isAlive}
            isBreaking={isBreaking}
            lowLife={curHp <= 2}
          />
        );
      })}
    </div>
  );
});

export const GameplayPowerDockOverlay = React.memo(function GameplayPowerDockOverlay({
  playMode,
  active3DMapId,
  selectedMapId,
  difficulty,
  powerInventory,
  onTriggerPower,
}: {
  playMode: PlayMode;
  active3DMapId: MapId;
  selectedMapId: MapId;
  difficulty: GameDifficulty;
  powerInventory: PowerInventoryMap;
  onTriggerPower: (powerId: PowerUpId) => void;
}) {
  const { tr, lang } = useI18n();
  const h = useHudSelector(
    (s) => ({
      isIntroCutscene: Boolean(s?.isIntroCutscene),
      hardcoreFinaleAct: Boolean(s?.hardcoreFinaleAct),
      brawlFinaleActive: Boolean(s?.brawlFinaleActive),
      powersUsedCount: s?.powersUsedInRunCount ?? 0,
      usedImmunity: Boolean(s?.usedPowersInRun?.immunity),
      usedMagnet: Boolean(s?.usedPowersInRun?.magnet),
      usedHelicopter: Boolean(s?.usedPowersInRun?.helicopter),
      usedRevive: Boolean(s?.usedPowersInRun?.revive),
      immunityActive: Boolean(s?.immunityActive),
      magnetActive: Boolean(s?.magnetActive),
      helicopterActive: Boolean(s?.helicopterActive),
      immunityTimeLeft: Math.ceil(s?.immunityTimeLeft ?? 0),
      magnetTimeLeft: Math.ceil(s?.magnetTimeLeft ?? 0),
      helicopterTimeLeft: Math.ceil(s?.helicopterTimeLeft ?? 0),
      immunityRatioPct: Math.round((s?.immunityTimeRatio ?? 0) * 100),
      magnetRatioPct: Math.round((s?.magnetTimeRatio ?? 0) * 100),
      helicopterRatioPct: Math.round((s?.helicopterTimeRatio ?? 0) * 100),
      reviveRebirthActive: Boolean(s?.reviveRebirthActive),
      helicopterStage: s?.helicopterStage ?? null,
    }),
    shallowEqualHudSlice
  );

  if (h.isIntroCutscene || h.hardcoreFinaleAct) return null;

  const isInfernoMode =
    active3DMapId === 'inferno' || selectedMapId === 'inferno' || difficulty === 'extreme';
  const remainingGameplayUses = getRemainingGameplayPowerUses(h.powersUsedCount);
  const usedInRun = {
    ...createFreshUsedPowersInRun(),
    immunity: h.usedImmunity,
    magnet: h.usedMagnet,
    helicopter: h.usedHelicopter,
    revive: h.usedRevive,
  };

  const items = getAllowedPowersForPlayMode(playMode)
    .map((spec) => {
      if (isInfernoMode && spec.id === 'helicopter') return null;
      const isRevive = spec.id === 'revive';
      const eligibility = getPowerActivationEligibility({
        powerId: spec.id,
        stock: powerInventory,
        usedInRun,
        powersUsedCount: h.powersUsedCount,
        isInfernoMap: isInfernoMode,
        immunityActive: h.immunityActive,
        magnetActive: h.magnetActive,
        helicopterActive: h.helicopterActive,
        playMode,
        isGameplayReady: !h.brawlFinaleActive,
      });
      const stockCount = powerInventory[spec.id] ?? 0;
      const activeTimeLeft =
        spec.id === 'immunity'
          ? h.immunityTimeLeft
          : spec.id === 'magnet'
          ? h.magnetTimeLeft
          : spec.id === 'helicopter'
          ? h.helicopterTimeLeft
          : 0;
      const activeRatioPct =
        spec.id === 'immunity'
          ? h.immunityRatioPct
          : spec.id === 'magnet'
          ? h.magnetRatioPct
          : spec.id === 'helicopter'
          ? h.helicopterRatioPct
          : 0;
      const isActive = eligibility.status === 'active';
      const isPassiveAuto = eligibility.status === 'passive_auto';
      const isRebirthFlashing = isRevive && h.reviveRebirthActive;
      const isIncompatible = eligibility.status === 'incompatible_active';
      const isOutOfStock = eligibility.status === 'out_of_stock';
      const isLimitReached =
        !isRevive &&
        (eligibility.status === 'gameplay_limit_reached' || remainingGameplayUses <= 0);
      const isReady = eligibility.canActivate || isPassiveAuto;

      if (!isActive && !isRebirthFlashing && (isLimitReached || isOutOfStock || stockCount <= 0)) {
        return null;
      }

      const locSpec = getLocalizedPower(spec, lang);
      const locReason = getLocalizedPowerEligibilityReason(
        eligibility.status,
        eligibility.reason,
        stockCount,
        spec.maxStock,
        5,
        spec.id,
        lang
      );

      return (
        <button
          key={spec.id}
          type="button"
          onClick={() => onTriggerPower(spec.id)}
          title={`${locSpec.name}${isRevive ? ` (${tr('Automático')})` : ` (${spec.hotkey})`}: ${locReason}`}
          aria-label={`${locSpec.name}: ${locReason}`}
          className={`group relative flex items-center gap-1.5 sm:gap-2 rounded-2xl p-1 sm:p-1.5 pr-2 sm:pr-2.5 border-[2.5px] sm:border-[3px] border-[#1f0901] transition-all duration-200 ${
            isActive || isRebirthFlashing
              ? `bg-gradient-to-r ${spec.accentGradient} shadow-[0_0_18px_${spec.glowColor},0_4px_0_#1f0901] scale-105 ring-2 ring-[#fef08a]`
              : isRevive
              ? 'bg-gradient-to-b from-[#fefce8] via-[#fef08a] to-[#f59e0b] shadow-[0_4px_0_#1f0901] hover:scale-105 active:scale-95'
              : isReady
              ? 'bg-gradient-to-b from-[#fffbeb] via-[#fef3c7] to-[#fde68a] shadow-[0_4px_0_#1f0901] hover:scale-105 active:scale-95'
              : isIncompatible
              ? 'bg-[#fee2e2]/85 opacity-80 shadow-[0_2px_0_#1f0901]'
              : 'bg-[#fef3c7]/65 opacity-60 shadow-[0_2px_0_#1f0901]'
          }`}
        >
          <div className="relative flex-shrink-0">
            <PowerUpArtwork
              powerId={spec.id}
              className={`w-8 h-8 sm:w-10 sm:h-10 ${
                isActive || isRebirthFlashing
                  ? 'scale-105 transition-transform'
                  : isReady
                  ? 'group-hover:scale-110 transition-transform'
                  : 'grayscale-[0.4]'
              }`}
            />
            <span className="hidden sm:inline-flex items-center justify-center absolute -bottom-1 -left-1 w-4 h-4 rounded-full bg-[#1f0901] text-[#fde047] font-mono font-black text-[9px] border border-white/70">
              {isRevive ? '∞' : spec.hotkey}
            </span>
          </div>

          <div className="flex flex-col items-start min-w-[54px] sm:min-w-[68px]">
            <span
              className={`font-fun font-black text-[10px] sm:text-xs uppercase leading-none ${
                isActive || isRebirthFlashing ? 'text-white' : 'text-[#1f0901]'
              }`}
              style={
                isActive || isRebirthFlashing
                  ? { paintOrder: 'stroke fill', WebkitTextStroke: '2.2px #1f0901' }
                  : undefined
              }
            >
              {locSpec.shortLabel}
            </span>

            {isRebirthFlashing ? (
              <span className="mt-1 inline-flex items-center px-1.5 py-0.5 rounded-full bg-[#1f0901] text-[#fef08a] font-fun font-black text-[9px] leading-none animate-pulse">
                {tr('RENASCENDO!')}
              </span>
            ) : isRevive ? (
              <span className="mt-1 inline-flex items-center px-1.5 py-0.5 rounded-full bg-gradient-to-r from-[#d97706] to-[#ea580c] border border-[#1f0901] text-white font-fun font-black text-[9px] sm:text-[10px] leading-none">
                ×{stockCount}/{MAX_REVIVE_STOCK} • AUTO
              </span>
            ) : isActive ? (
              <div className="w-full mt-1">
                <div className="flex items-center justify-between gap-1 text-[10px] sm:text-xs font-mono font-black text-[#fef08a] leading-none">
                  <span>{Math.max(0, activeTimeLeft)}s</span>
                  {spec.id === 'helicopter' && h.helicopterStage === 'approaching' && (
                    <span className="text-[8px] font-fun text-white">{tr('VINDO')}</span>
                  )}
                </div>
                <div className="mt-0.5 h-1.5 w-full rounded-full bg-black/45 overflow-hidden border border-[#1f0901]/60">
                  <div
                    className="h-full bg-gradient-to-r from-[#fef08a] to-[#4ade80] transition-[width] duration-150"
                    style={{ width: `${Math.max(4, Math.min(100, activeRatioPct))}%` }}
                  />
                </div>
              </div>
            ) : isIncompatible ? (
              <span className="mt-1 inline-flex items-center gap-0.5 text-[9px] font-black text-[#b91c1c] uppercase">
                <Lock className="w-2.5 h-2.5" /> {tr('Bloq.')}
              </span>
            ) : (
              <span className="mt-1 inline-flex items-center px-1.5 py-0.5 rounded-full bg-gradient-to-r from-[#f97316] to-[#ea580c] border border-[#1f0901] text-white font-fun font-black text-[9px] sm:text-[10px] leading-none">
                ×{stockCount} • {spec.durationSec}s
              </span>
            )}
          </div>
        </button>
      );
    })
    .filter(Boolean);

  if (items.length === 0) return null;

  return (
    <div className="fixed right-2 sm:right-4 top-[186px] sm:top-[136px] z-20 flex flex-col items-end gap-1.5 sm:gap-2 select-none scale-90 origin-top-right sm:scale-100">
      <div className="px-2 py-0.5 rounded-full bg-[#1f0901]/90 border-2 border-[#fde047] text-[#fde047] font-fun font-black text-[9.5px] sm:text-[10.5px] tracking-wide shadow">
        ⚡ {tr('Poderes')}: {remainingGameplayUses}/{MAX_POWERS_PER_GAMEPLAY}
      </div>
      {items}
    </div>
  );
});

export const CarameloStaminaDial = React.memo(function CarameloStaminaDial() {
  const { tr } = useI18n();
  const { staminaVal, isTurbo } = useHudSelector(
    (h) => ({
      staminaVal: Math.round(Math.max(0, Math.min(100, h?.stamina ?? 100))),
      isTurbo: Boolean(h?.meatBoostActive),
    }),
    shallowEqualHudSlice
  );

  const staminaRatio = staminaVal / 100;
  const isLowStamina = !isTurbo && staminaVal <= 25;
  const circleR = 41;
  const circleLen = 2 * Math.PI * circleR;
  const dashOffset = circleLen * (1 - staminaRatio);
  const arcStart = isTurbo ? '#fef08a' : isLowStamina ? '#fca5a5' : staminaVal > 55 ? '#86efac' : '#fde047';
  const arcMid = isTurbo ? '#f97316' : isLowStamina ? '#ef4444' : staminaVal > 55 ? '#22c55e' : '#f59e0b';
  const arcEnd = isTurbo ? '#dc2626' : isLowStamina ? '#991b1b' : staminaVal > 55 ? '#15803d' : '#d97706';

  return (
    <div
      data-testid="caramelo-stamina-dial"
      data-stamina={staminaVal}
      className="relative w-[80px] h-[80px] sm:w-[102px] sm:h-[102px] ml-0.5 sm:ml-1 pointer-events-none"
      style={{ contain: 'layout style paint' }}
      aria-label={`${tr('Estamina')} ${staminaVal}%`}
    >
      <div
        aria-hidden="true"
        className={`absolute inset-[9%] rounded-full pointer-events-none ${
          isTurbo
            ? 'shadow-[0_0_18px_rgba(249,115,22,0.88)]'
            : isLowStamina
            ? 'shadow-[0_0_14px_rgba(239,68,68,0.82)]'
            : 'sm:shadow-[0_6px_14px_rgba(0,0,0,0.72)]'
        }`}
      />
      <svg viewBox="0 0 100 100" className="w-full h-full overflow-visible">
        <defs>
          <linearGradient id="staminaWoodGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#451a03" />
            <stop offset="55%" stopColor="#271004" />
            <stop offset="100%" stopColor="#140802" />
          </linearGradient>
          <linearGradient id="staminaRingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor={arcStart} />
            <stop offset="55%" stopColor={arcMid} />
            <stop offset="100%" stopColor={arcEnd} />
          </linearGradient>
        </defs>
        <circle cx="50" cy="50" r={circleR} fill="none" stroke="#1c0a02" strokeWidth="12" />
        <circle cx="50" cy="50" r={circleR} fill="none" stroke="rgba(254, 243, 199, 0.16)" strokeWidth="7.5" />
        <circle
          cx="50"
          cy="50"
          r={circleR}
          fill="none"
          stroke="url(#staminaRingGrad)"
          strokeWidth="7.8"
          strokeLinecap="round"
          strokeDasharray={circleLen}
          strokeDashoffset={dashOffset}
          transform="rotate(-90 50 50)"
          style={{ transition: 'stroke-dashoffset 120ms linear' }}
        />
        <circle
          cx="50"
          cy="50"
          r="32.5"
          fill="url(#staminaWoodGrad)"
          stroke={isTurbo ? '#fde047' : isLowStamina ? '#f87171' : '#d97706'}
          strokeWidth="3.2"
        />
        <circle cx="50" cy="50" r="29" fill="none" stroke="#451a03" strokeWidth="1.5" />
        <line x1="50" y1="15.5" x2="50" y2="20" stroke="#1c0a02" strokeWidth="2.2" />
        <line x1="84.5" y1="50" x2="80" y2="50" stroke="#1c0a02" strokeWidth="2.2" />
        <line x1="50" y1="84.5" x2="50" y2="80" stroke="#1c0a02" strokeWidth="2.2" />
        <line x1="15.5" y1="50" x2="20" y2="50" stroke="#1c0a02" strokeWidth="2.2" />
      </svg>

      <div className="absolute inset-0 flex flex-col items-center justify-center pt-0.5 pointer-events-none">
        <span
          className={`font-fun font-black text-xl sm:text-2xl leading-none tracking-tight ${
            isTurbo ? 'text-[#fef08a]' : isLowStamina ? 'text-[#fca5a5]' : 'text-white'
          }`}
          style={{
            paintOrder: 'stroke fill',
            WebkitTextStroke: '3.2px #1f0901',
            textShadow: '0 2px 0 #1f0901, 0 4px 6px rgba(0,0,0,0.85)',
          }}
        >
          {staminaVal}%
        </span>
        <span
          className={`font-fun font-black text-[8.5px] sm:text-[9.5px] tracking-widest uppercase mt-0.5 leading-none ${
            isTurbo ? 'text-[#fb923c]' : isLowStamina ? 'text-rose-300' : 'text-[#86efac]'
          }`}
          style={{ paintOrder: 'stroke fill', WebkitTextStroke: '2px #1f0901' }}
        >
          {isTurbo ? tr('TURBO') : tr('FÔLEGO')}
        </span>
      </div>
    </div>
  );
});

export const MotoSpeedometerDial = React.memo(function MotoSpeedometerDial() {
  const { tr } = useI18n();
  const displaySpeed = useHudSelector((h) => Math.max(0, Math.round(h?.speed ?? 13.5)));
  const arcLen = 142.6;
  const fillRatio = Math.min(1, Math.max(0.1, (displaySpeed - 45) / 175));
  const dashOffset = arcLen * (1 - fillRatio);

  return (
    <div
      className="relative w-[78px] h-[78px] sm:w-[100px] sm:h-[100px] ml-0.5 sm:ml-1 pointer-events-none"
      style={{ contain: 'layout style paint' }}
      aria-label={`${tr('Velocímetro')} ${displaySpeed} km/h`}
    >
      <div
        aria-hidden="true"
        className="hidden sm:block absolute inset-[9%] rounded-full shadow-[0_6px_14px_rgba(0,0,0,0.72)] pointer-events-none"
      />
      <svg viewBox="0 0 100 100" className="w-full h-full overflow-visible">
        <defs>
          <linearGradient id="speedoWoodGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#451a03" />
            <stop offset="55%" stopColor="#271004" />
            <stop offset="100%" stopColor="#140802" />
          </linearGradient>
          <linearGradient id="speedoArcGrad" x1="65%" y1="95%" x2="25%" y2="5%">
            <stop offset="0%" stopColor="#fde047" />
            <stop offset="58%" stopColor="#f97316" />
            <stop offset="100%" stopColor="#ef4444" />
          </linearGradient>
        </defs>
        <path d="M 73.2 88.0 A 43 43 0 1 1 39.7 9.1" fill="none" stroke="#1c0a02" strokeWidth="10.5" strokeLinecap="round" />
        <path d="M 73.2 88.0 A 43 43 0 1 1 39.7 9.1" fill="none" stroke="rgba(254, 243, 199, 0.22)" strokeWidth="6.5" strokeLinecap="round" />
        <path
          d="M 73.2 88.0 A 43 43 0 1 1 39.7 9.1"
          fill="none"
          stroke="url(#speedoArcGrad)"
          strokeWidth="6.8"
          strokeLinecap="round"
          strokeDasharray={arcLen}
          strokeDashoffset={dashOffset}
          style={{ transition: 'stroke-dashoffset 90ms linear' }}
        />
        <path
          d="M 29.0 14.3 A 43 43 0 0 1 39.7 9.1"
          fill="none"
          stroke="#ef4444"
          strokeWidth="7"
          strokeOpacity={displaySpeed >= 165 ? 1 : 0.45}
          strokeLinecap="butt"
        />
        <circle cx="53" cy="50" r="33.5" fill="url(#speedoWoodGrad)" stroke="#d97706" strokeWidth="3.2" />
        <circle cx="53" cy="50" r="30.2" fill="none" stroke="#451a03" strokeWidth="1.6" />
        <line x1="16" y1="68" x2="23" y2="64" stroke="#1c0a02" strokeWidth="2.2" />
        <line x1="10" y1="45" x2="18" y2="46" stroke="#1c0a02" strokeWidth="2.2" />
        <line x1="20" y1="22" x2="26" y2="27" stroke="#1c0a02" strokeWidth="2.2" />
      </svg>

      <div className="absolute inset-0 flex flex-col items-center justify-center pl-1.5 pt-0.5 pointer-events-none">
        <span
          className={`font-fun font-black text-2xl sm:text-[27px] leading-none tracking-tight ${
            displaySpeed >= 175 ? 'text-[#fca5a5]' : 'text-white'
          }`}
          style={{
            paintOrder: 'stroke fill',
            WebkitTextStroke: '3.5px #1f0901',
            textShadow: '0 2px 0 #1f0901, 0 4px 6px rgba(0,0,0,0.85)',
          }}
        >
          {displaySpeed}
        </span>
        <span
          className="font-fun font-black text-[9px] sm:text-[10px] text-[#fde047] tracking-widest uppercase mt-0.5 leading-none"
          style={{ paintOrder: 'stroke fill', WebkitTextStroke: '2px #1f0901' }}
        >
          KM/H
        </span>
      </div>
    </div>
  );
});

export const CarameloBiteButton = React.memo(function CarameloBiteButton({
  controlTriggerRef,
}: {
  controlTriggerRef: ControlTriggerHandle;
}) {
  const { tr } = useI18n();
  const { isPrecision, isReady, inCooldown } = useHudSelector(
    (h) => {
      const precision = Boolean(h?.bitePrecisionActive);
      return {
        isPrecision: precision,
        isReady: Boolean(h?.biteReady) || precision,
        inCooldown: (h?.biteCooldownRatio ?? 0) > 0.05,
      };
    },
    shallowEqualHudSlice
  );

  return (
    <button
      type="button"
      data-testid="btn-morder"
      data-no-drag-steer="true"
      disabled={!isReady}
      onPointerDown={(e) => {
        e.preventDefault();
        e.stopPropagation();
        if (isReady) {
          controlTriggerRef.current?.bite?.();
        }
      }}
      className={`relative before:content-[''] before:absolute before:-inset-2 group w-[88px] h-[88px] sm:w-[98px] sm:h-[98px] rounded-full flex items-center justify-center transition-transform duration-150 will-change-transform touch-none ${
        isPrecision
          ? 'bg-gradient-to-b from-[#86efac] via-[#22c55e] to-[#0284c7] border-[4px] border-white shadow-[0_7px_0_#064e3b,0_0_26px_rgba(34,197,94,0.92),inset_0_3px_0_rgba(255,255,255,0.9)] scale-110 active:translate-y-1 active:scale-95 cursor-pointer'
          : isReady
          ? 'bg-gradient-to-b from-[#fde047] via-[#f97316] to-[#dc2626] border-[4px] border-white shadow-[0_7px_0_#7f1d1d,0_0_24px_rgba(249,115,22,0.9),inset_0_3px_0_rgba(255,255,255,0.8)] scale-105 active:translate-y-1 active:scale-95 cursor-pointer'
          : 'bg-gradient-to-b from-[#78350f]/75 via-[#451a03]/80 to-[#271004]/85 border-[3px] border-amber-700/50 shadow-[0_5px_0_#1f0901] opacity-60 saturate-50 cursor-not-allowed'
      }`}
      aria-label={tr('Morder Pernas do Motoboy (Espaço ou Q)')}
      title={
        isPrecision
          ? tr('TRAVAR MARCADOR NO VERDE AGORA! (Espaço ou Q)')
          : isReady
          ? tr('MORDER AGORA! (Espaço ou Q)')
          : tr('Aproxime-se do Motoboy para ativar a Mordida!')
      }
    >
      {isReady && (
        <span
          className={`absolute -inset-1.5 rounded-full border-[3px] ${
            isPrecision ? 'border-emerald-200' : 'border-[#fef08a]'
          } opacity-85 animate-pulse will-change-[opacity] pointer-events-none`}
        />
      )}

      <div
        className={`w-[83%] h-[83%] rounded-full flex flex-col items-center justify-center border-2 ${
          isPrecision
            ? 'bg-gradient-to-b from-[#16a34a] via-[#15803d] to-[#052e16] border-[#fef08a]'
            : isReady
            ? 'bg-gradient-to-b from-[#dc2626] via-[#991b1b] to-[#450a0a] border-[#fde047]'
            : 'bg-gradient-to-b from-[#451a03] to-[#1c0a02] border-amber-800/40'
        }`}
      >
        <svg viewBox="0 0 64 52" className="w-11 h-9 sm:w-13 sm:h-10">
          <path
            d="M10 14 Q32 4 54 14 L50 23 Q32 17 14 23 Z"
            fill={isPrecision ? '#4ade80' : isReady ? '#fb7185' : '#a8a29e'}
            stroke="#1f0901"
            strokeWidth="3"
            strokeLinejoin="round"
          />
          <path d="M14 18 L19 33 L25 20 L32 28 L39 20 L45 33 L50 18 Z" fill="#ffffff" stroke="#1f0901" strokeWidth="3" strokeLinejoin="round" />
          <path d="M18 44 L23 31 L29 40 L35 40 L41 31 L46 44 Z" fill="#fef3c7" stroke="#1f0901" strokeWidth="2.8" strokeLinejoin="round" />
        </svg>

        <span
          className={`font-fun font-black text-[9px] sm:text-[10.5px] tracking-wider uppercase -mt-0.5 leading-none ${
            isReady ? 'text-[#fef08a]' : 'text-amber-200/75'
          }`}
          style={{ paintOrder: 'stroke fill', WebkitTextStroke: '2.4px #1f0901' }}
        >
          {isPrecision ? tr('TRAVAR!') : isReady ? tr('MORDER!') : inCooldown ? tr('RECARGA') : tr('MORDER')}
        </span>
      </div>
    </button>
  );
});

export const MotoThrowPizzaButton = React.memo(function MotoThrowPizzaButton({
  controlTriggerRef,
}: {
  controlTriggerRef: ControlTriggerHandle;
}) {
  const { tr } = useI18n();
  const { inDeliveryZone, pizzasLeft } = useHudSelector(
    (h) => ({
      inDeliveryZone: Boolean(h?.inDeliveryZone),
      pizzasLeft: h?.pizzasLeft ?? 0,
    }),
    shallowEqualHudSlice
  );

  return (
    <button
      type="button"
      data-testid="btn-pizza"
      data-no-drag-steer="true"
      onPointerDown={(e) => {
        e.preventDefault();
        e.stopPropagation();
        controlTriggerRef.current?.throwPizza?.();
      }}
      className={`relative before:content-[''] before:absolute before:-inset-1.5 group w-[72px] h-[72px] sm:w-[80px] sm:h-[80px] rounded-full flex items-center justify-center transition-transform duration-150 will-change-transform touch-none cursor-pointer ${
        inDeliveryZone
          ? 'bg-gradient-to-b from-[#22c55e] via-[#16a34a] to-[#14532d] border-[3.5px] border-[#fde047] shadow-[0_7px_0_#052e16,0_0_24px_rgba(34,197,94,0.95),inset_0_2px_0_rgba(255,255,255,0.7)] scale-105 active:scale-95 active:translate-y-1'
          : 'bg-gradient-to-b from-[#f59e0b] via-[#d97706] to-[#7c2d12] border-[3.5px] border-[#fbbf24] shadow-[0_6px_0_#1f0901,0_10px_18px_rgba(0,0,0,0.8),inset_0_2px_0_rgba(255,255,255,0.45)] active:translate-y-1 active:shadow-[0_2px_0_#1f0901]'
      }`}
      aria-label={tr('Jogar Pizza (Q)')}
      title={tr('Arremessar Pizza no Cliente (Q)')}
    >
      {inDeliveryZone && (
        <span className="absolute -inset-1 rounded-full border-2 border-emerald-300 opacity-85 animate-pulse will-change-[opacity] pointer-events-none" />
      )}
      {pizzasLeft > 0 && (
        <div className="absolute -top-1.5 -right-1 min-w-[22px] h-5 px-1.5 rounded-full bg-red-600 border-2 border-white text-white font-fun font-black text-[10.5px] leading-none flex items-center justify-center shadow-md">
          {pizzasLeft}
        </div>
      )}
      <div className="w-[82%] h-[82%] rounded-full bg-gradient-to-b from-[#451a03]/85 to-[#271004]/95 border border-amber-400/40 flex flex-col items-center justify-center group-active:bg-amber-500/30">
        <svg viewBox="0 0 48 48" className="w-9 h-9 sm:w-10 sm:h-10">
          <path d="M 8 13 Q 24 9 40 13 C 38 17, 36 17, 34 16 Q 24 13 14 16 C 12 17, 10 17, 8 13 Z" fill="#b45309" stroke="#1f0901" strokeWidth="2.4" strokeLinejoin="round" />
          <path d="M 10 15 L 24 43 L 38 15 Q 24 11 10 15 Z" fill="#dc2626" stroke="#1f0901" strokeWidth="2.2" strokeLinejoin="round" />
          <path d="M 12 17 Q 15 22 17 21 Q 20 27 22 25 Q 24 37 24 41 Q 25 35 28 27 Q 30 25 32 28 Q 34 22 36 17 Q 24 13 12 17 Z" fill="#fde047" stroke="#1f0901" strokeWidth="1.8" strokeLinejoin="round" />
          <circle cx="21" cy="22" r="3.2" fill="#ef4444" stroke="#7f1d1d" strokeWidth="1.2" />
          <circle cx="27" cy="27" r="2.8" fill="#ef4444" stroke="#7f1d1d" strokeWidth="1.2" />
          <circle cx="24" cy="34" r="2.4" fill="#ef4444" stroke="#7f1d1d" strokeWidth="1.2" />
          <circle cx="28" cy="19" r="1.8" fill="#18181b" stroke="#09090b" strokeWidth="0.8" />
          <circle cx="18" cy="28" r="1.6" fill="#18181b" stroke="#09090b" strokeWidth="0.8" />
        </svg>
        <span
          className={`font-fun font-black text-[9px] sm:text-[10px] tracking-wider uppercase -mt-0.5 cartoon-text-outline ${
            inDeliveryZone ? 'text-[#86efac]' : 'text-[#fef08a]'
          }`}
        >
          {tr('PIZZA')}
        </span>
      </div>
    </button>
  );
});
