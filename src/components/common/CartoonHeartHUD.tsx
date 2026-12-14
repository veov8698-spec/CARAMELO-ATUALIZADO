import React from 'react';

export interface CartoonHeartIconProps {
  active: boolean;
  isBreaking?: boolean;
  isHealing?: boolean;
  lowLife?: boolean;
  size?: 'lg' | 'md' | 'sm';
  /** Se verdadeiro, aplica leve borda branca ao redor do contorno escuro para contrastar no painel preto */
  blackBackdrop?: boolean;
}

/**
 * Coração rústico estilo HQ/cartoon do Caramelo Run com contorno escuro grosso,
 * rachaduras de impacto, fragmentos voadores e animação de quebra ao meio caindo.
 */
export const CartoonHeartIcon: React.FC<CartoonHeartIconProps> = React.memo(({
  active,
  isBreaking = false,
  isHealing = false,
  lowLife = false,
  size = 'lg',
  blackBackdrop = true,
}) => {
  const sizeClass =
    size === 'lg'
      ? 'w-6 h-6 sm:w-7 sm:h-7'
      : size === 'md'
      ? 'w-4 h-4 sm:w-[19px] sm:h-[19px]'
      : 'w-3.5 h-3.5 sm:w-[17px] sm:h-[17px]';

  return (
    <div
      className={`relative ${sizeClass} flex items-center justify-center flex-shrink-0 select-none transition-transform duration-200 will-change-transform ${
        isBreaking
          ? 'scale-125 -translate-y-0.5 z-30 heart-shatter-pop'
          : isHealing
          ? 'scale-125 -translate-y-0.5 z-20'
          : active
          ? lowLife
            ? 'scale-105'
            : 'scale-100'
          : 'scale-90 opacity-75'
      }`}
    >
      {isHealing && (
        <div
          className="absolute -inset-1 rounded-full animate-ping pointer-events-none"
          style={{
            background: 'radial-gradient(circle, rgba(253,224,71,0.75) 0%, rgba(253,224,71,0) 72%)',
          }}
        />
      )}

      {isBreaking && (
        <div className="pointer-events-none absolute inset-0 overflow-visible z-30">
          <span className="heart-shard heart-shard-tl" />
          <span className="heart-shard heart-shard-tr" />
          <span className="heart-shard heart-shard-bl" />
          <span className="heart-shard heart-shard-br" />
          <span className="heart-impact-ring" />
        </div>
      )}

      <svg
        viewBox="0 0 46 44"
        className="w-full h-full overflow-visible"
      >
        {/* Explosão pontiaguda rústica atrás ao perder vida */}
        {isBreaking && (
          <g>
            <polygon
              points="23,0 28,9 39,2 35,13 46,11 39,21 46,29 36,31 40,41 29,36 23,44 17,36 6,41 10,31 0,29 7,21 0,11 11,13 7,2 18,9"
              fill="#ff2430"
              stroke="#09090b"
              strokeWidth="1.5"
            />
            <polygon
              points="23,4 27,11 35,6 32,14 41,13 35,21 41,27 33,28 36,37 27,32 23,39 19,32 10,37 13,28 5,27 11,21 5,13 14,14 11,6 19,11"
              fill="#09090b"
            />
          </g>
        )}

        {/* Aura clara externa para destacar em fundos pretos */}
        {blackBackdrop && !isBreaking && (
          <path
            d="M23 39.2 C19.5 36.8 3.6 26.2 3.6 14.3 C3.6 7.3 9.2 2.8 15.3 2.8 C19.0 2.8 21.5 4.9 23 7.6 C24.5 4.9 27.0 2.8 30.7 2.8 C36.8 2.8 42.4 7.3 42.4 14.3 C42.4 26.2 26.5 36.8 23 39.2 Z"
            fill="none"
            stroke={active ? '#fffbeb' : '#52525b'}
            strokeWidth={active ? '4.8' : '3.0'}
            strokeLinejoin="round"
            opacity={active ? 0.92 : 0.48}
          />
        )}

        {isBreaking ? (
          /* Coração Rústico Partido em 2 Metades Caindo + Fissura Central */
          <g>
            {/* Metade Esquerda estilhaçada que quebra e cai */}
            <g className="heart-split-left-fall">
              <path
                d="M23 7.6 C21.5 4.9 19.0 2.8 15.3 2.8 C9.2 2.8 3.6 7.3 3.6 14.3 C3.6 26.2 23 39.2 23 39.2 L20 26.5 L25 22 L19 15.5 Z"
                fill="#ef233c"
                stroke="#09090b"
                strokeWidth="3.2"
                strokeLinejoin="round"
              />
              <ellipse
                cx="12.6"
                cy="11.4"
                rx="3.4"
                ry="1.9"
                transform="rotate(-26 12.6 11.4)"
                fill="#ffffff"
              />
              <path
                d="M11 22 L16 20 L18 24"
                fill="none"
                stroke="#09090b"
                strokeWidth="1.9"
                strokeLinecap="round"
              />
            </g>

            {/* Metade Direita estilhaçada que quebra e cai */}
            <g className="heart-split-right-fall">
              <path
                d="M23 7.6 C24.5 4.9 27.0 2.8 30.7 2.8 C36.8 2.8 42.4 7.3 42.4 14.3 C42.4 26.2 23 39.2 23 39.2 L20.8 26.5 L26 21.5 L20 15.5 Z"
                fill="#b91c1c"
                stroke="#09090b"
                strokeWidth="3.2"
                strokeLinejoin="round"
              />
              <ellipse
                cx="31.2"
                cy="11.4"
                rx="2.3"
                ry="1.3"
                transform="rotate(-16 31.2 11.4)"
                fill="#ffffff"
                opacity="0.72"
              />
              <path
                d="M34 19 L29 22 L31 25"
                fill="none"
                stroke="#09090b"
                strokeWidth="1.9"
                strokeLinecap="round"
              />
            </g>

            {/* Raio de quebra central em branco/amarelo + contorno escuro */}
            <g className="heart-split-crack-bolt">
              <path
                d="M24 5 L18 15 L25.5 21 L20 36"
                fill="none"
                stroke="#09090b"
                strokeWidth="4.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M24 5 L18 15 L25.5 21 L20 36"
                fill="none"
                stroke="#fef08a"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </g>
          </g>
        ) : (
          /* Coração Rústico Cartoon (Ativo = Vermelho Rubi Chanfrado | Vazio = Cinza Escuro Rachado) */
          <g>
            <path
              d="M23 39.2 C19.5 36.8 3.6 26.2 3.6 14.3 C3.6 7.3 9.2 2.8 15.3 2.8 C19.0 2.8 21.5 4.9 23 7.6 C24.5 4.9 27.0 2.8 30.7 2.8 C36.8 2.8 42.4 7.3 42.4 14.3 C42.4 26.2 26.5 36.8 23 39.2 Z"
              fill={active ? '#dc2626' : '#27272a'}
              stroke="#09090b"
              strokeWidth="3.2"
              strokeLinejoin="round"
            />
            {active ? (
              <>
                {/* Sombra inferior rústica */}
                <path
                  d="M23 36.6 C26.2 34.4 39.5 25.0 39.5 14.4 C39.5 9.8 36.5 6.4 31.8 5.6 C34.5 8.5 35.6 13.0 33.4 19.2 C30.8 26.4 25.2 31.4 21.4 34.2 Z"
                  fill="#991b1b"
                  opacity="0.72"
                />
                {/* Miolo vermelho vibrante */}
                <path
                  d="M22.2 32.8 C22.2 32.8 8.0 23.4 8.0 14.2 C8.0 9.6 11.2 6.6 15.1 6.6 C17.8 6.6 20.1 8.2 22.2 10.5 C24.3 8.2 26.6 6.6 29.3 6.6 C32.6 6.6 35.2 8.7 36.0 12.1 C33.8 11.1 30.6 11.4 28.1 13.7 C25.2 16.4 25.5 23.0 22.2 32.8 Z"
                  fill="#ef4444"
                />
                {/* Brilhos cartoon */}
                <ellipse
                  cx="13.4"
                  cy="11.4"
                  rx="3.7"
                  ry="2.0"
                  transform="rotate(-28 13.4 11.4)"
                  fill="#ffffff"
                  opacity="0.94"
                />
                <circle cx="10.2" cy="16.1" r="1.45" fill="#ffffff" opacity="0.9" />
                <ellipse
                  cx="30.8"
                  cy="10.8"
                  rx="2.3"
                  ry="1.25"
                  transform="rotate(-18 30.8 10.8)"
                  fill="#ffffff"
                  opacity="0.82"
                />
                {/* Pequeno entalhe rústico escuro nas bordas */}
                <path
                  d="M7.2 18.2 L9.8 17.5 M38.2 17.0 L35.8 16.5"
                  stroke="#09090b"
                  strokeWidth="1.7"
                  strokeLinecap="round"
                  opacity="0.55"
                />
              </>
            ) : (
              /* Coração perdido vazio com rachadura rústica escura */
              <path
                d="M23.5 8.5 L20.2 16.5 L25.4 22.0 L21.2 34.0 M16.5 19.5 L20.6 18.0"
                fill="none"
                stroke="#09090b"
                strokeWidth="2.3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
          </g>
        )}

        {isHealing && (
          <g>
            <rect
              x="20"
              y="12.5"
              width="6"
              height="15"
              rx="1.4"
              fill="#ffffff"
              stroke="#09090b"
              strokeWidth="1.6"
            />
            <rect
              x="15.5"
              y="17"
              width="15"
              height="6"
              rx="1.4"
              fill="#ffffff"
              stroke="#09090b"
              strokeWidth="1.6"
            />
          </g>
        )}
      </svg>
    </div>
  );
});
