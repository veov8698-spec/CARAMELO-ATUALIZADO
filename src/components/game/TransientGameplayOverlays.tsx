import React from 'react';
import { CoinCounterHud } from './CoinCounterHud';
import type { GameDifficulty, MapId } from '../RunnerCanvas';
import { useI18n } from '../../i18n';
import {
  useRunCashState,
  useTransientFxState,
} from '../../services/gameplayFxStore';

export const ConnectedCoinCounterHud = React.memo(function ConnectedCoinCounterHud({
  showBillBreakdown,
  isInfiniteDifficulty,
}: {
  showBillBreakdown: boolean;
  isInfiniteDifficulty: boolean;
}) {
  const { amount, cashPopActive, lastCashDenom, runBills } = useRunCashState();
  return (
    <CoinCounterHud
      amount={amount}
      cashPopActive={cashPopActive}
      lastCashDenom={lastCashDenom}
      runBills={runBills}
      showBillBreakdown={showBillBreakdown}
      isInfiniteDifficulty={isInfiniteDifficulty}
    />
  );
});

const LENS_DROPLETS = [
  { l: '8%', t: '14%', w: 28, h: 34, d: '0ms' },
  { l: '19%', t: '36%', w: 18, h: 23, d: '45ms' },
  { l: '12%', t: '66%', w: 24, h: 30, d: '80ms' },
  { l: '28%', t: '18%', w: 15, h: 19, d: '30ms' },
  { l: '35%', t: '52%', w: 30, h: 38, d: '15ms' },
  { l: '44%', t: '24%', w: 20, h: 26, d: '70ms' },
  { l: '53%', t: '72%', w: 26, h: 33, d: '55ms' },
  { l: '61%', t: '16%', w: 32, h: 40, d: '20ms' },
  { l: '68%', t: '44%', w: 17, h: 22, d: '95ms' },
  { l: '76%', t: '28%', w: 27, h: 35, d: '35ms' },
  { l: '83%', t: '62%', w: 22, h: 28, d: '65ms' },
  { l: '90%', t: '19%', w: 19, h: 24, d: '50ms' },
  { l: '24%', t: '78%', w: 16, h: 20, d: '110ms' },
  { l: '72%', t: '79%', w: 21, h: 27, d: '90ms' },
] as const;

const INFERNO_EMBERS = [
  { l: '12%', t: '72%', s: 12, d: '0ms' },
  { l: '22%', t: '85%', s: 9, d: '60ms' },
  { l: '34%', t: '78%', s: 14, d: '25ms' },
  { l: '48%', t: '88%', s: 10, d: '90ms' },
  { l: '63%', t: '80%', s: 13, d: '15ms' },
  { l: '75%', t: '86%', s: 11, d: '75ms' },
  { l: '86%', t: '74%', s: 14, d: '40ms' },
  { l: '91%', t: '88%', s: 8, d: '110ms' },
] as const;

const LENS_JUNGLE_LEAVES = [
  { l: '6%', t: '10%', s: 1.25, rot: -28, d: '0ms', c: '#22c55e', vein: '#14532d' },
  { l: '78%', t: '8%', s: 1.35, rot: 36, d: '60ms', c: '#16a34a', vein: '#052e16' },
  { l: '14%', t: '62%', s: 1.15, rot: -52, d: '90ms', c: '#4ade80', vein: '#166534' },
  { l: '82%', t: '58%', s: 1.3, rot: 48, d: '120ms', c: '#15803d', vein: '#052e16' },
  { l: '42%', t: '14%', s: 0.95, rot: 14, d: '40ms', c: '#22c55e', vein: '#14532d' },
  { l: '64%', t: '76%', s: 1.1, rot: -20, d: '150ms', c: '#16a34a', vein: '#14532d' },
  { l: '26%', t: '30%', s: 0.85, rot: 62, d: '80ms', c: '#4ade80', vein: '#166534' },
  { l: '72%', t: '34%', s: 0.9, rot: -42, d: '110ms', c: '#22c55e', vein: '#052e16' },
  { l: '8%', t: '80%', s: 1.2, rot: 22, d: '140ms', c: '#15803d', vein: '#052e16' },
  { l: '52%', t: '82%', s: 1.0, rot: -65, d: '170ms', c: '#22c55e', vein: '#14532d' },
] as const;

const LENS_MUD_FLECKS = [
  { l: '18%', t: '22%', w: 22, h: 16, d: '40ms' },
  { l: '74%', t: '26%', w: 26, h: 18, d: '80ms' },
  { l: '32%', t: '72%', w: 20, h: 14, d: '120ms' },
  { l: '68%', t: '66%', w: 24, h: 17, d: '60ms' },
  { l: '48%', t: '18%', w: 18, h: 13, d: '100ms' },
] as const;

export const TransientGameplayOverlays = React.memo(function TransientGameplayOverlays({
  active3DMapId,
  difficulty,
  isMobile,
}: {
  active3DMapId: MapId;
  difficulty: GameDifficulty;
  isMobile: boolean;
}) {
  const {
    vehiclePassBlur,
    lensSplash,
    leafSplash,
    redDamageFlash,
    soulLiberatedBadge,
    blueHitFlash,
  } = useTransientFxState();
  const isInfernoMode = active3DMapId === 'inferno' || difficulty === 'extreme';

  return (
    <>
      {redDamageFlash !== null && (
        <div
          key={`red-dmg-${redDamageFlash}`}
          className="fixed inset-0 pointer-events-none z-[19] overflow-hidden"
          aria-hidden="true"
          style={{
            contain: 'layout style paint',
            willChange: 'opacity',
            background:
              'radial-gradient(circle at 50% 50%, rgba(239,68,68,0.06) 0%, rgba(220,38,38,0.36) 60%, rgba(153,27,27,0.74) 100%)',
            animation: 'redDamageScreenFlashAnim 340ms ease-out forwards',
          }}
        />
      )}

      {soulLiberatedBadge !== null && (
        <div
          key={`soul-border-${soulLiberatedBadge}`}
          className="fixed inset-0 pointer-events-none z-[25] overflow-hidden"
          aria-hidden="true"
          style={{
            contain: 'layout style paint',
            willChange: 'opacity',
            animation: 'soulWhiteBorderPulse 2.2s ease-in-out forwards',
          }}
        >
          <div
            className="absolute inset-0 border-[3px] border-white/55 rounded-none"
            style={{
              background:
                'radial-gradient(circle at 50% 50%, transparent 64%, rgba(224,242,254,0.22) 86%, rgba(255,255,255,0.40) 100%)',
            }}
          />
        </div>
      )}

      {blueHitFlash !== null && (
        <div
          key={`blue-hit-${blueHitFlash.id}`}
          className="fixed inset-0 pointer-events-none z-[18] overflow-hidden"
          aria-hidden="true"
          style={{
            contain: 'layout style paint',
            willChange: 'opacity',
            background:
              blueHitFlash.quality === 'perfect'
                ? 'radial-gradient(circle at 50% 48%, rgba(125,211,252,0.28) 0%, rgba(56,189,248,0.46) 55%, rgba(2,132,199,0.58) 100%)'
                : 'radial-gradient(circle at 50% 48%, rgba(125,211,252,0.18) 0%, rgba(56,189,248,0.34) 60%, rgba(14,165,233,0.44) 100%)',
            animation: 'blueBiteFlashAnim 300ms ease-out forwards',
          }}
        />
      )}

      {vehiclePassBlur && (
        <div
          key={vehiclePassBlur.id}
          className="fixed inset-0 pointer-events-none z-[17] overflow-hidden"
          aria-hidden="true"
          style={{
            contain: 'layout style paint',
            willChange: 'transform, opacity',
            animation: 'vehiclePassMotionBlurAnim 380ms cubic-bezier(0.16, 1, 0.3, 1) forwards',
          }}
        >
          <div
            className={`absolute inset-y-0 w-[42%] sm:w-[36%] ${
              vehiclePassBlur.side === 'left' ? 'left-0' : 'right-0'
            }`}
            style={{
              background: isInfernoMode
                ? vehiclePassBlur.side === 'left'
                  ? 'linear-gradient(to right, rgba(239,68,68,0.22), rgba(251,146,60,0.08) 55%, transparent)'
                  : 'linear-gradient(to left, rgba(239,68,68,0.22), rgba(251,146,60,0.08) 55%, transparent)'
                : vehiclePassBlur.side === 'left'
                ? 'linear-gradient(to right, rgba(255,255,255,0.20), rgba(186,230,253,0.08) 55%, transparent)'
                : 'linear-gradient(to left, rgba(255,255,255,0.20), rgba(186,230,253,0.08) 55%, transparent)',
            }}
          />

          {[0, 1, 2, 3, 4].map((lineIdx) => {
            const offsetPct = 3 + lineIdx * 5.5;
            return (
              <div
                key={lineIdx}
                className="absolute top-0 h-[55%] w-[3px] sm:w-[4px] rounded-full"
                style={{
                  [vehiclePassBlur.side === 'left' ? 'left' : 'right']: `${offsetPct}%`,
                  willChange: 'transform, opacity',
                  background: isInfernoMode
                    ? 'linear-gradient(to bottom, transparent, rgba(254,240,138,0.85), rgba(239,68,68,0.75), transparent)'
                    : 'linear-gradient(to bottom, transparent, rgba(255,255,255,0.88), rgba(125,211,252,0.65), transparent)',
                  ...(isMobile ? {} : { opacity: 0.92 }),
                  animation: `vehicleSpeedLineRush ${280 + lineIdx * 24}ms ease-out forwards`,
                }}
              />
            );
          })}
        </div>
      )}

      {lensSplash && (
        <div
          key={lensSplash.id}
          className="fixed inset-0 pointer-events-none z-[16] overflow-hidden"
          aria-hidden="true"
          style={{
            contain: 'layout style paint',
          }}
        >
          {isInfernoMode ? (
            <>
              <div
                className="absolute inset-0"
                style={{
                  willChange: 'transform, opacity',
                  background:
                    'radial-gradient(circle at 50% 62%, rgba(251,146,60,0.22) 0%, rgba(239,68,68,0.42) 60%, rgba(127,29,29,0.72) 100%)',
                  animation: 'lensFireScreenFlash 1.5s ease-out forwards',
                }}
              />
              <div
                className="absolute inset-x-0 bottom-0 h-48 sm:h-64 flex items-end justify-center pointer-events-none"
                style={{
                  willChange: 'transform, opacity',
                  animation: 'lensFireFlamesLick 1.45s ease-out forwards',
                }}
              >
                <svg
                  viewBox="0 0 1200 400"
                  preserveAspectRatio="none"
                  className="w-full h-full overflow-visible"
                >
                  <path
                    d="M0,400 L0,180 Q100,60 180,240 Q260,30 380,220 Q480,80 580,250 Q670,40 790,230 Q890,70 1010,240 Q1120,50 1200,190 L1200,400 Z"
                    fill="#b91c1c"
                    stroke="#450a0a"
                    strokeWidth="8"
                  />
                  <path
                    d="M0,400 L0,220 Q110,120 200,280 Q280,100 400,260 Q500,130 600,290 Q690,100 810,270 Q910,120 1020,280 Q1130,110 1200,240 L1200,400 Z"
                    fill="#f97316"
                    stroke="#991b1b"
                    strokeWidth="5"
                  />
                  <path
                    d="M0,400 L0,270 Q120,190 220,320 Q300,170 420,300 Q520,200 620,330 Q710,180 830,310 Q930,190 1040,320 Q1140,180 1200,290 L1200,400 Z"
                    fill="#fef08a"
                  />
                  <path
                    d="M0,400 L0,330 Q140,270 240,360 Q320,260 440,350 Q540,280 640,370 Q730,260 850,350 Q950,270 1060,360 Q1150,270 1200,340 L1200,400 Z"
                    fill="#ffffff"
                    opacity="0.92"
                  />
                </svg>
              </div>
              {INFERNO_EMBERS.map((em, idx) => {
                const scaleFactor = em.s / 12;
                return (
                  <div
                    key={idx}
                    className="absolute"
                    style={{
                      left: em.l,
                      top: em.t,
                      transform: `scale3d(${scaleFactor}, ${scaleFactor}, 1)`,
                    }}
                  >
                    <div
                      className="w-3 h-3 rounded-full bg-amber-300"
                      style={{
                        willChange: 'transform, opacity',
                        animation: `lensEmberFloatRise 1.6s ease-out ${em.d} forwards`,
                      }}
                    />
                  </div>
                );
              })}
            </>
          ) : (
            <>
              <div
                className="absolute inset-0"
                style={{
                  willChange: 'opacity',
                  background:
                    'radial-gradient(circle at 50% 45%, rgba(186,230,253,0.08) 0%, rgba(125,211,252,0.22) 70%, rgba(14,165,233,0.34) 100%)',
                  animation: 'lensWaterScreenTint 1.75s cubic-bezier(0.22, 1, 0.36, 1) forwards',
                }}
              />
              {LENS_DROPLETS.map((dr, idx) => {
                const intensityScale = 0.82 + lensSplash.intensity * 0.28;
                const scaleX = (dr.w / 24) * intensityScale;
                const scaleY = (dr.h / 30) * intensityScale;
                return (
                  <div
                    key={idx}
                    className="absolute"
                    style={{
                      left: dr.l,
                      top: dr.t,
                      transform: `scale3d(${scaleX.toFixed(3)}, ${scaleY.toFixed(3)}, 1)`,
                      transformOrigin: 'center',
                    }}
                  >
                    <div
                      className="w-6 h-[30px] rounded-full border-2 border-[#09090b]/85"
                      style={{
                        willChange: 'transform, opacity',
                        background:
                          'radial-gradient(circle at 32% 28%, rgba(255,255,255,0.96) 0%, rgba(186,230,253,0.72) 42%, rgba(56,189,248,0.38) 78%, rgba(14,165,233,0.14) 100%)',
                        animation: `lensDropletSlideFade 1.85s ease-out ${dr.d} forwards`,
                      }}
                    />
                  </div>
                );
              })}
            </>
          )}
        </div>
      )}

      {leafSplash && (
        <div
          key={`leaf-${leafSplash.id}`}
          className="fixed inset-0 pointer-events-none z-[17] overflow-hidden"
          aria-hidden="true"
          style={{ contain: 'layout style paint' }}
        >
          <div
            className="absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 50% 50%, rgba(22,101,52,0.04) 22%, rgba(20,83,45,0.28) 78%, rgba(5,46,22,0.52) 100%)',
              animation: 'lensWaterScreenTint 3.4s ease-out forwards',
            }}
          />
          {LENS_MUD_FLECKS.map((mf, idx) => (
            <div
              key={`mf-${idx}`}
              className="absolute rounded-full border-2 border-[#120b05]/90"
              style={{
                left: mf.l,
                top: mf.t,
                width: `${mf.w}px`,
                height: `${mf.h}px`,
                background: 'radial-gradient(circle at 35% 30%, #784f2a 0%, #4b2e16 70%, #2c1a0b 100%)',
                animation: `lensDropletSlideFade 3.2s ease-out ${mf.d} forwards`,
              }}
            />
          ))}
          {LENS_JUNGLE_LEAVES.map((lf, idx) => (
            <div
              key={`lf-${idx}`}
              className="absolute"
              style={{
                left: lf.l,
                top: lf.t,
                transform: `rotate(${lf.rot}deg) scale(${(lf.s * (0.85 + leafSplash.intensity * 0.25)).toFixed(2)})`,
              }}
            >
              <svg
                width="82"
                height="56"
                viewBox="0 0 82 56"
                style={{
                  filter: 'drop-shadow(0 3px 4px rgba(0,0,0,0.45))',
                  animation: `lensDropletSlideFade 3.35s ease-out ${lf.d} forwards`,
                }}
              >
                <path
                  d="M6,28 C18,6 54,4 76,28 C54,52 18,50 6,28 Z"
                  fill={lf.c}
                  stroke="#0b0a0e"
                  strokeWidth="3.5"
                  strokeLinejoin="round"
                />
                <path
                  d="M8,28 Q42,26 73,28 M26,27 L34,15 M38,27 L48,14 M50,27 L59,18 M28,28 L37,41 M42,28 L52,42"
                  fill="none"
                  stroke={lf.vein}
                  strokeWidth="2.4"
                  strokeLinecap="round"
                />
              </svg>
            </div>
          ))}
        </div>
      )}
    </>
  );
});

export const TransientFeedbackBadges = React.memo(function TransientFeedbackBadges({
  playMode,
}: {
  playMode: 'caramelo' | 'moto';
}) {
  const { tr } = useI18n();
  const {
    soulLiberatedBadge,
    dodgeFeedbackBadge,
    biteFeedbackBadge,
    powerHudNotice,
  } = useTransientFxState();

  return (
    <>
      {soulLiberatedBadge !== null && (
        <div
          key={`msg-soul-${soulLiberatedBadge}`}
          className="px-4 py-1 rounded-full bg-gradient-to-r from-[#38bdf8] via-[#2563eb] to-[#0284c7] border-[2.5px] border-[#fef08a] outline outline-[2.5px] outline-[#1f0901] shadow-[0_4px_0_#1f0901,0_0_20px_rgba(56,189,248,0.65)] flex items-center gap-1.5 animate-fade-in"
        >
          <span className="text-xs sm:text-sm">🕊️</span>
          <span
            className="font-fun font-black text-[10.5px] sm:text-xs text-[#fef08a] uppercase tracking-wider whitespace-nowrap"
            style={{
              paintOrder: 'stroke fill',
              WebkitTextStroke: '2.2px #1f0901',
            }}
          >
            {tr('ALMA LIBERTADA • SUBIU AO CÉU!')}
          </span>
        </div>
      )}

      {playMode === 'moto' && dodgeFeedbackBadge !== null && (
        <div
          key={`msg-dodge-${dodgeFeedbackBadge}`}
          className="inline-flex items-center gap-1.5 bg-gradient-to-r from-[#38bdf8] via-[#0284c7] to-[#2563eb] text-[#fef08a] px-3.5 py-1 rounded-full border-[2.5px] border-[#1f0901] font-fun font-black text-[11px] sm:text-xs uppercase tracking-wider shadow-[0_3.5px_0_#1e3a8a] animate-fade-in"
        >
          <span>{tr('⚡ ESQUIVA PERFEITA! +120 PTS!')}</span>
        </div>
      )}

      {playMode === 'caramelo' && biteFeedbackBadge && (
        <div
          key={`msg-bite-${biteFeedbackBadge.id}`}
          className={`inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full border-[2.5px] border-[#1f0901] font-fun font-black text-[11px] sm:text-xs uppercase tracking-wider animate-fade-in ${
            biteFeedbackBadge.tone === 'perfect'
              ? 'bg-gradient-to-r from-[#38bdf8] via-[#2563eb] to-[#1d4ed8] text-[#fef08a] shadow-[0_3.5px_0_#1e3a8a]'
              : biteFeedbackBadge.tone === 'good'
              ? 'bg-gradient-to-r from-[#fde047] via-[#f59e0b] to-[#f97316] text-[#1f0901] shadow-[0_3.5px_0_#78350f]'
              : biteFeedbackBadge.tone === 'weak'
              ? 'bg-gradient-to-r from-[#fb923c] to-[#ea580c] text-white shadow-[0_3.5px_0_#7c2d12]'
              : 'bg-gradient-to-r from-[#ef4444] to-[#b91c1c] text-[#fef08a] shadow-[0_3.5px_0_#450a0a]'
          }`}
        >
          <span>{tr(biteFeedbackBadge.text)}</span>
        </div>
      )}

      {powerHudNotice && (
        <div
          key={`msg-pwr-${powerHudNotice.id}`}
          className={`inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full border-[2.5px] border-[#1f0901] font-fun font-black text-[11px] sm:text-xs uppercase tracking-wider animate-fade-in ${
            powerHudNotice.tone === 'warn'
              ? 'bg-gradient-to-r from-[#fef08a] to-[#f97316] text-[#1f0901] shadow-[0_3.5px_0_#7c2d12]'
              : 'bg-gradient-to-r from-[#38bdf8] via-[#2563eb] to-[#16a34a] text-[#fef08a] shadow-[0_3.5px_0_#1f0901]'
          }`}
        >
          <span
            style={
              powerHudNotice.tone === 'info'
                ? {
                    paintOrder: 'stroke fill',
                    WebkitTextStroke: '2.2px #1f0901',
                  }
                : undefined
            }
          >
            {powerHudNotice.tone === 'info' ? '⚡ ' : '⚠️ '}{tr(powerHudNotice.text)}
          </span>
        </div>
      )}
    </>
  );
});
