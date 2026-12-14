import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useI18n } from '../../i18n';

type CornerMagnetPhase = 'hidden' | 'waiting-dock' | 'active' | 'vanishing';

interface MagnetBuffHudOverlayProps {
  phase: string;
  magnetActive?: boolean;
  magnetTimeLeft?: number;
  magnetTimeRatio?: number;
  magnetPickupNonce?: number;
}

/**
 * Ícone SVG vetorial estilo cartoon 3D do Ímã em U com faíscas magnéticas.
 */
function CartoonMagnetSvg({ className = 'w-6 h-6' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id="magnetRedGrad" x1="10" y1="8" x2="54" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#ff6b6b" />
          <stop offset="45%" stopColor="#ef4444" />
          <stop offset="100%" stopColor="#991b1b" />
        </linearGradient>
        <linearGradient id="magnetTipGrad" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="60%" stopColor="#cbd5e1" />
          <stop offset="100%" stopColor="#64748b" />
        </linearGradient>
      </defs>

      {/* Corpo em U com contorno cartoon */}
      <path
        d="M14 14V34C14 43.9411 22.0589 52 32 52C41.9411 52 50 43.9411 50 34V14H39V34C39 37.866 35.866 41 32 41C28.134 41 25 37.866 25 34V14H14Z"
        fill="url(#magnetRedGrad)"
        stroke="#09090b"
        strokeWidth="3.5"
        strokeLinejoin="round"
      />

      {/* Brilho interno vermelho */}
      <path
        d="M18.5 28V34C18.5 41.4558 24.5442 47.5 32 47.5C34.5 47.5 36.8 46.8 38.8 45.6"
        stroke="#fecaca"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeOpacity="0.65"
      />

      {/* Pontas metálicas (Norte / Sul) */}
      <rect
        x="13.5"
        y="11.5"
        width="12"
        height="11.5"
        rx="2.5"
        fill="url(#magnetTipGrad)"
        stroke="#09090b"
        strokeWidth="3"
      />
      <rect
        x="38.5"
        y="11.5"
        width="12"
        height="11.5"
        rx="2.5"
        fill="url(#magnetTipGrad)"
        stroke="#09090b"
        strokeWidth="3"
      />

      {/* Faíscas elétricas amarelas e cianas nas pontas */}
      <path
        d="M8 10L12.5 13M7 18L11.5 17.5M56 10L51.5 13M57 18L52.5 17.5"
        stroke="#fde047"
        strokeWidth="2.6"
        strokeLinecap="round"
      />
      <path
        d="M27.5 7.5L32 12L36.5 7.5"
        stroke="#38bdf8"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="32" cy="5.5" r="2.2" fill="#fde047" stroke="#09090b" strokeWidth="1.2" />
    </svg>
  );
}

/**
 * Gerencia o efeito cinematográfico central de coleta do Ímã (girando na tela e voando para o canto)
 * e o badge animado fixado no HUD superior enquanto o poder dura, desaparecendo suavemente no fim.
 */
export function MagnetBuffHudOverlay({
  phase,
  magnetActive,
  magnetTimeLeft,
  magnetTimeRatio,
  magnetPickupNonce,
}: MagnetBuffHudOverlayProps) {
  const { tr } = useI18n();
  const [cornerPhase, setCornerPhase] = useState<CornerMagnetPhase>('hidden');
  const [cinematicSeq, setCinematicSeq] = useState(0);
  const [lockAnimKey, setLockAnimKey] = useState(0);

  const cornerBadgeRef = useRef<HTMLDivElement | null>(null);
  const flyMagnetRef = useRef<HTMLDivElement | null>(null);
  const lastPickupNonceRef = useRef(0);
  const prevActiveRef = useRef(false);
  const dockTimerRef = useRef<number | null>(null);
  const flyCleanupTimerRef = useRef<number | null>(null);
  const vanishTimerRef = useRef<number | null>(null);

  const clearAllTimers = () => {
    if (dockTimerRef.current !== null) {
      window.clearTimeout(dockTimerRef.current);
      dockTimerRef.current = null;
    }
    if (flyCleanupTimerRef.current !== null) {
      window.clearTimeout(flyCleanupTimerRef.current);
      flyCleanupTimerRef.current = null;
    }
    if (vanishTimerRef.current !== null) {
      window.clearTimeout(vanishTimerRef.current);
      vanishTimerRef.current = null;
    }
  };

  // Reseta estado completamente ao sair da partida ou quando nonce volta a 0
  useEffect(() => {
    if (phase !== 'playing') {
      clearAllTimers();
      lastPickupNonceRef.current = magnetPickupNonce ?? 0;
      prevActiveRef.current = Boolean(magnetActive);
      setCornerPhase('hidden');
      setCinematicSeq(0);
    }
  }, [phase, magnetPickupNonce, magnetActive]);

  // Limpa timers ao desmontar
  useEffect(() => () => clearAllTimers(), []);

  // Dispara sequência cinematográfica quando um novo ímã é coletado
  useEffect(() => {
    const nonce = magnetPickupNonce ?? 0;
    if (nonce === 0) {
      lastPickupNonceRef.current = 0;
      return;
    }
    if (phase !== 'playing') {
      lastPickupNonceRef.current = nonce;
      return;
    }
    if (nonce !== lastPickupNonceRef.current) {
      lastPickupNonceRef.current = nonce;
      clearAllTimers();

      setCinematicSeq((prev) => prev + 1);
      setCornerPhase('waiting-dock');

      dockTimerRef.current = window.setTimeout(() => {
        setLockAnimKey((k) => k + 1);
        setCornerPhase('active');
        dockTimerRef.current = null;
      }, 900);

      flyCleanupTimerRef.current = window.setTimeout(() => {
        setCinematicSeq(0);
        flyCleanupTimerRef.current = null;
      }, 1150);
    }
  }, [magnetPickupNonce, phase]);

  // Sincroniza estado ativo e transição suave ao terminar o tempo do ímã
  useEffect(() => {
    const isActive = Boolean(magnetActive);
    const wasActive = prevActiveRef.current;
    prevActiveRef.current = isActive;

    if (phase !== 'playing') return;

    // Aguarda o voo cinematográfico chegar ao canto antes de fixar o badge
    if (dockTimerRef.current !== null && isActive) {
      return;
    }

    if (isActive && cornerPhase === 'hidden') {
      setLockAnimKey((k) => k + 1);
      setCornerPhase('active');
      return;
    }

    if (isActive && cornerPhase === 'vanishing') {
      if (vanishTimerRef.current !== null) {
        window.clearTimeout(vanishTimerRef.current);
        vanishTimerRef.current = null;
      }
      setCornerPhase('active');
      return;
    }

    if (!isActive && wasActive && (cornerPhase === 'active' || cornerPhase === 'waiting-dock')) {
      if (dockTimerRef.current !== null) {
        window.clearTimeout(dockTimerRef.current);
        dockTimerRef.current = null;
      }
      setCornerPhase('vanishing');
      vanishTimerRef.current = window.setTimeout(() => {
        setCornerPhase('hidden');
        vanishTimerRef.current = null;
      }, 420);
    }
  }, [magnetActive, phase, cornerPhase]);

  // Calcula o vetor exato do centro da tela até o badge no canto para encaixe perfeito em qualquer resolução
  useLayoutEffect(() => {
    if (cinematicSeq === 0 || !flyMagnetRef.current) return;
    let dx = -Math.round(window.innerWidth * 0.36);
    let dy = -Math.round(window.innerHeight * 0.34);
    if (cornerBadgeRef.current) {
      const rect = cornerBadgeRef.current.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        dx = Math.round(rect.left + rect.width / 2 - window.innerWidth / 2);
        dy = Math.round(rect.top + rect.height / 2 - window.innerHeight / 2);
      }
    }
    flyMagnetRef.current.style.setProperty('--magnet-dx', `${dx}px`);
    flyMagnetRef.current.style.setProperty('--magnet-dy', `${dy}px`);
  }, [cinematicSeq, cornerPhase]);

  const showCornerBadge =
    phase === 'playing' && (cornerPhase !== 'hidden' || Boolean(magnetActive));

  const badgeAnimationClass =
    cornerPhase === 'waiting-dock'
      ? 'opacity-0 scale-75'
      : cornerPhase === 'vanishing'
        ? 'magnet-corner-vanish'
        : 'magnet-corner-lockin';

  const secondsLeft = Math.max(1, Math.ceil(magnetTimeLeft ?? 0));
  const clampedRatio = Math.max(0, Math.min(1, magnetTimeRatio ?? 0));
  const consumedPct = Math.round((1 - clampedRatio) * 1000) / 10;

  return (
    <>
      {showCornerBadge && (
        <div
          key={`corner-magnet-${lockAnimKey}`}
          ref={cornerBadgeRef}
          className={`relative inline-flex flex-col items-center pointer-events-none select-none ${badgeAnimationClass}`}
          title={`${tr('Ímã ativo')} (${secondsLeft}s)`}
        >
          {/* Apenas o ícone cartoon do ímã sem fundo/moldura, flutuando com balanço suave e desaparecendo de cima para baixo */}
          <div className="relative w-10 h-10 sm:w-12 sm:h-12 cartoon-icon-float">
            {/* Silhueta fantasma discreta que indica o contorno sendo consumido pelo tempo */}
            <div className="absolute inset-0 opacity-20 grayscale contrast-125 pointer-events-none">
              <CartoonMagnetSvg className="w-full h-full" />
            </div>

            {/* Ícone colorido visível que vai sumindo gradualmente de cima para baixo */}
            <div
              className="absolute inset-0 transition-[clip-path] duration-100 ease-linear"
              style={{ clipPath: `inset(${consumedPct}% 0 0 0)` }}
            >
              <CartoonMagnetSvg className="w-full h-full" />
            </div>

            {/* Partículas discretas acompanhando o desgaste de cima para baixo */}
            {cornerPhase === 'active' && clampedRatio > 0.03 && clampedRatio < 0.99 && (
              <div
                className="absolute inset-x-1 pointer-events-none"
                style={{ top: `${Math.min(92, consumedPct)}%` }}
                aria-hidden="true"
              >
                <span className="magnet-consume-spark absolute left-1 w-1.5 h-1.5 rounded-full bg-[#7dd3fc] shadow-[0_0_6px_#38bdf8]" />
                <span
                  className="magnet-consume-spark absolute left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-[#fde047] shadow-[0_0_6px_#fde047]"
                  style={{ animationDelay: '0.24s' }}
                />
                <span
                  className="magnet-consume-spark absolute right-1 w-1 h-1 rounded-full bg-white shadow-[0_0_5px_#ffffff]"
                  style={{ animationDelay: '0.45s' }}
                />
              </div>
            )}
          </div>

          <span
            className="font-mono font-black text-[10px] sm:text-[11px] text-[#fde047] leading-none -mt-0.5"
            style={{
              paintOrder: 'stroke fill',
              WebkitTextStroke: '2.4px #09090b',
              textShadow: '0 1.5px 0 #09090b',
            }}
          >
            {secondsLeft}s
          </span>
        </div>
      )}

      {phase === 'playing' &&
        cinematicSeq > 0 &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            key={`magnet-cinematic-${cinematicSeq}`}
            className="fixed inset-0 pointer-events-none z-[120] overflow-hidden select-none"
          >
            {/* Ondas de choque magnéticas no centro da tela */}
            <div
              className="magnet-burst-ring fixed left-1/2 top-1/2 w-44 h-44 rounded-full border-4 border-dashed border-[#38bdf8]/90 shadow-[0_0_40px_rgba(56,189,248,0.85)]"
            />
            <div
              className="magnet-burst-ring fixed left-1/2 top-1/2 w-32 h-32 rounded-full border-[5px] border-[#fde047]/90 shadow-[0_0_32px_rgba(253,224,71,0.9)]"
              style={{ animationDelay: '70ms' }}
            />

            {/* Banner estilo cartoon avisando da ativação */}
            <div className="magnet-banner-pop fixed left-1/2 top-[calc(50%+72px)] flex flex-col items-center gap-0.5 px-5 py-2 rounded-2xl bg-gradient-to-r from-[#0c4a6e]/95 via-[#0284c7]/95 to-[#b91c1c]/95 border-2 border-[#fde047] shadow-[0_6px_0_#09090b,0_0_28px_rgba(56,189,248,0.75)]">
              <span
                className="font-fun font-black text-base sm:text-xl text-[#fde047] uppercase tracking-wider"
                style={{ textShadow: '0 2px 0 #09090b' }}
              >
                {tr('ÍMÃ TURBO ATIVADO!')}
              </span>
              <span className="font-fun font-bold text-[10px] sm:text-xs text-white uppercase tracking-widest">
                {tr('Sugando todas as moedas da pista!')}
              </span>
            </div>

            {/* Ímã 3D Cartoon gigante girando no centro e voando para o canto */}
            <div
              ref={flyMagnetRef}
              className="magnet-cinematic-fly fixed left-1/2 top-1/2 flex items-center justify-center w-32 h-32 rounded-full"
              style={{
                background:
                  'radial-gradient(circle, rgba(56,189,248,0.42) 0%, rgba(14,165,233,0.16) 52%, transparent 72%)',
              }}
            >
              <CartoonMagnetSvg className="w-24 h-24" />
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
