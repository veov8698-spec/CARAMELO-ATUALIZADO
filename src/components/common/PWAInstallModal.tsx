import React, { useState, useEffect, useMemo } from 'react';
import {
  X,
  Download,
  Smartphone,
  Share,
  PlusSquare,
  CheckCircle2,
  ExternalLink,
} from 'lucide-react';
import { sound } from '../../services/soundEffects';
import { generateQrMatrix } from '../../utils/qrCodeSvg';
import { NavDownloadCartoonIcon } from './BrazilianCartoonIcons';
import { useI18n } from '../../i18n';

export const GOOGLE_PLAY_URL: string =
  (import.meta as unknown as { env?: Record<string, string | undefined> }).env
    ?.VITE_GOOGLE_PLAY_URL?.trim() ||
  'https://play.google.com/store/apps/details?id=com.gamefy.caramelorun';

interface BeforeInstallPromptEvent extends Event {
  readonly platforms: string[];
  readonly userChoice: Promise<{
    outcome: 'accepted' | 'dismissed';
    platform: string;
  }>;
  prompt(): Promise<void>;
}

interface PWAInstallModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const GooglePlayBadgeIcon: React.FC<{ className?: string }> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path fill="#00E676" d="M3.6 2.2c-.3.3-.5.8-.5 1.4v16.8c0 .6.2 1.1.5 1.4l.1.1 9.4-9.4v-.2L3.7 2.1l-.1.1z" />
    <path fill="#FFEA00" d="M16.2 15.6l-3.1-3.1v-.2l3.1-3.1.1.1 3.7 2.1c1.1.6 1.1 1.6 0 2.2l-3.7 2.1-.1-.1z" />
    <path fill="#FF3D00" d="M16.3 15.5l-3.2-3.2L3.6 21.8c.4.4 1 .4 1.7 0l11-6.3z" />
    <path fill="#00B0FF" d="M16.3 8.5l-11-6.3C4.6 1.8 4 1.8 3.6 2.2l9.5 9.5 3.2-3.2z" />
  </svg>
);

export const PWAInstallModal: React.FC<PWAInstallModalProps> = ({ isOpen, onClose }) => {
  const { tr } = useI18n();
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isIOS, setIsIOS] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);
  const [installStatus, setInstallStatus] = useState<'idle' | 'installing' | 'installed'>('idle');

  const qrMatrix = useMemo(() => generateQrMatrix(GOOGLE_PLAY_URL), []);

  useEffect(() => {
    const userAgent = window.navigator.userAgent.toLowerCase();
    const isIosDevice =
      /iphone|ipad|ipod/.test(userAgent) ||
      (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    setIsIOS(isIosDevice);

    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    setIsStandalone(standalone);

    const handleBeforeInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };

    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      setInstallStatus('installed');
      setIsStandalone(true);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
    window.addEventListener('appinstalled', handleAppInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  if (!isOpen) return null;

  const handleInstallClick = async () => {
    sound.playClick();
    if (!deferredPrompt) return;
    setInstallStatus('installing');
    try {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setInstallStatus('installed');
        setDeferredPrompt(null);
      } else {
        setInstallStatus('idle');
      }
    } catch {
      setInstallStatus('idle');
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-3 sm:p-4 bg-black/80 backdrop-blur-md animate-fade-in">
      <div className="relative w-full max-w-lg rio-emerald-board rounded-[28px] shadow-2xl overflow-hidden text-white max-h-[92vh] overflow-y-auto">
        {/* Cabeçalho Direto */}
        <div className="p-4 sm:p-5 bg-gradient-to-r from-[#064e3b] via-[#047857] to-[#065f46] border-b border-amber-400/35 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-300 to-amber-500 border-2 border-[#140702] shadow-[0_3px_0_#78350f] flex items-center justify-center flex-shrink-0">
              <NavDownloadCartoonIcon className="w-7 h-7" />
            </div>
            <div>
              <h2 className="text-base sm:text-xl font-black text-white uppercase tracking-wide">
                {tr('Baixar no Celular')}
              </h2>
              <p className="text-emerald-100/90 text-xs font-semibold">
                {tr('Google Play (Android) ou Web App no navegador')}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              sound.playClick();
              onClose();
            }}
            aria-label={tr('Fechar janela mobile')}
            className="w-9 h-9 rounded-full bg-red-500 hover:bg-red-400 border-2 border-[#140702] flex items-center justify-center text-white cursor-pointer flex-shrink-0"
          >
            <X className="w-5 h-5 stroke-[3]" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4">
          {/* Card Principal: Download Direto na Google Play + QR Code da Loja */}
          <div className="rio-emerald-card p-4 rounded-2xl grid grid-cols-1 sm:grid-cols-[auto_1fr] gap-4 items-center">
            <div className="mx-auto sm:mx-0 p-2 bg-white rounded-2xl border-2 border-amber-400 shadow-lg flex-shrink-0">
              <svg
                viewBox={`0 0 ${qrMatrix.length + 4} ${qrMatrix.length + 4}`}
                className="w-28 h-28 block"
                role="img"
                aria-label={tr('QR Code da Google Play')}
              >
                <rect width={qrMatrix.length + 4} height={qrMatrix.length + 4} fill="#ffffff" />
                {qrMatrix.map((row, r) =>
                  row.map((dark, c) =>
                    dark ? (
                      <rect
                        key={`${r}-${c}`}
                        x={c + 2}
                        y={r + 2}
                        width={1}
                        height={1}
                        fill="#052e16"
                      />
                    ) : null,
                  ),
                )}
              </svg>
            </div>

            <div className="space-y-2.5 text-center sm:text-left">
              <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/50 text-[10px] font-black uppercase text-emerald-200">
                <GooglePlayBadgeIcon className="w-3.5 h-3.5" />
                <span>Android • Google Play</span>
              </div>

              <p className="text-xs text-emerald-100/90 leading-snug">
                {tr('Baixe direto na Google Play Store ou aponte a câmera para o QR Code.')}
              </p>

              <a
                href={GOOGLE_PLAY_URL}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => sound.playWin()}
                className="rio-cta-green w-full sm:w-auto px-4 py-2.5 rounded-xl font-black text-xs sm:text-sm uppercase inline-flex items-center justify-center gap-2 shadow-lg"
              >
                <GooglePlayBadgeIcon className="w-4 h-4" />
                <span>{tr('BAIXAR NA GOOGLE PLAY')}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
            </div>
          </div>

          {/* Instalação Rápida pelo Navegador (iPhone / PWA) */}
          {isStandalone || installStatus === 'installed' ? (
            <div className="p-3.5 rounded-2xl bg-emerald-500/20 border-2 border-emerald-400 flex items-center gap-3 text-emerald-100">
              <CheckCircle2 className="w-6 h-6 text-emerald-300 flex-shrink-0" />
              <div className="text-xs sm:text-sm font-bold">
                {tr('O Caramelo Run 3D já está instalado no seu aparelho! Toque no ícone na tela inicial para jogar.')}
              </div>
            </div>
          ) : (
            <div className="rio-emerald-card p-3.5 rounded-2xl space-y-2.5">
              {deferredPrompt && (
                <button
                  type="button"
                  onClick={handleInstallClick}
                  disabled={installStatus === 'installing'}
                  className="rio-cta-gold w-full py-2.5 px-4 rounded-xl font-black text-xs sm:text-sm uppercase tracking-wide flex items-center justify-center gap-2 cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>
                    {installStatus === 'installing'
                      ? tr('Instalando App Mobile...')
                      : tr('Instalar App Agora (1 Clique)')}
                  </span>
                </button>
              )}

              <div className="flex items-center gap-2 text-amber-300 font-black text-xs uppercase">
                <Smartphone className="w-4 h-4" />
                <span>{isIOS ? 'iPhone / iPad (Safari)' : tr('Instalar direto pelo navegador')}</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px] text-emerald-100/90">
                <div className="rounded-xl bg-black/25 px-3 py-2 border border-white/10">
                  <strong className="text-emerald-300 block mb-0.5">Android (Chrome):</strong>
                  <span>{tr('Menu (⋮) → Instalar aplicativo')}</span>
                </div>
                <div className="rounded-xl bg-black/25 px-3 py-2 border border-white/10">
                  <strong className="text-cyan-300 block mb-0.5">iPhone (Safari):</strong>
                  <span className="inline-flex items-center gap-1 flex-wrap">
                    <Share className="w-3 h-3 text-cyan-300 inline" />
                    <span>{tr('Compartilhar →')}</span>
                    <PlusSquare className="w-3 h-3 text-amber-300 inline" />
                    <span>{tr('Tela de Início')}</span>
                  </span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
