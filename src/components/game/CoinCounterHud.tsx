import React, { useEffect, useRef, useState } from 'react';
import { useI18n } from '../../i18n';

interface CoinBillsSummary {
  n10: number;
  n50: number;
  n100: number;
  n200: number;
}

interface CoinCounterHudProps {
  amount: number;
  cashPopActive?: boolean;
  lastCashDenom?: number | null;
  runBills?: CoinBillsSummary;
  showBillBreakdown?: boolean;
  isInfiniteDifficulty?: boolean;
}

/**
 * Painel minimalista e moderno de moedas sem fundos ou molduras:
 * exibe apenas o ícone cartoon da moeda flutuando com balanço sutil e o número animado em contagem crescente à frente.
 */
export const CoinCounterHud: React.FC<CoinCounterHudProps> = ({
  amount,
  cashPopActive = false,
  lastCashDenom = null,
}) => {
  const { intlLocale, tr } = useI18n();
  const [displayAmount, setDisplayAmount] = useState(amount);
  const [sparkleNonce, setSparkleNonce] = useState(0);
  const displayRef = useRef(amount);
  const prevTargetRef = useRef(amount);
  const countSpanRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    const prevTarget = prevTargetRef.current;
    prevTargetRef.current = amount;

    if (amount <= displayRef.current) {
      displayRef.current = amount;
      setDisplayAmount(amount);
      if (countSpanRef.current) {
        countSpanRef.current.textContent = amount.toLocaleString(intlLocale);
      }
      return;
    }

    if (amount > prevTarget) {
      setSparkleNonce((n) => n + 1);
    }

    const startVal = displayRef.current;
    const diff = amount - startVal;
    const durationMs = Math.min(520, Math.max(220, 180 + Math.log10(diff + 1) * 140));
    const startTime = performance.now();
    let rafId = 0;

    const tick = (now: number) => {
      const progress = Math.min(1, (now - startTime) / durationMs);
      const eased = 1 - Math.pow(1 - progress, 3);
      const current = Math.round(startVal + diff * eased);
      displayRef.current = current;
      if (countSpanRef.current) {
        countSpanRef.current.textContent = current.toLocaleString(intlLocale);
      }
      if (progress < 1) {
        rafId = requestAnimationFrame(tick);
      } else {
        displayRef.current = amount;
        setDisplayAmount(amount);
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [amount, intlLocale]);

  const isGlowing = cashPopActive || displayAmount < amount;

  return (
    <div
      className="flex flex-col items-end gap-1 pointer-events-none select-none"
      style={{ contain: 'layout style' }}
      title={tr('Moedas coletadas nesta partida')}
    >
      <div
        className={`relative flex items-center gap-1.5 sm:gap-2 transition-transform duration-200 will-change-transform ${
          isGlowing ? '-translate-y-0.5 scale-[1.06]' : 'translate-y-0 scale-100'
        }`}
      >
        {/* Ícone cartoon puro da moeda sem moldura/fundo */}
        <div className="relative flex-shrink-0">
          <span
            aria-hidden="true"
            className={`absolute -inset-1.5 rounded-full bg-amber-300/45 pointer-events-none transition-opacity duration-200 ${
              isGlowing ? 'opacity-100' : 'opacity-0'
            }`}
          />
          <div
            className={`absolute -inset-1 pointer-events-none will-change-transform ${
              sparkleNonce > 0 && isGlowing
                ? sparkleNonce % 2 === 0
                  ? 'coin-sparkle-a'
                  : 'coin-sparkle-b'
                : 'opacity-0 invisible'
            }`}
            aria-hidden="true"
          >
            <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-[#fef08a]" />
            <span className="absolute bottom-0 -left-0.5 w-1.5 h-1.5 rounded-full bg-white" />
          </div>
          <img
            src="/images/coins/coin_50.png"
            alt={tr('Moedas')}
            className="w-9 h-9 sm:w-11 sm:h-11 object-contain cartoon-icon-float will-change-transform"
            draggable={false}
          />
        </div>

        {/* Número na frente do ícone com contorno cartoon limpo para leitura em PC e mobile */}
        <div className="flex items-baseline gap-1">
          <span
            ref={countSpanRef}
            className={`font-fun font-black text-xl sm:text-[26px] leading-none tracking-tight tabular-nums ${
              isGlowing ? 'text-[#fef08a]' : 'text-white'
            }`}
            style={{
              paintOrder: 'stroke fill',
              WebkitTextStroke: '3.8px #09090b',
              textShadow: '0 2.5px 0 #09090b',
            }}
          >
            {displayAmount.toLocaleString(intlLocale)}
          </span>
          <span
            className={`font-fun font-black text-xs sm:text-sm text-[#fde047] leading-none will-change-transform ${
              cashPopActive && lastCashDenom && sparkleNonce > 0
                ? sparkleNonce % 2 === 0
                  ? 'coin-sparkle-a'
                  : 'coin-sparkle-b'
                : 'opacity-0 invisible'
            }`}
            style={{
              paintOrder: 'stroke fill',
              WebkitTextStroke: '2.4px #451a03',
            }}
            aria-hidden={!cashPopActive || !lastCashDenom}
          >
            {lastCashDenom ? `+${lastCashDenom}` : ''}
          </span>
        </div>
      </div>
    </div>
  );
};
