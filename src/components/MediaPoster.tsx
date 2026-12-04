import { useState } from 'react';
import type { MediaItem } from '../types/media';

interface MediaPosterProps {
  item: MediaItem;
  className?: string;
}

export function MediaPoster({ item, className = '' }: MediaPosterProps) {
  const [imgError, setImgError] = useState(false);

  if (item.posterUrl && !imgError) {
    return (
      <img
        src={item.posterUrl}
        alt={`Pôster de ${item.title}`}
        referrerPolicy="no-referrer"
        loading="lazy"
        onError={() => setImgError(true)}
        className={`h-full w-full object-cover ${className}`}
      />
    );
  }

  const from = item.palette?.from ?? '#1a1d24';
  const to = item.palette?.to ?? '#2f3747';
  const accent = item.palette?.accent ?? '#8ab4f8';

  return (
    <div
      className={`relative flex h-full w-full flex-col justify-between overflow-hidden p-4 text-white select-none ${className}`}
      style={{
        background: `linear-gradient(155deg, ${from} 0%, ${to} 100%)`,
      }}
      aria-label={`Pôster ilustrado de ${item.title}`}
    >
      <svg
        className="pointer-events-none absolute -right-10 -top-10 h-44 w-44 opacity-20"
        viewBox="0 0 160 160"
        fill="none"
        aria-hidden="true"
      >
        <circle cx="80" cy="80" r="64" stroke={accent} strokeWidth="1.25" />
        <circle cx="80" cy="80" r="42" stroke={accent} strokeWidth="1" />
        <circle cx="80" cy="80" r="20" stroke={accent} strokeWidth="0.75" />
      </svg>

      <div className="relative z-10 flex items-center justify-between text-[11px] font-medium tracking-wide text-white/75">
        <span>{item.mediaType === 'tv' ? 'Série' : 'Filme'}</span>
        <span className="font-mono tabular-nums">{item.releaseYear}</span>
      </div>

      <div className="relative z-10 mt-auto">
        <div
          className="mb-2.5 h-0.5 w-8 rounded-full"
          style={{ backgroundColor: accent }}
        />
        <p className="font-display text-base font-semibold leading-snug tracking-tight text-white line-clamp-3">
          {item.title}
        </p>
        {item.genres.length > 0 && (
          <p className="mt-1.5 text-[11px] text-white/70 line-clamp-1">
            {item.genres.slice(0, 2).join(' · ')}
          </p>
        )}
      </div>
    </div>
  );
}
