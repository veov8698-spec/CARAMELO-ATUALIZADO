import React from 'react';
import { GameplayControlScheme } from '../../game/controlScheme';
import type { PlayMode } from '../../services/carameloModelLoader';
import { SteelCornerBrackets } from '../common/CartoonWoodUI';
import { useI18n } from '../../i18n';

interface ControlSchemeModalProps {
  playMode: PlayMode;
  onSelect: (scheme: GameplayControlScheme) => void;
}

export const ControlSchemeModal: React.FC<ControlSchemeModalProps> = ({
  playMode,
  onSelect,
}) => {
  const { tr } = useI18n();
  const actionLabel = playMode === 'caramelo' ? tr('MORDER') : tr('ARREMESSAR PIZZA');

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-black/78 px-3 sm:px-4 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))] animate-fade-in overflow-y-auto overscroll-contain"
      role="dialog"
      aria-modal="true"
      aria-labelledby="control-scheme-modal-title"
    >
      <div className="cartoon-wood-board w-full max-w-[560px] max-h-[92dvh] overflow-y-auto overflow-x-hidden overscroll-contain my-auto p-4 sm:p-5 relative shadow-[0_24px_60px_rgba(0,0,0,0.9)] flex flex-col gap-3">
        <SteelCornerBrackets size="md" />

        <div className="text-center space-y-1">
          <div className="cartoon-gold-ribbon inline-flex items-center gap-1.5 px-3 py-0.5 text-[10px] sm:text-xs font-black uppercase tracking-wider">
            <span>🎮</span>
            <span>{tr('PRIMEIRA VEZ NA CORRIDA')}</span>
          </div>
          <h2
            id="control-scheme-modal-title"
            className="cartoon-title-3d text-xl sm:text-2xl tracking-wider leading-tight"
          >
            {tr('COMO PREFERE CONTROLAR?')}
          </h2>
          <p className="text-[11px] sm:text-xs font-bold text-amber-100/95 cartoon-text-outline leading-snug max-w-md mx-auto">
            {tr('Escolha seu estilo de interação para esta corrida. Você pode testar os dois e')}{' '}
            <span className="text-[#fde047] font-black">{tr('trocar quando quiser nas Configurações')}</span>!
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3">
          {/* Opção 1: Arrastar Dedo (Tela Livre) */}
          <button
            type="button"
            onClick={() => onSelect('drag')}
            data-testid="choose-control-drag"
            className="group cartoon-wood-plank p-3.5 sm:p-4 rounded-2xl border-[2.5px] border-amber-300/85 hover:border-[#fde047] active:scale-[0.98] transition-transform duration-100 text-left flex flex-col justify-between gap-2.5 relative cursor-pointer shadow-[0_8px_22px_rgba(0,0,0,0.65)]"
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-b from-amber-400 to-orange-600 border-2 border-[#fef08a] flex items-center justify-center text-xl shadow-md flex-shrink-0">
                  👆
                </div>
                <span className="px-2 py-0.5 rounded-full bg-emerald-600/90 border border-emerald-200/70 text-[9px] font-black uppercase tracking-wider text-white text-center leading-tight">
                  {tr('RECOMENDADO MOBILE')}
                </span>
              </div>

              <div>
                <h3 className="font-fun font-black text-base sm:text-lg text-[#fde047] uppercase tracking-wide cartoon-text-outline leading-tight">
                  {tr('ARRASTAR O DEDO')}
                </h3>
                <p className="text-[11px] sm:text-xs font-semibold text-amber-50/95 mt-1 leading-snug cartoon-text-outline">
                  {tr('Encoste o dedo na área de controle e deslize para os lados sem precisar soltar para guiar em tempo real. Arraste para cima para pular e para baixo para abaixar.')}
                </p>
              </div>

              <div className="rounded-xl bg-black/35 border border-amber-500/35 px-2.5 py-1.5 text-[10px] font-bold text-amber-200 leading-snug">
                ✨ {tr('Tela limpa, sem setas ou grau — fica apenas o botão')}{' '}
                <span className="text-[#fde047] font-black">{actionLabel}</span>!
              </div>
            </div>

            <span className="cartoon-btn-gold w-full py-2.5 px-3 rounded-xl text-center font-black text-xs uppercase tracking-wider text-[#180c05] shadow-md">
              {tr('JOGAR ARRASTANDO →')}
            </span>
          </button>

          {/* Opção 2: Botões na Tela (Clássico) */}
          <button
            type="button"
            onClick={() => onSelect('buttons')}
            data-testid="choose-control-buttons"
            className="group cartoon-wood-plank p-3.5 sm:p-4 rounded-2xl border-[2.5px] border-sky-300/70 hover:border-sky-200 active:scale-[0.98] transition-transform duration-100 text-left flex flex-col justify-between gap-2.5 relative cursor-pointer shadow-[0_8px_22px_rgba(0,0,0,0.65)]"
          >
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="w-10 h-10 rounded-xl bg-gradient-to-b from-sky-400 to-blue-700 border-2 border-sky-100 flex items-center justify-center text-xl shadow-md flex-shrink-0">
                  🕹️
                </div>
                <span className="px-2 py-0.5 rounded-full bg-sky-700/90 border border-sky-200/70 text-[9px] font-black uppercase tracking-wider text-white">
                  {tr('TRADICIONAL')}
                </span>
              </div>

              <div>
                <h3 className="font-fun font-black text-base sm:text-lg text-sky-200 uppercase tracking-wide cartoon-text-outline leading-tight">
                  {tr('BOTÕES NA TELA')}
                </h3>
                <p className="text-[11px] sm:text-xs font-semibold text-amber-50/95 mt-1 leading-snug cartoon-text-outline">
                  {tr('Use os botões circulares de seta esquerda/direita, empinar grau, morder e arremessar pizza nos cantos.')}
                </p>
              </div>

              <div className="rounded-xl bg-black/35 border border-sky-400/35 px-2.5 py-1.5 text-[10px] font-bold text-sky-100 leading-snug">
                🎮 {tr('Controles clássicos visíveis na tela (+ atalhos no teclado e deslizes rápidos).')}
              </div>
            </div>

            <span className="cartoon-btn-blue w-full py-2.5 px-3 rounded-xl text-center font-black text-xs uppercase tracking-wider text-white shadow-md">
              {tr('JOGAR COM BOTÕES →')}
            </span>
          </button>
        </div>

        <div className="rounded-xl bg-black/45 border border-amber-400/40 px-3 py-2 flex items-center justify-center gap-2 text-center">
          <span className="text-sm">⚙️</span>
          <span className="text-[10.5px] sm:text-xs font-bold text-amber-100/95">
            {tr('Quer mudar depois? Abra')}{' '}
            <strong className="text-[#fde047]">{tr('Configurações → Controles')}</strong>{' '}
            {tr('para alternar entre Arrastar Dedo e Botões a qualquer hora.')}
          </span>
        </div>
      </div>
    </div>
  );
};
