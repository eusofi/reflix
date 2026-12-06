import type { CSSProperties } from 'react';

interface CardSnowCapProps {
  variant?: 'poster' | 'wide';
  className?: string;
  style?: CSSProperties;
}

export function CardSnowCap({
  variant = 'poster',
  className = '',
  style,
}: CardSnowCapProps) {
  const heightClass =
    variant === 'wide' ? 'h-[14px] sm:h-[17px]' : 'h-[12px] sm:h-[14px]';
  const positionClass =
    style?.left !== undefined ? 'top-0 z-20' : 'inset-x-0 top-0 z-20';

  return (
    <div
      aria-hidden="true"
      data-testid="card-snow-cap"
      style={style}
      className={`pointer-events-none absolute select-none ${positionClass} ${heightClass} ${className}`}
    >
      <svg
        viewBox="0 0 320 22"
        preserveAspectRatio="none"
        className="block h-full w-full drop-shadow-[0_2px_3px_rgba(0,0,0,0.28)]"
      >
        <path
          d="M0,0 H320 V7.5 C304,13.5 290,15.5 271,10.5 C254,6.2 242,16.5 222,15 C204,13.6 194,6.8 175,10.8 C156,14.8 143,18 124,11.2 C106,5.2 91,15.8 72,13.6 C53,11.4 41,6.4 23,11.6 C12,14.8 4.5,11.5 0,8.2 Z"
          fill="#ffffff"
        />
      </svg>
    </div>
  );
}
