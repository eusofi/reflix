import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import {
  adaptDarkLogoPixelsForDarkSurface,
  analyzeTitleLogoContrast,
} from '../utils/titleLogoContrast';

interface ProtectedTitleLogoProps {
  src: string;
  alt: string;
  className?: string;
  align?: 'center' | 'left';
  surface?: 'auto' | 'dark' | 'light';
  interactiveParent?: boolean;
  onError?: () => void;
  fallback?: ReactNode;
}

interface CachedLogoBitmap {
  img: HTMLImageElement;
  w: number;
  h: number;
}

const LOGO_BITMAP_CACHE = new Map<string, CachedLogoBitmap>();

/**
 * Renders official movie/series title logos onto an HTML5 canvas through a
 * same-origin proxy with pointer, context-menu, drag, and mobile touch-callout
 * protections so users cannot right-click or long-press to download the PNG.
 */
export function ProtectedTitleLogo({
  src,
  alt,
  className = '',
  align = 'center',
  surface = 'auto',
  interactiveParent = false,
  onError,
  fallback = null,
}: ProtectedTitleLogoProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;

  const initialCached = LOGO_BITMAP_CACHE.get(src) ?? null;
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>(
    initialCached ? 'ready' : 'loading'
  );
  const [bitmap, setBitmap] = useState<CachedLogoBitmap | null>(initialCached);
  const [isDarkTheme, setIsDarkTheme] = useState<boolean>(() =>
    typeof document !== 'undefined' &&
    document.documentElement.classList.contains('dark')
  );

  useEffect(() => {
    if (typeof document === 'undefined' || typeof MutationObserver === 'undefined') {
      return;
    }
    const syncTheme = () => {
      setIsDarkTheme(document.documentElement.classList.contains('dark'));
    };
    syncTheme();
    const observer = new MutationObserver(syncTheme);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ['class'],
    });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const cached = LOGO_BITMAP_CACHE.get(src);
    if (cached) {
      setBitmap(cached);
      setStatus('ready');
      return;
    }

    let cancelled = false;
    setStatus('loading');
    setBitmap(null);

    const img = new Image();
    img.decoding = 'async';

    img.onload = () => {
      if (cancelled) return;
      const w = Math.max(1, img.naturalWidth || 320);
      const h = Math.max(1, img.naturalHeight || 96);
      const entry = { img, w, h };
      if (LOGO_BITMAP_CACHE.size > 80) {
        const oldestKey = LOGO_BITMAP_CACHE.keys().next().value;
        if (oldestKey) LOGO_BITMAP_CACHE.delete(oldestKey);
      }
      LOGO_BITMAP_CACHE.set(src, entry);
      setBitmap(entry);
      setStatus('ready');
    };

    img.onerror = () => {
      if (cancelled) return;
      setStatus('error');
      onErrorRef.current?.();
    };

    img.src = `/api/title-logo?url=${encodeURIComponent(src)}`;

    return () => {
      cancelled = true;
    };
  }, [src]);

  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !bitmap) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(bitmap.w * dpr);
    canvas.height = Math.round(bitmap.h * dpr);

    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, bitmap.w, bitmap.h);
    ctx.drawImage(bitmap.img, 0, 0, bitmap.w, bitmap.h);

    const onDarkSurface =
      surface === 'dark' ||
      (surface === 'auto' &&
        (isDarkTheme || Boolean(canvas.closest('.platform-theme-dark'))));

    if (onDarkSurface) {
      try {
        const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const stats = analyzeTitleLogoContrast(imgData.data);
        if (stats.isPredominantlyDark) {
          adaptDarkLogoPixelsForDarkSurface(imgData.data);
          ctx.putImageData(imgData, 0, 0);
        }
      } catch {
        // Ignore if canvas readback fails
      }
    }
  }, [bitmap, surface, isDarkTheme]);

  if (status === 'error') {
    return <>{fallback}</>;
  }

  const ratio = bitmap ? `${bitmap.w} / ${bitmap.h}` : '16 / 5';

  return (
    <div
      onContextMenu={(e) => e.preventDefault()}
      onDragStart={(e) => e.preventDefault()}
      style={{
        WebkitTouchCallout: 'none',
        WebkitUserSelect: 'none',
        userSelect: 'none',
      }}
      className={`relative inline-flex select-none items-center ${
        align === 'left' ? 'justify-start' : 'justify-center'
      } ${interactiveParent ? 'pointer-events-none' : ''}`}
    >
      <span className="sr-only">{alt}</span>
      {status === 'loading' && fallback ? (
        <div className="flex items-center justify-center">{fallback}</div>
      ) : null}
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={alt}
        draggable={false}
        onContextMenu={(e) => e.preventDefault()}
        onDragStart={(e) => e.preventDefault()}
        className={`pointer-events-none select-none object-contain transition-opacity duration-200 ${
          status === 'ready'
            ? 'opacity-100'
            : fallback
              ? 'pointer-events-none absolute inset-0 opacity-0'
              : 'opacity-0'
        } ${className}`}
        style={{
          aspectRatio: ratio,
          WebkitTouchCallout: 'none',
          WebkitUserSelect: 'none',
        }}
      />
      {!interactiveParent && (
        <div
          aria-hidden="true"
          onContextMenu={(e) => e.preventDefault()}
          onDragStart={(e) => e.preventDefault()}
          style={{
            WebkitTouchCallout: 'none',
            WebkitUserSelect: 'none',
            userSelect: 'none',
          }}
          className="absolute inset-0 z-10 select-none bg-transparent"
        />
      )}
    </div>
  );
}
