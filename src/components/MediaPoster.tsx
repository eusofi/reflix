import { useEffect, useRef, useState } from 'react';
import type { MediaItem } from '../types/media';
import {
  PROTECTED_CONTAINER_PROPS,
  PROTECTED_IMAGE_PROPS,
  PROTECTED_MEDIA_STYLE,
  preventImageSaveEvent,
} from '../utils/imageProtection';

interface MediaPosterProps {
  item: MediaItem;
  className?: string;
}

export function MediaPoster({ item, className = '' }: MediaPosterProps) {
  const [imgError, setImgError] = useState(false);
  const [loadedUrl, setLoadedUrl] = useState<string | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);

  const posterUrl = item.posterUrl;

  useEffect(() => {
    setImgError(false);
    const el = imgRef.current;
    if (posterUrl && el && el.complete && el.naturalWidth > 0) {
      setLoadedUrl(posterUrl);
    }
  }, [posterUrl]);

  if (posterUrl && !imgError) {
    const isLoaded = loadedUrl === posterUrl;
    return (
      <div
        {...PROTECTED_CONTAINER_PROPS}
        className="relative h-full w-full select-none overflow-hidden bg-[#dce2ee] dark:bg-[#161820]"
      >
        {!isLoaded && (
          <div
            aria-hidden="true"
            data-testid="poster-mirror-shimmer"
            className="mirror-shimmer pointer-events-none absolute inset-0"
          />
        )}
        <img
          ref={imgRef}
          src={posterUrl}
          alt={`Pôster de ${item.title}`}
          referrerPolicy="no-referrer"
          loading="lazy"
          {...PROTECTED_IMAGE_PROPS}
          onLoad={() => setLoadedUrl(posterUrl)}
          onError={() => setImgError(true)}
          className={`pointer-events-none h-full w-full select-none object-cover transition-opacity duration-300 ${
            isLoaded ? 'opacity-100' : 'opacity-0'
          } ${className}`}
        />
      </div>
    );
  }

  const from = item.palette?.from ?? '#1a1d24';
  const to = item.palette?.to ?? '#2f3747';
  const accent = item.palette?.accent ?? '#8ab4f8';

  return (
    <div
      onContextMenu={preventImageSaveEvent}
      onDragStart={preventImageSaveEvent}
      className={`relative flex h-full w-full flex-col justify-between overflow-hidden p-4 text-white select-none ${className}`}
      style={{
        ...PROTECTED_MEDIA_STYLE,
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
