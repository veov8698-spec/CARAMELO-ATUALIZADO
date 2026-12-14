import React from 'react';
import { type PowerUpId } from '../../game/powersCatalog';

interface PowerUpArtworkProps {
  powerId: PowerUpId;
  className?: string;
}

/**
 * Ilustrações cartoon exclusivas, expressivas e vibrantes para cada poder especial.
 * Sem fundos escuros genéricos — contornos bem definidos, brilho e volume estilo arcade brasileiro.
 */
export const PowerUpArtwork: React.FC<PowerUpArtworkProps> = ({
  powerId,
  className = 'w-14 h-14',
}) => {
  if (powerId === 'immunity') {
    return (
      <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
        <defs>
          <radialGradient id="shieldBgHalo" cx="50%" cy="46%" r="52%">
            <stop offset="0%" stopColor="#bae6fd" stopOpacity="0.9" />
            <stop offset="70%" stopColor="#38bdf8" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#0284c7" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="shieldFaceGrad" x1="15%" y1="10%" x2="85%" y2="95%">
            <stop offset="0%" stopColor="#fef9c3" />
            <stop offset="32%" stopColor="#fbbf24" />
            <stop offset="75%" stopColor="#d97706" />
            <stop offset="100%" stopColor="#92400e" />
          </linearGradient>
          <linearGradient id="shieldCoreGrad" x1="15%" y1="5%" x2="85%" y2="95%">
            <stop offset="0%" stopColor="#67e8f9" />
            <stop offset="48%" stopColor="#0284c7" />
            <stop offset="100%" stopColor="#1e3a8a" />
          </linearGradient>
          <linearGradient id="shieldBoltGrad" x1="20%" y1="0%" x2="80%" y2="100%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="38%" stopColor="#fef08a" />
            <stop offset="100%" stopColor="#f59e0b" />
          </linearGradient>
        </defs>
        <circle cx="40" cy="40" r="34" fill="url(#shieldBgHalo)" />
        {/* Anel de Energia Protetora Suave */}
        <circle cx="40" cy="40" r="31" fill="none" stroke="#38bdf8" strokeWidth="2.4" strokeDasharray="16 8" opacity="0.82" />
        {/* Sombra Projetada */}
        <ellipse cx="40" cy="74" rx="18" ry="3.5" fill="#1f0901" opacity="0.24" />

        {/* Escudo Principal com Volume 3D Cartoon */}
        <path
          d="M40 7 L67 16.5 V39 C67 56.5 54.5 68 40 73.5 C25.5 68 13 56.5 13 39 V16.5 Z"
          fill="url(#shieldFaceGrad)"
          stroke="#1f0901"
          strokeWidth="4.4"
          strokeLinejoin="round"
        />
        <path
          d="M40 13.5 L60.5 20.8 V39 C60.5 52.2 50.5 61.5 40 66.5 C29.5 61.5 19.5 52.2 19.5 39 V20.8 Z"
          fill="url(#shieldCoreGrad)"
          stroke="#fef9c3"
          strokeWidth="2.4"
          strokeLinejoin="round"
        />
        {/* Rebites Dourados do Escudo */}
        <circle cx="24" cy="23" r="2.2" fill="#fef08a" stroke="#1f0901" strokeWidth="1.4" />
        <circle cx="56" cy="23" r="2.2" fill="#fef08a" stroke="#1f0901" strokeWidth="1.4" />
        <circle cx="40" cy="61.5" r="2.2" fill="#fef08a" stroke="#1f0901" strokeWidth="1.4" />
        {/* Raio Heroico do Super Caramelo no Centro */}
        <path
          d="M44.5 20.5 L28.5 41.5 H38.8 L34.8 58.5 L52.5 36.8 H41.4 Z"
          fill="url(#shieldBoltGrad)"
          stroke="#1f0901"
          strokeWidth="3.2"
          strokeLinejoin="round"
        />
        {/* Reflexo Vítreo 3D */}
        <path d="M23.5 22 Q39 15.5 55 22" fill="none" stroke="#ffffff" strokeWidth="3.2" strokeLinecap="round" opacity="0.78" />
        <circle cx="66" cy="22" r="3.4" fill="#7dd3fc" stroke="#1f0901" strokeWidth="1.8" />
        <circle cx="15" cy="54" r="2.8" fill="#fde047" stroke="#1f0901" strokeWidth="1.6" />
      </svg>
    );
  }

  if (powerId === 'magnet') {
    return (
      <svg viewBox="0 0 80 80" className={className} aria-hidden="true">
        <defs>
          <radialGradient id="magFieldGlow" cx="50%" cy="46%" r="50%">
            <stop offset="0%" stopColor="#7dd3fc" stopOpacity="0.65" />
            <stop offset="70%" stopColor="#38bdf8" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#0284c7" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="magRedGrad" x1="10%" y1="5%" x2="90%" y2="95%">
            <stop offset="0%" stopColor="#ff7b7b" />
            <stop offset="48%" stopColor="#ef4444" />
            <stop offset="100%" stopColor="#7f1d1d" />
          </linearGradient>
          <linearGradient id="magTipGrad" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="45%" stopColor="#cbd5e1" />
            <stop offset="100%" stopColor="#64748b" />
          </linearGradient>
        </defs>
        <circle cx="40" cy="40" r="34" fill="url(#magFieldGlow)" />
        {/* Ondas Cromáticas de Trajetória */}
        <path d="M10 34 Q20 24 27 29" fill="none" stroke="#38bdf8" strokeWidth="3.2" strokeLinecap="round" />
        <path d="M70 30 Q60 20 53 26" fill="none" stroke="#67e8f9" strokeWidth="3.2" strokeLinecap="round" />
        <path d="M12 24 Q22 14 28 19" fill="none" stroke="#f472b6" strokeWidth="2.2" strokeLinecap="round" opacity="0.85" />
        <path d="M68 20 Q58 11 52 16" fill="none" stroke="#fde047" strokeWidth="2.2" strokeLinecap="round" opacity="0.9" />

        {/* Moedas OssoCoin Voando para o Ímã */}
        <g>
          <circle cx="24" cy="14" r="7.8" fill="#fde047" stroke="#1f0901" strokeWidth="2.8" />
          <circle cx="24" cy="14" r="4.6" fill="none" stroke="#b45309" strokeWidth="1.6" />
          <circle cx="57" cy="14.5" r="6.8" fill="#facc15" stroke="#1f0901" strokeWidth="2.6" />
          <circle cx="57" cy="14.5" r="3.8" fill="none" stroke="#b45309" strokeWidth="1.5" />
        </g>

        {/* Ferradura Cartoon 3D Volumosa */}
        <g transform="rotate(-14 40 47)">
          <path
            d="M20.5 28 V49.5 C20.5 61.2 29.2 70 40 70 C50.8 70 59.5 61.2 59.5 49.5 V28 H46.5 V49.5 C46.5 53.8 43.8 57 40 57 C36.2 57 33.5 53.8 33.5 49.5 V28 Z"
            fill="url(#magRedGrad)"
            stroke="#1f0901"
            strokeWidth="4.4"
            strokeLinejoin="round"
          />
          <path d="M25.5 34 V49 C25.5 57.5 31.8 63.8 39.5 64" fill="none" stroke="#fecaca" strokeWidth="2.6" strokeLinecap="round" opacity="0.72" />
          {/* Pontas Metálicas Cromadas */}
          <rect x="19.5" y="20.5" width="15" height="10.5" rx="2.8" fill="url(#magTipGrad)" stroke="#1f0901" strokeWidth="3.4" />
          <rect x="45.5" y="20.5" width="15" height="10.5" rx="2.8" fill="url(#magTipGrad)" stroke="#1f0901" strokeWidth="3.4" />
          <line x1="22.5" y1="23.5" x2="31.5" y2="23.5" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" />
          <line x1="48.5" y1="23.5" x2="57.5" y2="23.5" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" />
        </g>
      </svg>
    );
  }

  if (powerId === 'revive') {
    return (
      <svg viewBox="0 0 88 80" className={className} aria-hidden="true">
        <defs>
          <radialGradient id="reviveGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#fef08a" stopOpacity="0.85" />
            <stop offset="68%" stopColor="#f59e0b" stopOpacity="0.3" />
            <stop offset="100%" stopColor="#ea580c" stopOpacity="0" />
          </radialGradient>
          <linearGradient id="reviveHeartGrad" x1="20%" y1="8%" x2="85%" y2="95%">
            <stop offset="0%" stopColor="#fef08a" />
            <stop offset="38%" stopColor="#f97316" />
            <stop offset="78%" stopColor="#ef4444" />
            <stop offset="100%" stopColor="#be123c" />
          </linearGradient>
          <linearGradient id="reviveWingGrad" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="60%" stopColor="#fef08a" />
            <stop offset="100%" stopColor="#f59e0b" />
          </linearGradient>
        </defs>
        <circle cx="44" cy="42" r="35" fill="url(#reviveGlow)" />
        {/* Auréola Dourada 3D Flutuante */}
        <ellipse
          cx="44"
          cy="14"
          rx="18.5"
          ry="4.8"
          fill="none"
          stroke="#1f0901"
          strokeWidth="6.5"
        />
        <ellipse
          cx="44"
          cy="14"
          rx="18.5"
          ry="4.8"
          fill="none"
          stroke="#fde047"
          strokeWidth="3.6"
        />
        {/* Asas Douradas de Renascimento */}
        <path
          d="M27 37 C15 26 6 28 4.5 39 C11 40 15.5 42 11.5 48.5 C18 48.5 22.5 49.5 27 49.5 Z"
          fill="url(#reviveWingGrad)"
          stroke="#1f0901"
          strokeWidth="3.4"
          strokeLinejoin="round"
        />
        <path
          d="M61 37 C73 26 82 28 83.5 39 C77 40 72.5 42 76.5 48.5 C70 48.5 65.5 49.5 61 49.5 Z"
          fill="url(#reviveWingGrad)"
          stroke="#1f0901"
          strokeWidth="3.4"
          strokeLinejoin="round"
        />
        {/* Coração Central 3D de Fênix */}
        <path
          d="M44 68.5 C25.5 56.5 19.5 45 19.5 35 C19.5 25.5 27 20.5 34 20.5 C39 20.5 42.5 23.8 44 27.5 C45.5 23.8 49 20.5 54 20.5 C61 20.5 68.5 25.5 68.5 35 C68.5 45 62.5 56.5 44 68.5 Z"
          fill="url(#reviveHeartGrad)"
          stroke="#1f0901"
          strokeWidth="4.2"
          strokeLinejoin="round"
        />
        <path d="M27 31 Q31 24.5 37 26.5" fill="none" stroke="#ffffff" strokeWidth="3" strokeLinecap="round" opacity="0.78" />
        {/* Cruz / Emblema de Vida */}
        <path
          d="M41 33.5 H47 V39.5 H53 V45.5 H47 V51.5 H41 V45.5 H35 V39.5 H41 Z"
          fill="#fffbeb"
          stroke="#1f0901"
          strokeWidth="2.6"
          strokeLinejoin="round"
        />
        <circle cx="15.5" cy="21" r="2.8" fill="#fde047" stroke="#1f0901" strokeWidth="1.6" />
        <circle cx="72" cy="21" r="2.8" fill="#fef08a" stroke="#1f0901" strokeWidth="1.6" />
      </svg>
    );
  }

  // Helicopter: Ícone Cartoon 3D Gerado pelo Nano Banana Pro
  return (
    <img
      src="/images/powers/helicopter.jpg"
      alt=""
      aria-hidden="true"
      draggable={false}
      className={`${className} rounded-2xl object-cover border-[2.5px] border-[#1f0901] shadow-[0_3px_0_#1f0901]`}
    />
  );
};
