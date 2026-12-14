import React, { useEffect, useRef, useState } from 'react';
import { X, Play, Sparkles } from 'lucide-react';
import { sound } from '../../services/soundEffects';
import {
  checkOrRotateDailyMissionAlert,
  dismissDailyMissionAlert,
  isDailyMissionNotificationsEnabled,
  loadPlayerRankingState,
  pickFeaturedDailyMission,
  DAILY_NOTIF_PREF_EVENT,
  type CompetitiveMission,
} from '../../services/rankingSystem';
import { getLanguage, getLocalizedMission, tr as translateFn, useI18n } from '../../i18n';

interface DailyMissionBannerProps {
  onPlayMission: () => void;
}

const CARAMELO_NOTIF_PHOTO = '/profile_photos/avatar_3d_caramelo_super.jpg';

export const DailyMissionBanner: React.FC<DailyMissionBannerProps> = ({
  onPlayMission,
}) => {
  const { lang, tr } = useI18n();
  const [mission, setMission] = useState<CompetitiveMission | null>(null);
  const [visible, setVisible] = useState(false);
  const [isHovered, setIsHovered] = useState(false);
  const hideTimerRef = useRef<number | null>(null);

  const clearHideTimer = () => {
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
  };

  const triggerSystemMobileNotification = (m: CompetitiveMission) => {
    try {
      if (
        typeof window === 'undefined' ||
        !('Notification' in window) ||
        Notification.permission !== 'granted' ||
        !isDailyMissionNotificationsEnabled()
      ) {
        return;
      }
      const activeLang = getLanguage();
      const locMission = getLocalizedMission(m, activeLang);
      const title = `🐾 Caramelo Run • ${locMission.title}`;
      const options: NotificationOptions = {
        body: `${translateFn('Au-au! Missão diária chegou! Jogue agora e ganhe', activeLang)} +${m.cashReward} OssoCoins!`,
        icon: CARAMELO_NOTIF_PHOTO,
        badge: CARAMELO_NOTIF_PHOTO,
        tag: 'caramelo-daily-mission',
      };
      if ('serviceWorker' in navigator) {
        void navigator.serviceWorker.ready
          .then((reg) => reg.showNotification(title, options))
          .catch(() => {
            try {
              new Notification(title, options);
            } catch {}
          });
      } else {
        new Notification(title, options);
      }
    } catch {
      // Ignore Web Notification errors
    }
  };

  const presentBanner = (m: CompetitiveMission, shouldBark = true, sendNativePush = true) => {
    clearHideTimer();
    setMission(m);
    requestAnimationFrame(() => {
      setVisible(true);
    });
    if (shouldBark) {
      sound.playSoftNotificationBark();
    }
    if (sendNativePush) {
      triggerSystemMobileNotification(m);
    }
    hideTimerRef.current = window.setTimeout(() => {
      setVisible(false);
    }, 16000);
  };

  useEffect(() => {
    const initialTimeout = window.setTimeout(() => {
      const check = checkOrRotateDailyMissionAlert();
      if (check.shouldShow) {
        presentBanner(check.mission, true, true);
      }
    }, 900);

    const pollInterval = window.setInterval(() => {
      if (!isDailyMissionNotificationsEnabled()) return;
      const check = checkOrRotateDailyMissionAlert();
      if (check.shouldShow) {
        presentBanner(check.mission, true, true);
      }
    }, 60_000);

    const onPrefChange = (ev: Event) => {
      const customEv = ev as CustomEvent<{ enabled?: boolean }>;
      if (customEv.detail?.enabled === false) {
        clearHideTimer();
        setVisible(false);
      }
    };

    const onPreviewTrigger = () => {
      const state = loadPlayerRankingState();
      const featured = pickFeaturedDailyMission(state, Math.floor(Date.now() / 1000));
      presentBanner(featured, true, false);
    };

    window.addEventListener(DAILY_NOTIF_PREF_EVENT, onPrefChange);
    window.addEventListener('caramelo_trigger_daily_mission_preview', onPreviewTrigger);

    return () => {
      window.clearTimeout(initialTimeout);
      window.clearInterval(pollInterval);
      clearHideTimer();
      window.removeEventListener(DAILY_NOTIF_PREF_EVENT, onPrefChange);
      window.removeEventListener('caramelo_trigger_daily_mission_preview', onPreviewTrigger);
    };
  }, []);

  useEffect(() => {
    if (!visible || !mission) return;
    if (isHovered) {
      clearHideTimer();
      return;
    }
    clearHideTimer();
    hideTimerRef.current = window.setTimeout(() => {
      setVisible(false);
    }, 16000);
    return clearHideTimer;
  }, [isHovered, visible, mission]);

  if (!mission) return null;
  const localizedMission = getLocalizedMission(mission, lang);

  const handleDismiss = () => {
    clearHideTimer();
    setVisible(false);
    dismissDailyMissionAlert();
  };

  const handlePlayNow = () => {
    sound.playClick();
    clearHideTimer();
    setVisible(false);
    dismissDailyMissionAlert();
    onPlayMission();
  };

  return (
    <div
      role="status"
      aria-live="polite"
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className={`fixed top-2 sm:top-3 left-1/2 -translate-x-1/2 z-[125] w-[calc(100%-1rem)] max-w-[460px] transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        visible
          ? 'translate-y-0 opacity-100 pointer-events-auto'
          : '-translate-y-36 opacity-0 pointer-events-none'
      }`}
    >
      <div className="relative rounded-2xl bg-gradient-to-br from-[#062414]/98 via-[#0a3720]/98 to-[#04180d]/99 border-2 border-[#facc15] shadow-[0_14px_34px_rgba(0,0,0,0.72)] px-3 py-2.5 sm:px-3.5 sm:py-3">
        {/* Puxador superior estilo notificação push de celular */}
        <div className="w-10 h-1 rounded-full bg-amber-300/45 mx-auto mb-2" />

        <div className="flex items-center gap-2.5 sm:gap-3">
          {/* Foto do Caramelo na esquerda */}
          <div className="relative flex-shrink-0">
            <img
              src={CARAMELO_NOTIF_PHOTO}
              alt={tr('Caramelo Missão Diária')}
              className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl object-cover border-2 border-amber-300 shadow-[0_4px_12px_rgba(0,0,0,0.55)]"
            />
            <span
              className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-emerald-400 border-2 border-[#051d11] shadow"
              aria-hidden="true"
            />
          </div>

          {/* Conteúdo na frente: Missão Diária + Chamada + Recompensa */}
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-400/20 border border-amber-400/60 text-[9px] sm:text-[10px] font-black uppercase tracking-wider text-amber-300">
                <Sparkles className="w-2.5 h-2.5 text-amber-300" />
                {tr('Missão Diária • 24h')}
              </span>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/50 text-[10px] font-black text-emerald-200">
                +{mission.cashReward} OssoCoins
              </span>
            </div>

            <p className="text-xs sm:text-sm font-black text-white uppercase tracking-wide truncate mt-0.5 drop-shadow">
              {localizedMission.title}
            </p>
            <p className="text-[11px] font-bold text-emerald-100/90 leading-snug line-clamp-2">
              {tr('Au-au! Venha jogar essa missão e faturar')} +{mission.cashReward} OssoCoins!
            </p>
          </div>

          {/* Botão Jogar Missão + Fechar */}
          <div className="flex flex-col items-end gap-1.5 flex-shrink-0">
            <button
              type="button"
              onClick={handleDismiss}
              aria-label={tr('Fechar notificação de missão')}
              className="w-6 h-6 rounded-full bg-black/40 hover:bg-black/70 border border-white/15 flex items-center justify-center text-emerald-100/80 hover:text-white transition-colors cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={handlePlayNow}
              className="rio-cta-gold px-2.5 py-1.5 rounded-xl font-black text-[10px] sm:text-xs uppercase tracking-wider flex items-center gap-1 cursor-pointer shadow-md whitespace-nowrap"
            >
              <Play className="w-3 h-3 fill-current" />
              {tr('Jogar')}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
