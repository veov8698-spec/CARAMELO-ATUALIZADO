import React, { useEffect, useState } from 'react';
import { markDragTutorialSeen } from '../../game/controlScheme';
import { useI18n } from '../../i18n';

interface DragTutorialOverlayProps {
  onComplete: () => void;
}

const TUTORIAL_DURATION_MS = 5800;

export const DragTutorialOverlay: React.FC<DragTutorialOverlayProps> = ({ onComplete }) => {
  const { tr } = useI18n();
  const [stepIndex, setStepIndex] = useState<0 | 1 | 2 | 3>(0);

  useEffect(() => {
    markDragTutorialSeen();
    const tLeft = window.setTimeout(() => setStepIndex(1), 650);
    const tRight = window.setTimeout(() => setStepIndex(2), 1950);
    const tUp = window.setTimeout(() => setStepIndex(3), 3400);
    const tDone = window.setTimeout(() => onComplete(), TUTORIAL_DURATION_MS);
    return () => {
      window.clearTimeout(tLeft);
      window.clearTimeout(tRight);
      window.clearTimeout(tUp);
      window.clearTimeout(tDone);
    };
  }, [onComplete]);

  const hintLabel =
    stepIndex === 0
      ? tr('Segure e deslize')
      : stepIndex === 1
      ? tr('← Esquerda')
      : stepIndex === 2
      ? tr('Direita →')
      : tr('↑ Pular • Pode jogar!');

  return (
    <div
      data-testid="drag-tutorial-overlay"
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 bottom-[84px] sm:bottom-[100px] z-20 flex flex-col items-center justify-end select-none"
    >
      <style>{`
        @keyframes crDragStageFade {
          0% { opacity: 0; transform: translateY(10px) scale(0.95); }
          10% { opacity: 1; transform: translateY(0) scale(1); }
          88% { opacity: 1; transform: translateY(0) scale(1); }
          100% { opacity: 0; transform: translateY(-6px) scale(0.97); }
        }
        @keyframes crDragFingerMotion {
          0% { opacity: 0; transform: translate3d(0px, 8px, 0) scale(1.12); }
          11% { opacity: 1; transform: translate3d(0px, 0px, 0) scale(0.94); }
          32% { opacity: 1; transform: translate3d(-74px, 0px, 0) scale(0.92); }
          58% { opacity: 1; transform: translate3d(74px, 0px, 0) scale(0.92); }
          70% { opacity: 1; transform: translate3d(0px, 0px, 0) scale(0.94); }
          84% { opacity: 1; transform: translate3d(0px, -54px, 0) scale(0.92); }
          92% { opacity: 0.9; transform: translate3d(0px, -54px, 0) scale(1.04); }
          100% { opacity: 0; transform: translate3d(0px, -54px, 0) scale(1.08); }
        }
        @keyframes crDragTouchPulse {
          0%, 100% { transform: scale(0.85); opacity: 0.45; }
          50% { transform: scale(1.18); opacity: 0.9; }
        }
        @keyframes crDragArrowL {
          0%, 10% { opacity: 0.25; transform: translateX(0); }
          20%, 34% { opacity: 1; transform: translateX(-6px) scale(1.1); }
          44%, 100% { opacity: 0.25; transform: translateX(0); }
        }
        @keyframes crDragArrowR {
          0%, 38% { opacity: 0.25; transform: translateX(0); }
          48%, 62% { opacity: 1; transform: translateX(6px) scale(1.1); }
          72%, 100% { opacity: 0.25; transform: translateX(0); }
        }
        @keyframes crDragArrowU {
          0%, 66% { opacity: 0.25; transform: translateY(0); }
          76%, 88% { opacity: 1; transform: translateY(-6px) scale(1.1); }
          96%, 100% { opacity: 0.25; transform: translateY(0); }
        }
      `}</style>

      <div
        className="relative w-[224px] h-[116px] flex flex-col items-center justify-end"
        style={{ animation: `crDragStageFade ${TUTORIAL_DURATION_MS}ms ease-in-out forwards` }}
      >
        {/* Seta discreta CIMA (Salto) */}
        <svg
          viewBox="0 0 28 28"
          className="absolute top-0 w-6 h-6 drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]"
          style={{ animation: `crDragArrowU ${TUTORIAL_DURATION_MS}ms ease-in-out forwards` }}
        >
          <path
            d="M14 21 L14 7 M8 13 L14 6 L20 13"
            fill="none"
            stroke="#1f0901"
            strokeWidth="5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M14 21 L14 7 M8 13 L14 6 L20 13"
            fill="none"
            stroke="#fde047"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>

        {/* Trilha horizontal + setas ESQUERDA / DIREITA */}
        <div className="relative w-[196px] h-[54px] flex items-center justify-between px-1.5 mb-1">
          <div className="absolute inset-x-7 top-1/2 -translate-y-1/2 h-[3px] rounded-full bg-gradient-to-r from-amber-300/20 via-[#fde047]/65 to-amber-300/20 shadow-[0_0_8px_rgba(251,191,36,0.45)]" />

          <svg
            viewBox="0 0 28 28"
            className="relative z-10 w-6 h-6 drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]"
            style={{ animation: `crDragArrowL ${TUTORIAL_DURATION_MS}ms ease-in-out forwards` }}
          >
            <path
              d="M20 14 L8 14 M13 8 L7 14 L13 20"
              fill="none"
              stroke="#1f0901"
              strokeWidth="5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M20 14 L8 14 M13 8 L7 14 L13 20"
              fill="none"
              stroke="#fde047"
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>

          <svg
            viewBox="0 0 28 28"
            className="relative z-10 w-6 h-6 drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]"
            style={{ animation: `crDragArrowR ${TUTORIAL_DURATION_MS}ms ease-in-out forwards` }}
          >
            <path
              d="M8 14 L20 14 M15 8 L21 14 L15 20"
              fill="none"
              stroke="#1f0901"
              strokeWidth="5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d="M8 14 L20 14 M15 8 L21 14 L15 20"
              fill="none"
              stroke="#fde047"
              strokeWidth="2.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>

          {/* Digital Animada tocando e deslizando continuamente */}
          <div
            className="absolute left-1/2 top-1/2 -ml-6 -mt-6 w-12 h-12 flex items-center justify-center z-20"
            style={{ animation: `crDragFingerMotion ${TUTORIAL_DURATION_MS}ms cubic-bezier(0.4,0,0.2,1) forwards` }}
          >
            <div
              className="absolute inset-0 rounded-full bg-amber-400/30 border-2 border-[#fde047] shadow-[0_0_18px_rgba(251,191,36,0.85)]"
              style={{ animation: 'crDragTouchPulse 1.05s ease-in-out infinite' }}
            />
            <svg viewBox="0 0 48 48" className="relative w-8 h-8 drop-shadow-[0_2px_4px_rgba(0,0,0,0.9)]">
              <circle cx="24" cy="24" r="19" fill="#451a03" fillOpacity="0.88" stroke="#fde047" strokeWidth="2.4" />
              {/* Arcos estilizados de impressão digital */}
              <path
                d="M15 27 C15 18.5, 33 18.5, 33 27"
                fill="none"
                stroke="#fef08a"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              <path
                d="M18 29 C18 21.5, 30 21.5, 30 29 C30 32.5, 27 34.5, 24 35.5"
                fill="none"
                stroke="#fbbf24"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              <path
                d="M21 30.5 C21 25, 27 25, 27 30.5 C27 32.5, 25.6 33.5, 23.5 33.8"
                fill="none"
                stroke="#fef08a"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              <path
                d="M13 24 C13.5 14.5, 34.5 14.5, 35 24"
                fill="none"
                stroke="#f59e0b"
                strokeWidth="2"
                strokeLinecap="round"
              />
              <path
                d="M24 27.5 L24 31.2"
                fill="none"
                stroke="#ffffff"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
            </svg>
          </div>
        </div>

        {/* Rótulo ultracompacto acompanhando a etapa sem bloquear tela */}
        <div className="px-3 py-1 rounded-full bg-[#271004]/90 border-[1.5px] border-[#fbbf24]/85 text-[10.5px] font-fun font-black uppercase tracking-wider text-[#fef08a] shadow-[0_4px_12px_rgba(0,0,0,0.75)] cartoon-text-outline whitespace-nowrap">
          {hintLabel}
        </div>
      </div>
    </div>
  );
};
