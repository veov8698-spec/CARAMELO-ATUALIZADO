import React from 'react';
import {
  getTrophyById,
  type TrophyId,
  type TrophyMaterialTier,
} from '../../game/trophiesCatalog';
import type { Trophy3DModelId } from '../../game/trophy3dBuilder';

export interface TrophyArtworkProps {
  trophyId: Trophy3DModelId | TrophyId | 'generic_gray';
  unlocked: boolean;
  className?: string;
}

const MATERIAL_SVG_COLORS: Record<
  TrophyMaterialTier,
  { c1: string; c2: string; c3: string; handle: string; base: string; plaque: string }
> = {
  cardboard: { c1: '#e4be91', c2: '#c8955e', c3: '#8f5f31', handle: '#b8834d', base: '#6b421f', plaque: '#f6deab' },
  wood: { c1: '#df9b49', c2: '#b6642b', c3: '#6f320d', handle: '#9a4c1b', base: '#4a2108', plaque: '#f3c65f' },
  bronze: { c1: '#ffc078', c2: '#ea8c44', c3: '#9a3c12', handle: '#d9772f', base: '#431e10', plaque: '#fbbf24' },
  silver: { c1: '#ffffff', c2: '#cbd5e1', c3: '#64748b', handle: '#94a3b8', base: '#1e293b', plaque: '#7dd3fc' },
  gold: { c1: '#fff3a3', c2: '#facc15', c3: '#b45309', handle: '#f59e0b', base: '#451a03', plaque: '#fef08a' },
  emerald: { c1: '#a7f3d0', c2: '#10b981', c3: '#065f46', handle: '#34d399', base: '#042f2e', plaque: '#6ee7b7' },
  ruby: { c1: '#fecdd3', c2: '#e11d48', c3: '#881337', handle: '#fb7185', base: '#2a0712', plaque: '#fda4af' },
  diamond: { c1: '#ffffff', c2: '#67e8f9', c3: '#0891b2', handle: '#a5f3fc', base: '#082f49', plaque: '#e0f2fe' },
};

export const TrophyArtwork: React.FC<TrophyArtworkProps> = ({
  trophyId,
  unlocked,
  className = 'w-14 h-14',
}) => {
  const canonicalId: TrophyId | 'generic_gray' =
    trophyId === 'hardcore_champion_floating' ? 'hardcore_best_player' : trophyId;
  const def = canonicalId === 'generic_gray' ? undefined : getTrophyById(canonicalId);
  const material: TrophyMaterialTier = def?.material ?? 'silver';
  const matColors = MATERIAL_SVG_COLORS[material];

  const isChampion =
    unlocked &&
    (canonicalId === 'hardcore_best_player' || canonicalId === 'hardcore_immortal');
  const isCaramelo = canonicalId.startsWith('caramelo_');
  const isNoDamage =
    unlocked &&
    (canonicalId === 'moto_no_life_lost' ||
      canonicalId === 'moto_beach_flawless' ||
      canonicalId === 'moto_hard_flawless' ||
      canonicalId === 'caramelo_no_life_lost' ||
      canonicalId === 'caramelo_medium_no_hit');

  const gradId = `trophyGrad-${canonicalId}-${unlocked ? 'on' : 'off'}`;
  const outline = '#140702';
  const handleStroke = unlocked ? matColors.handle : '#9ca3af';
  const baseFill = unlocked ? matColors.base : '#3f3f46';
  const plaqueFill = unlocked ? matColors.plaque : '#71717a';

  return (
    <svg
      viewBox="0 0 96 96"
      className={className}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="20" y1="12" x2="76" y2="82" gradientUnits="userSpaceOnUse">
          {unlocked ? (
            <>
              <stop offset="0%" stopColor={matColors.c1} />
              <stop offset="50%" stopColor={matColors.c2} />
              <stop offset="100%" stopColor={matColors.c3} />
            </>
          ) : (
            <>
              <stop offset="0%" stopColor="#e5e7eb" />
              <stop offset="52%" stopColor="#9ca3af" />
              <stop offset="100%" stopColor="#52525b" />
            </>
          )}
        </linearGradient>
      </defs>

      {isChampion && (
        <g>
          <path
            d="M31 20 L36 8 L44 15 L48 5 L52 15 L60 8 L65 20 Z"
            fill="#facc15"
            stroke={outline}
            strokeWidth="3.2"
            strokeLinejoin="round"
          />
          <circle cx="48" cy="14" r="2.6" fill="#ef4444" stroke={outline} strokeWidth="1.5" />
        </g>
      )}

      {isCaramelo && (
        <g>
          <circle cx="38" cy="12" r="3.4" fill={unlocked ? '#fff9e6' : '#d4d4d8'} stroke={outline} strokeWidth="2" />
          <circle cx="38" cy="16" r="3.4" fill={unlocked ? '#fff9e6' : '#d4d4d8'} stroke={outline} strokeWidth="2" />
          <circle cx="58" cy="12" r="3.4" fill={unlocked ? '#fff9e6' : '#d4d4d8'} stroke={outline} strokeWidth="2" />
          <circle cx="58" cy="16" r="3.4" fill={unlocked ? '#fff9e6' : '#d4d4d8'} stroke={outline} strokeWidth="2" />
          <rect x="38" y="11" width="20" height="6" rx="2.5" fill={unlocked ? '#fff9e6' : '#d4d4d8'} stroke={outline} strokeWidth="2.2" />
        </g>
      )}

      {/* Alças Laterais */}
      <path d="M27 25 C14 25 14 48 29 50" fill="none" stroke={outline} strokeWidth="8.5" strokeLinecap="round" />
      <path d="M27 25 C14 25 14 48 29 50" fill="none" stroke={handleStroke} strokeWidth="4.2" strokeLinecap="round" />
      <path d="M69 25 C82 25 82 48 67 50" fill="none" stroke={outline} strokeWidth="8.5" strokeLinecap="round" />
      <path d="M69 25 C82 25 82 48 67 50" fill="none" stroke={handleStroke} strokeWidth="4.2" strokeLinecap="round" />

      {/* Corpo principal da taça */}
      <path
        d="M26 20 H70 L66 47 C64 58 56 64 48 64 C40 64 32 58 30 47 Z"
        fill={`url(#${gradId})`}
        stroke={outline}
        strokeWidth="3.6"
        strokeLinejoin="round"
      />

      {/* Brilho lateral cartoon */}
      <path
        d="M32 25 L34.5 47 C35.5 52 38 56 41 58"
        fill="none"
        stroke={unlocked ? 'rgba(255,255,255,0.68)' : 'rgba(255,255,255,0.28)'}
        strokeWidth="3.4"
        strokeLinecap="round"
      />

      {/* Haste e Pedestal */}
      <rect x="43" y="63" width="10" height="12" rx="2" fill={`url(#${gradId})`} stroke={outline} strokeWidth="3.2" />
      <path d="M28 86 L33 74 H63 L68 86 Z" fill={baseFill} stroke={outline} strokeWidth="3.4" strokeLinejoin="round" />
      <rect x="38" y="77.5" width="20" height="5.5" rx="1.8" fill={plaqueFill} stroke={outline} strokeWidth="2" />

      {/* Emblema Central */}
      {!unlocked ? (
        <g opacity="0.88">
          <path d="M42 40 V36 C42 32.5 54 32.5 54 36 V40" fill="none" stroke="#27272a" strokeWidth="3.2" strokeLinecap="round" />
          <rect x="40" y="40" width="16" height="12" rx="3" fill="#52525b" stroke="#18181b" strokeWidth="2.4" />
          <circle cx="48" cy="46" r="1.9" fill="#e4e4e7" />
        </g>
      ) : isChampion ? (
        <path
          d="M48 28 C52 33 56 37 55 43 C54 48 51.5 51.5 48 52 C44.5 51.5 41 48 41 42.5 C41 37.5 44.5 34.5 46 32 C46.5 35 48 35.5 48 28 Z"
          fill="#ef4444"
          stroke={outline}
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
      ) : isCaramelo ? (
        <g fill="#78350f" stroke={outline} strokeWidth="1.8">
          <ellipse cx="48" cy="46" rx="6.2" ry="4.8" />
          <circle cx="41" cy="39" r="2.4" />
          <circle cx="45.8" cy="36.2" r="2.4" />
          <circle cx="50.8" cy="36.2" r="2.4" />
          <circle cx="55" cy="39" r="2.4" />
        </g>
      ) : isNoDamage ? (
        <path
          d="M48 31 L57 35 V43 C57 48.5 52.8 52.5 48 54 C43.2 52.5 39 48.5 39 43 V35 Z"
          fill="#fef08a"
          stroke="#064e3b"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
      ) : (
        <polygon
          points="48,30 51.4,37.2 59.2,38.2 53.5,43.7 54.9,51.4 48,47.7 41.1,51.4 42.5,43.7 36.8,38.2 44.6,37.2"
          fill="#fffbeb"
          stroke="#78350f"
          strokeWidth="2.2"
          strokeLinejoin="round"
        />
      )}

      {unlocked && (
        <path
          d="M72 17 L74 22 L79 24 L74 26 L72 31 L70 26 L65 24 L70 22 Z"
          fill="#fef08a"
          stroke={outline}
          strokeWidth="1.2"
        />
      )}
    </svg>
  );
};
