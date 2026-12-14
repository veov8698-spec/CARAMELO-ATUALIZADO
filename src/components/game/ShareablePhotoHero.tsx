import React from 'react';
import { Download, Instagram, MessageCircle, Share2, ZoomIn } from 'lucide-react';
import { useI18n } from '../../i18n';

export type SharePhotoTheme = 'inferno' | 'victory' | 'defeat' | 'records';

export interface ShareablePhotoHeroProps {
  imageUrl?: string | null;
  alt: string;
  theme?: SharePhotoTheme;
  badgeText?: string;
  onZoomImage?: (url: string) => void;
  onShareWhatsApp: () => void;
  onShareInstagram: () => void;
  onDownloadImage: () => void;
  onNativeShare: () => void;
}

const THEME_STYLES: Record<
  SharePhotoTheme,
  {
    frameBorder: string;
    frameBg: string;
    glow: string;
    badgeBg: string;
  }
> = {
  inferno: {
    frameBorder: 'border-[#fde047] ring-2 ring-red-500/70',
    frameBg: 'from-[#7c2d12] via-[#450a0a] to-[#1f0703]',
    glow: 'shadow-[0_14px_38px_rgba(239,68,68,0.48),0_0_24px_rgba(250,204,21,0.32)]',
    badgeBg: 'from-red-700 via-amber-600 to-red-700 border-amber-200 text-yellow-100',
  },
  victory: {
    frameBorder: 'border-[#fde047] ring-2 ring-emerald-400/70',
    frameBg: 'from-[#065f46] via-[#064e3b] to-[#042f2e]',
    glow: 'shadow-[0_14px_34px_rgba(16,185,129,0.42),0_0_20px_rgba(250,204,21,0.28)]',
    badgeBg: 'from-emerald-600 to-teal-700 border-emerald-200 text-yellow-100',
  },
  defeat: {
    frameBorder: 'border-rose-400 ring-2 ring-amber-400/50',
    frameBg: 'from-[#7f1d1d] via-[#450a0a] to-[#1c0707]',
    glow: 'shadow-[0_14px_34px_rgba(225,29,72,0.42)]',
    badgeBg: 'from-rose-700 to-red-900 border-rose-300 text-rose-100',
  },
  records: {
    frameBorder: 'border-[#fde047] ring-2 ring-amber-500/65',
    frameBg: 'from-[#78350f] via-[#451a03] to-[#1a0b03]',
    glow: 'shadow-[0_14px_34px_rgba(245,158,11,0.38)]',
    badgeBg: 'from-amber-600 to-orange-700 border-yellow-200 text-yellow-100',
  },
};

/**
 * Moldura isolada com a foto da corrida no topo (fora do painel principal)
 * acompanhada logo abaixo pelos ícones organizados de compartilhamento.
 */
export const ShareablePhotoHero: React.FC<ShareablePhotoHeroProps> = ({
  imageUrl,
  alt,
  theme = 'records',
  badgeText,
  onZoomImage,
  onShareWhatsApp,
  onShareInstagram,
  onDownloadImage,
  onNativeShare,
}) => {
  const { tr } = useI18n();
  const st = THEME_STYLES[theme];

  return (
    <div
      data-testid="shareable-photo-hero"
      className="w-full flex flex-col items-center gap-2 z-20"
    >
      {/* FOTO ISOLADA COM MOLDURA DUPLA CARTOON EM VOLTA (FORA DO PAINEL DE INFORMAÇÕES) */}
      {imageUrl && (
        <div className="relative flex flex-col items-center">
          <div
            onClick={() => onZoomImage?.(imageUrl)}
            role={onZoomImage ? 'button' : undefined}
            tabIndex={onZoomImage ? 0 : undefined}
            onKeyDown={(e) => {
              if (onZoomImage && (e.key === 'Enter' || e.key === ' ')) {
                e.preventDefault();
                onZoomImage(imageUrl);
              }
            }}
            title={onZoomImage ? tr('Clique para ampliar a foto em tela cheia') : undefined}
            className={`group relative p-1.5 rounded-[22px] bg-gradient-to-b ${st.frameBg} border-[3px] ${st.frameBorder} ${st.glow} outline outline-[2.5px] outline-[#140702] transition-transform duration-200 hover:scale-[1.025] ${
              onZoomImage ? 'cursor-zoom-in' : ''
            }`}
          >
            {/* Pinos/rebites decorativos dos 4 cantos da moldura */}
            <span className="pointer-events-none absolute top-1.5 left-1.5 w-2 h-2 rounded-full bg-amber-200 border border-[#140702] z-10" />
            <span className="pointer-events-none absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-amber-200 border border-[#140702] z-10" />
            <span className="pointer-events-none absolute bottom-1.5 left-1.5 w-2 h-2 rounded-full bg-amber-200 border border-[#140702] z-10" />
            <span className="pointer-events-none absolute bottom-1.5 right-1.5 w-2 h-2 rounded-full bg-amber-200 border border-[#140702] z-10" />

            <div className="relative w-52 h-28 sm:w-64 sm:h-32 rounded-[15px] overflow-hidden border-2 border-[#140702] bg-stone-950">
              <img
                src={imageUrl}
                alt={alt}
                className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                draggable={false}
              />
              {onZoomImage && (
                <span className="absolute top-1.5 right-1.5 px-1.5 py-0.5 rounded-lg bg-black/75 border border-amber-300/60 text-[9px] font-black text-amber-200 inline-flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <ZoomIn className="w-3 h-3" />
                  <span>{tr('AMPLIAR')}</span>
                </span>
              )}
            </div>
          </div>

          {badgeText && (
            <span
              className={`-mt-2.5 px-3 py-0.5 rounded-full bg-gradient-to-r ${st.badgeBg} border-2 text-[9.5px] font-black uppercase tracking-wider shadow-[0_3px_0_#140702] z-20`}
            >
              {badgeText}
            </span>
          )}
        </div>
      )}

      {/* ÍCONES DE COMPARTILHAMENTO LOGO EMBAIXO DA FOTO (ACIMA DO PAINEL DE INFORMAÇÕES) */}
      <div
        data-testid="share-icons-bar"
        className="flex items-center justify-center gap-1.5 sm:gap-2 flex-wrap px-2.5 py-1.5 rounded-2xl bg-[#160b05]/92 border-2 border-[#fbbf24]/65 shadow-[0_6px_16px_rgba(0,0,0,0.75)]"
      >
        <button
          type="button"
          onClick={onShareWhatsApp}
          title={tr('Compartilhar foto e placar no WhatsApp')}
          className="py-1.5 px-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 border border-emerald-300 text-white font-black text-[10px] uppercase flex items-center gap-1 cursor-pointer shadow active:scale-95 transition-transform"
        >
          <MessageCircle className="w-3.5 h-3.5 fill-current" />
          <span>WHATSAPP</span>
        </button>

        <button
          type="button"
          onClick={onShareInstagram}
          title={tr('Gerar card para Instagram Stories')}
          className="py-1.5 px-2.5 rounded-xl bg-fuchsia-600 hover:bg-fuchsia-500 border border-fuchsia-300 text-white font-black text-[10px] uppercase flex items-center gap-1 cursor-pointer shadow active:scale-95 transition-transform"
        >
          <Instagram className="w-3.5 h-3.5" />
          <span>STORIES</span>
        </button>

        <button
          type="button"
          onClick={onDownloadImage}
          title={tr('Baixar foto com seu placar')}
          className="py-1.5 px-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 border border-sky-300 text-white font-black text-[10px] uppercase flex items-center gap-1 cursor-pointer shadow active:scale-95 transition-transform"
        >
          <Download className="w-3.5 h-3.5" />
          <span>{tr('BAIXAR')}</span>
        </button>

        <button
          type="button"
          onClick={onNativeShare}
          title={tr('Compartilhar link ou copiar placar')}
          className="py-1.5 px-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 border border-yellow-200 text-stone-950 font-black text-[10px] uppercase flex items-center gap-1 cursor-pointer shadow active:scale-95 transition-transform"
        >
          <Share2 className="w-3.5 h-3.5" />
          <span>{tr('LINK')}</span>
        </button>
      </div>
    </div>
  );
};
