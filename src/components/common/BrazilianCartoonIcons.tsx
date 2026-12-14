import React from 'react';

interface IconProps {
  className?: string;
}

export const NavHomeCartoonIcon: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
    <path
      d="M5 19 L20 6 L35 19 Z"
      fill="#ef4444"
      stroke="#140702"
      strokeWidth="3"
      strokeLinejoin="round"
    />
    <rect
      x="9"
      y="18"
      width="22"
      height="16"
      rx="3"
      fill="#fde047"
      stroke="#140702"
      strokeWidth="2.8"
    />
    <rect
      x="16.5"
      y="23"
      width="7"
      height="11"
      rx="1.8"
      fill="#16a34a"
      stroke="#140702"
      strokeWidth="2.2"
    />
    <circle cx="21.5" cy="28.5" r="1" fill="#fef08a" />
    <path d="M12 13 L20 7.5 L26 12" fill="none" stroke="#fca5a5" strokeWidth="1.8" strokeLinecap="round" />
  </svg>
);

export const NavShopCartoonIcon: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
    <path
      d="M14 14 C14 7, 26 7, 26 14"
      fill="none"
      stroke="#140702"
      strokeWidth="4.6"
      strokeLinecap="round"
    />
    <path
      d="M14 14 C14 7, 26 7, 26 14"
      fill="none"
      stroke="#fde047"
      strokeWidth="2.4"
      strokeLinecap="round"
    />
    <path
      d="M8 14 H32 L34.5 34.5 C34.7 36, 33.5 37, 32 37 H8 C6.5 37, 5.3 36, 5.5 34.5 Z"
      fill="#10b981"
      stroke="#140702"
      strokeWidth="2.8"
      strokeLinejoin="round"
    />
    <polygon
      points="20,18 28,25 20,32 12,25"
      fill="#facc15"
      stroke="#140702"
      strokeWidth="2"
    />
    <circle cx="20" cy="25" r="3" fill="#1d4ed8" />
    <path d="M11 18 H17" stroke="#a7f3d0" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

export const NavTrophyCartoonIcon: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
    <path
      d="M11 9 H7 C5 9, 4.5 14, 7 17 C8.5 19, 11 19, 12 18"
      fill="none"
      stroke="#140702"
      strokeWidth="3.8"
      strokeLinecap="round"
    />
    <path
      d="M11 9 H7 C5 9, 4.5 14, 7 17 C8.5 19, 11 19, 12 18"
      fill="none"
      stroke="#facc15"
      strokeWidth="1.9"
      strokeLinecap="round"
    />
    <path
      d="M29 9 H33 C35 9, 35.5 14, 33 17 C31.5 19, 29 19, 28 18"
      fill="none"
      stroke="#140702"
      strokeWidth="3.8"
      strokeLinecap="round"
    />
    <path
      d="M29 9 H33 C35 9, 35.5 14, 33 17 C31.5 19, 29 19, 28 18"
      fill="none"
      stroke="#facc15"
      strokeWidth="1.9"
      strokeLinecap="round"
    />
    <rect x="17" y="24" width="6" height="6" fill="#d97706" stroke="#140702" strokeWidth="2.4" />
    <rect x="12" y="30" width="16" height="5" rx="2" fill="#16a34a" stroke="#140702" strokeWidth="2.5" />
    <path
      d="M11 6 H29 L27.5 19 C26.8 23.5, 24 25.5, 20 25.5 C16 25.5, 13.2 23.5, 12.5 19 Z"
      fill="#facc15"
      stroke="#140702"
      strokeWidth="2.8"
      strokeLinejoin="round"
    />
    <polygon points="20,10 21.8,14 26,14.4 22.8,17.2 23.8,21 20,18.8 16.2,21 17.2,17.2 14,14.4 18.2,14" fill="#fffbeb" />
  </svg>
);

export const NavDownloadCartoonIcon: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
    <rect
      x="10"
      y="4"
      width="20"
      height="32"
      rx="5"
      fill="#0f172a"
      stroke="#fef08a"
      strokeWidth="2.5"
    />
    <rect x="12.5" y="8" width="15" height="21" rx="2.5" fill="#10b981" />
    <path
      d="M20 11 V22 M15 18 L20 23.5 L25 18"
      fill="none"
      stroke="#140702"
      strokeWidth="4.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M20 11 V22 M15 18 L20 23.5 L25 18"
      fill="none"
      stroke="#fde047"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <circle cx="20" cy="32.5" r="1.6" fill="#fde047" />
  </svg>
);

export const NavMegaphoneCartoonIcon: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
    <path
      d="M10 23 L14 33 C14.5 34.2, 16.2 34.4, 17 33.4 L18.5 31 L14.5 22"
      fill="#f59e0b"
      stroke="#140702"
      strokeWidth="2.5"
      strokeLinejoin="round"
    />
    <path
      d="M7 16 L28 8 V29 L7 22 Z"
      fill="#facc15"
      stroke="#140702"
      strokeWidth="2.8"
      strokeLinejoin="round"
    />
    <ellipse cx="29" cy="18.5" rx="3.5" ry="10.5" fill="#ef4444" stroke="#140702" strokeWidth="2.5" />
    <path d="M33.5 13 C36 15.5, 36 21.5, 33.5 24" fill="none" stroke="#38bdf8" strokeWidth="2.6" strokeLinecap="round" />
    <path d="M10 17.5 L22 13" stroke="#fef9c3" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

export const NavGamepadCartoonIcon: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
    <path
      d="M11 13 H29 C33.5 13, 36.5 17.5, 35.8 24 C35.2 28.5, 32 30.5, 29.5 29.5 L25.5 26 H14.5 L10.5 29.5 C8 30.5, 4.8 28.5, 4.2 24 C3.5 17.5, 6.5 13, 11 13 Z"
      fill="#10b981"
      stroke="#140702"
      strokeWidth="2.8"
      strokeLinejoin="round"
    />
    <path d="M12.5 17 V22 M10 19.5 H15" stroke="#fef08a" strokeWidth="2.8" strokeLinecap="round" />
    <circle cx="26.5" cy="17.2" r="1.8" fill="#facc15" stroke="#140702" strokeWidth="1.2" />
    <circle cx="29.8" cy="20" r="1.8" fill="#ef4444" stroke="#140702" strokeWidth="1.2" />
    <circle cx="26.5" cy="22.8" r="1.8" fill="#38bdf8" stroke="#140702" strokeWidth="1.2" />
    <circle cx="23.2" cy="20" r="1.8" fill="#ffffff" stroke="#140702" strokeWidth="1.2" />
  </svg>
);

export const NavSoundCartoonIcon: React.FC<{ enabled: boolean; className?: string }> = ({
  enabled,
  className = 'w-5 h-5',
}) => (
  <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
    <path
      d="M7 15 H14 L23 8 V32 L14 25 H7 Z"
      fill={enabled ? '#facc15' : '#64748b'}
      stroke="#140702"
      strokeWidth="2.8"
      strokeLinejoin="round"
    />
    {enabled ? (
      <>
        <path d="M27.5 15 C30 17, 30 23, 27.5 25" fill="none" stroke="#4ade80" strokeWidth="2.8" strokeLinecap="round" />
        <path d="M31.5 11.5 C35.5 15, 35.5 25, 31.5 28.5" fill="none" stroke="#38bdf8" strokeWidth="2.8" strokeLinecap="round" />
      </>
    ) : (
      <path d="M27 15 L35 25 M35 15 L27 25" stroke="#ef4444" strokeWidth="3.2" strokeLinecap="round" />
    )}
  </svg>
);

export const NavLoginCartoonIcon: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
    <circle cx="20" cy="20" r="14" fill="#16a34a" stroke="#140702" strokeWidth="2.8" />
    <path d="M12 20 H25 M20 14.5 L26 20 L20 25.5" fill="none" stroke="#fef08a" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);

export const AdCompanyCartoonIcon: React.FC<IconProps> = ({ className = 'w-6 h-6' }) => (
  <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
    <rect x="7" y="13" width="26" height="21" rx="2.5" fill="#10b981" stroke="#140702" strokeWidth="2.6" />
    <path d="M5 14 L8 6 H32 L35 14 Z" fill="#facc15" stroke="#140702" strokeWidth="2.6" strokeLinejoin="round" />
    <rect x="11" y="18" width="6" height="6" rx="1" fill="#bae6fd" stroke="#140702" strokeWidth="2" />
    <rect x="23" y="18" width="6" height="6" rx="1" fill="#bae6fd" stroke="#140702" strokeWidth="2" />
    <rect x="16" y="25" width="8" height="9" rx="1" fill="#78350f" stroke="#140702" strokeWidth="2" />
  </svg>
);

export const AdChartCartoonIcon: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
    <rect x="5" y="6" width="30" height="28" rx="5" fill="#064e3b" stroke="#fde047" strokeWidth="2.4" />
    <rect x="10" y="21" width="5" height="9" rx="1.2" fill="#38bdf8" stroke="#140702" strokeWidth="1.6" />
    <rect x="17.5" y="15" width="5" height="15" rx="1.2" fill="#facc15" stroke="#140702" strokeWidth="1.6" />
    <rect x="25" y="10" width="5" height="20" rx="1.2" fill="#4ade80" stroke="#140702" strokeWidth="1.6" />
  </svg>
);

export const AdPixWalletCartoonIcon: React.FC<IconProps> = ({ className = 'w-5 h-5' }) => (
  <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
    <rect x="5" y="10" width="28" height="21" rx="4" fill="#16a34a" stroke="#140702" strokeWidth="2.6" />
    <rect x="23" y="16" width="12" height="9" rx="2.5" fill="#facc15" stroke="#140702" strokeWidth="2.2" />
    <circle cx="28" cy="20.5" r="1.8" fill="#140702" />
    <circle cx="14" cy="20.5" r="5" fill="#fef08a" stroke="#140702" strokeWidth="2" />
    <path d="M14 17.5 V23.5" stroke="#15803d" strokeWidth="2" strokeLinecap="round" />
  </svg>
);

export const AdBillboardCartoonIcon: React.FC<IconProps> = ({ className = 'w-8 h-8' }) => (
  <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
    <rect x="14" y="30" width="4" height="12" fill="#94a3b8" stroke="#140702" strokeWidth="2.4" />
    <rect x="30" y="30" width="4" height="12" fill="#94a3b8" stroke="#140702" strokeWidth="2.4" />
    <rect x="5" y="8" width="38" height="23" rx="4" fill="#facc15" stroke="#140702" strokeWidth="3" />
    <rect x="9" y="12" width="30" height="15" rx="2" fill="#0284c7" stroke="#140702" strokeWidth="2" />
    <circle cx="16" cy="17.5" r="3.2" fill="#fde047" />
    <path d="M10 25 L20 19 L27 23 L33 17 L38 25 Z" fill="#10b981" />
  </svg>
);

export const AdMotoBoxCartoonIcon: React.FC<IconProps> = ({ className = 'w-8 h-8' }) => (
  <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
    <path d="M8 14 L14 9 H36 L40 14 Z" fill="#facc15" stroke="#140702" strokeWidth="2.8" strokeLinejoin="round" />
    <rect x="8" y="14" width="32" height="23" rx="4" fill="#ef4444" stroke="#140702" strokeWidth="3" />
    <rect x="13" y="19" width="22" height="12" rx="2" fill="#fef3c7" stroke="#140702" strokeWidth="2" />
    <path d="M17 27 L24 21 L31 27 Z" fill="#f59e0b" />
    <circle cx="24" cy="24.5" r="1.5" fill="#dc2626" />
  </svg>
);

export const AdTrackBannerCartoonIcon: React.FC<IconProps> = ({ className = 'w-8 h-8' }) => (
  <svg viewBox="0 0 48 48" className={className} aria-hidden="true">
    <rect x="8" y="7" width="4" height="34" rx="1.5" fill="#d97706" stroke="#140702" strokeWidth="2.4" />
    <rect x="36" y="7" width="4" height="34" rx="1.5" fill="#d97706" stroke="#140702" strokeWidth="2.4" />
    <rect x="11" y="11" width="26" height="14" rx="2" fill="#16a34a" stroke="#140702" strokeWidth="2.8" />
    <polygon points="24,13 32,18 24,23 16,18" fill="#facc15" />
    <circle cx="24" cy="18" r="2.6" fill="#1d4ed8" />
  </svg>
);

export const AdRocketPackageCartoonIcon: React.FC<IconProps> = ({ className = 'w-6 h-6' }) => (
  <svg viewBox="0 0 40 40" className={className} aria-hidden="true">
    <path d="M24 6 C30 7, 34 11, 33 17 L21 29 L11 19 Z" fill="#facc15" stroke="#140702" strokeWidth="2.6" strokeLinejoin="round" />
    <circle cx="25" cy="15" r="3.5" fill="#38bdf8" stroke="#140702" strokeWidth="2" />
    <path d="M11 23 C8 25, 6 29, 7 33 C11 34, 15 32, 17 29 Z" fill="#f97316" stroke="#140702" strokeWidth="2" />
    <path d="M14 14 L8 15 L12 20 Z" fill="#16a34a" stroke="#140702" strokeWidth="2" />
    <path d="M26 26 L25 32 L20 28 Z" fill="#16a34a" stroke="#140702" strokeWidth="2" />
  </svg>
);
