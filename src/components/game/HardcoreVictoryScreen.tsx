import React, { useEffect, useState } from 'react';
import {
  Award,
  Flame,
  Ghost,
  Home,
  RotateCcw,
  Sparkles,
  Star,
  Trophy,
} from 'lucide-react';
import { type HudSnapshot } from '../RunnerCanvas';
import { ShareablePhotoHero } from './ShareablePhotoHero';
import { useI18n } from '../../i18n';

interface HardcoreVictoryStarSummary {
  stars: number;
  difficulty?: string;
  isVictory?: boolean;
}

interface HardcoreVictoryScreenProps {
  finalSummary: HudSnapshot;
  earnedTotalCoins: number;
  starSummary: HardcoreVictoryStarSummary | null;
  heroImageUrl?: string | null;
  onZoomImage?: (url: string) => void;
  onShareWhatsApp: () => void;
  onShareInstagram: () => void;
  onDownloadImage: () => void;
  onNativeShare: () => void;
  onViewRecords: () => void;
  onRestart: () => void;
  onOpenRanking: () => void;
  onOpenGarage: () => void;
  onGoMenu: () => void;
  formatDuration: (sec?: number) => string;
}

const SPARKLE_SEEDS = [
  { left: '8%', delay: '0s', dur: '3.2s', size: 10 },
  { left: '19%', delay: '0.6s', dur: '2.9s', size: 8 },
  { left: '33%', delay: '1.1s', dur: '3.4s', size: 12 },
  { left: '52%', delay: '0.3s', dur: '2.8s', size: 9 },
  { left: '68%', delay: '0.9s', dur: '3.1s', size: 11 },
  { left: '81%', delay: '0.2s', dur: '3.3s', size: 9 },
  { left: '91%', delay: '0.7s', dur: '2.7s', size: 10 },
];

export const HardcoreVictoryScreen: React.FC<HardcoreVictoryScreenProps> = ({
  finalSummary,
  earnedTotalCoins,
  starSummary,
  heroImageUrl,
  onZoomImage,
  onShareWhatsApp,
  onShareInstagram,
  onDownloadImage,
  onNativeShare,
  onViewRecords,
  onRestart,
  onOpenRanking,
  onOpenGarage,
  onGoMenu,
  formatDuration,
}) => {
  const { intlLocale, tr } = useI18n();
  const targetSouls = Math.max(0, Math.round(finalSummary.soulsSaved ?? finalSummary.pizzasDelivered ?? 80));
  const [displayedSouls, setDisplayedSouls] = useState<number>(0);
  const [countComplete, setCountComplete] = useState<boolean>(targetSouls === 0);

  useEffect(() => {
    if (targetSouls <= 0) {
      setDisplayedSouls(0);
      setCountComplete(true);
      return;
    }
    let rafId = 0;
    const durationMs = 2100;
    const startTs = performance.now();

    const tickCount = (now: number) => {
      const elapsed = now - startTs;
      const t = Math.min(1, elapsed / durationMs);
      // Curva cúbica suave desacelerando elegantemente nos últimos números
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplayedSouls(Math.round(eased * targetSouls));
      if (t < 1) {
        rafId = requestAnimationFrame(tickCount);
      } else {
        setDisplayedSouls(targetSouls);
        setCountComplete(true);
      }
    };

    const delayTimer = window.setTimeout(() => {
      rafId = requestAnimationFrame(tickCount);
    }, 240);

    return () => {
      window.clearTimeout(delayTimer);
      if (rafId) cancelAnimationFrame(rafId);
    };
  }, [targetSouls]);

  return (
    <div
      data-testid="hardcore-victory-screen"
      className="max-w-xl w-full my-auto flex flex-col items-center gap-2.5"
      style={{ animation: 'recordsRiseIn 0.55s cubic-bezier(0.22, 1, 0.36, 1) forwards' }}
    >
      {/* FOTO ISOLADA EM CIMA FORA DO PAINEL COM MOLDURA + BOTÕES DE COMPARTILHAR EMBAIXO */}
      <ShareablePhotoHero
        imageUrl={heroImageUrl}
        alt={tr('Vitória Épica Modo Hardcore')}
        theme="inferno"
        badgeText={tr('🔥 INFERNO SELADO • COMPARTILHAR')}
        onZoomImage={onZoomImage}
        onShareWhatsApp={onShareWhatsApp}
        onShareInstagram={onShareInstagram}
        onDownloadImage={onDownloadImage}
        onNativeShare={onNativeShare}
      />

      {/* PAINEL INFERIOR ORGANIZADO COM INFORMAÇÕES E AÇÕES */}
      <div className="w-full p-3.5 sm:p-5 rounded-[28px] bg-gradient-to-b from-[#230e06]/98 via-[#160b07]/98 to-[#090d16]/98 border-[3px] border-[#fbbf24] relative shadow-[0_24px_70px_rgba(0,0,0,0.92)] overflow-hidden flex flex-col gap-3">
      <style>{`
        @keyframes hcSoulFloat {
          0% { opacity: 0; transform: translateY(14px) scale(0.75); }
          30% { opacity: 0.72; }
          100% { opacity: 0; transform: translateY(-34px) scale(1.1); }
        }
        @keyframes hcHaloPulse {
          0%, 100% { transform: scale(1); opacity: 0.75; }
          50% { transform: scale(1.08); opacity: 1; }
        }
      `}</style>

      {/* Partículas celestes sutis de iluminação de fundo */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <div
          style={{ animation: 'hcHaloPulse 3.6s ease-in-out infinite' }}
          className="absolute -top-20 left-1/2 -translate-x-1/2 w-80 h-52 rounded-full bg-gradient-to-b from-amber-300/25 via-orange-500/12 to-transparent blur-2xl"
        />
        {SPARKLE_SEEDS.map((sp, idx) => (
          <Sparkles
            key={idx}
            className="absolute bottom-4 text-amber-200/75"
            style={{
              left: sp.left,
              width: `${sp.size}px`,
              height: `${sp.size}px`,
              animation: `hcSoulFloat ${sp.dur} ease-out ${sp.delay} infinite`,
            }}
          />
        ))}
      </div>

      {/* Cabeçalho Portal Selado */}
      <div className="relative z-10 flex flex-col items-center text-center gap-1.5">
        <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-gradient-to-r from-red-700/90 via-amber-600/90 to-red-700/90 border-2 border-amber-200/90 shadow-lg">
          <Flame className="w-3.5 h-3.5 text-yellow-200 fill-yellow-300" />
          <span className="text-[10px] sm:text-xs font-black uppercase tracking-widest text-yellow-100">
            {tr('Modo Hardcore Concluído • Jornada Épica')}
          </span>
        </div>

        <h2
          className="font-fun font-black text-3xl sm:text-5xl uppercase tracking-tight leading-none text-[#fde047]"
          style={{
            paintOrder: 'stroke fill',
            WebkitTextStroke: '6px #1b0904',
            textShadow: '0 6px 0 #7c2d12, 0 12px 24px rgba(0,0,0,0.85)',
          }}
        >
          {tr('O INFERNO FOI SELADO!')}
        </h2>

        <p className="text-[11px] sm:text-xs font-bold text-amber-100/90 max-w-md leading-snug">
          {tr('Você atravessou a chuva de meteoros, fechou o portal abissal e alcançou a luz redentora na praia!')}
        </p>
      </div>

      {/* Contador Principal Animado de Almas Salvas */}
      <div className="relative z-10 rounded-2xl bg-gradient-to-r from-[#0e1b2c]/95 via-[#17283f]/95 to-[#0e1b2c]/95 border-[2.5px] border-sky-300/75 p-3 sm:p-4 shadow-[0_10px_28px_rgba(14,165,233,0.22)] flex flex-col items-center text-center">
        <div className="inline-flex items-center gap-1.5 text-[10px] sm:text-xs font-black uppercase tracking-widest text-sky-200">
          <Ghost className="w-4 h-4 text-sky-300" />
          <span>{tr('Total de Almas Salvas')}</span>
        </div>

        <div className="flex items-baseline justify-center gap-2 mt-1">
          <span
            data-testid="hardcore-souls-counter"
            className={`font-fun font-black text-5xl sm:text-6xl leading-none font-mono transition-transform duration-300 ${
              countComplete ? 'scale-105 text-[#fef08a]' : 'text-white'
            }`}
            style={{
              paintOrder: 'stroke fill',
              WebkitTextStroke: '5px #0c192c',
              textShadow: '0 4px 16px rgba(56,189,248,0.65)',
            }}
          >
            {displayedSouls}
          </span>
          <span className="text-xs sm:text-sm font-black uppercase text-sky-200/90">
            {tr('almas')}
          </span>
        </div>

        {countComplete && (
          <div className="mt-1.5 inline-flex items-center gap-1 text-[10px] font-black uppercase tracking-wider text-emerald-300 animate-fade-in">
            <Sparkles className="w-3.5 h-3.5" />
            <span>{tr('Missão Extrema 100% Cumprida')}</span>
          </div>
        )}
      </div>

      {/* Desbloqueios Exclusivos + Métricas da Jornada */}
      <div className="relative z-10 rounded-xl bg-gradient-to-r from-emerald-950/85 via-emerald-900/75 to-emerald-950/85 border border-emerald-400/60 px-3 py-2 flex items-center justify-center gap-2 text-center">
        <span className="text-[10.5px] sm:text-xs font-black uppercase tracking-wide text-emerald-200">
          {tr('🏆 Caramelo do Mau, Brasa Negra & Modo Infinito Liberados!')}
        </span>
      </div>

      <div className="relative z-10 grid grid-cols-4 gap-1.5 sm:gap-2">
        <div className="cartoon-wood-plank p-2 rounded-xl text-center">
          <span className="text-[9px] font-black uppercase text-amber-200/80 block">{tr('Pontos')}</span>
          <span className="text-sm sm:text-base font-black font-mono text-[#fef08a]">
            {Math.floor(finalSummary.score).toLocaleString(intlLocale)}
          </span>
        </div>
        <div className="cartoon-wood-plank p-2 rounded-xl text-center">
          <span className="text-[9px] font-black uppercase text-amber-200/80 block">{tr('Distância')}</span>
          <span className="text-sm sm:text-base font-black font-mono text-cyan-300">
            {Math.floor(finalSummary.distance)}m
          </span>
        </div>
        <div className="cartoon-wood-plank p-2 rounded-xl text-center">
          <span className="text-[9px] font-black uppercase text-amber-200/80 block">{tr('Tempo')}</span>
          <span className="text-sm sm:text-base font-black font-mono text-white">
            {formatDuration(finalSummary.matchDurationSec)}
          </span>
        </div>
        <div className="cartoon-wood-plank p-2 rounded-xl text-center">
          <span className="text-[9px] font-black uppercase text-amber-200/80 block">OssoCoins</span>
          <span className="text-sm sm:text-base font-black font-mono text-amber-300">
            +{earnedTotalCoins.toLocaleString(intlLocale)}
          </span>
        </div>
      </div>

      {starSummary && (
        <div className="relative z-10 flex items-center justify-center gap-1.5 text-[11px] font-black uppercase text-amber-200">
          <Star className="w-4 h-4 text-yellow-300 fill-yellow-300" />
          <span>{tr('Avaliação da Jornada')}: {starSummary.stars}/10 {tr('Estrelas')}</span>
        </div>
      )}

      {/* Ações Principais */}
      <div className="relative z-10 flex items-center gap-2">
        <button
          type="button"
          onClick={onViewRecords}
          className="cartoon-btn-gold py-2.5 px-3.5 rounded-2xl font-black text-xs uppercase flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
        >
          <Trophy className="w-4 h-4" />
          <span>{tr('RECORDS')}</span>
        </button>

        <button
          type="button"
          onClick={onRestart}
          className="cartoon-btn-green flex-1 py-2.5 px-4 rounded-2xl font-black text-sm uppercase tracking-wider shadow-xl flex items-center justify-center gap-2 cursor-pointer hover:scale-[1.01] active:scale-95 transition-all"
        >
          <RotateCcw className="w-4 h-4 stroke-[3]" />
          <span>{tr('JOGAR NOVAMENTE')}</span>
        </button>
      </div>

      <div className="relative z-10 grid grid-cols-3 gap-2">
        <button
          type="button"
          onClick={onOpenRanking}
          className="cartoon-btn-gold py-2 px-2 rounded-xl font-black text-[10.5px] uppercase flex items-center justify-center gap-1 cursor-pointer active:scale-95"
        >
          <Trophy className="w-3.5 h-3.5 shrink-0" />
          <span>{tr('RANKING')}</span>
        </button>
        <button
          type="button"
          onClick={onOpenGarage}
          className="cartoon-btn-blue py-2 px-2 rounded-xl font-black text-[10.5px] uppercase flex items-center justify-center gap-1 cursor-pointer active:scale-95"
        >
          <Award className="w-3.5 h-3.5 shrink-0" />
          <span>{tr('GARAGEM')}</span>
        </button>
        <button
          type="button"
          onClick={onGoMenu}
          className="cartoon-btn-wood py-2 px-2 rounded-xl font-black text-[10.5px] uppercase flex items-center justify-center gap-1 cursor-pointer active:scale-95"
        >
          <Home className="w-3.5 h-3.5 text-[#fde047] shrink-0" />
          <span>{tr('MENU')}</span>
        </button>
      </div>
      </div>
    </div>
  );
};
