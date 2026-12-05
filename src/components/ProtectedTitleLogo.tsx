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

  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [bitmap, setBitmap] = useState<{
    img: HTMLImageElement;
    w: number;
    h: number;
  } | null>(null);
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
    let cancelled = false;
    setStatus('loading');
    setBitmap(null);

    const img = new Image();
    img.decoding = 'async';

    img.onload = () => {
      if (cancelled) return;
      const w = Math.max(1, img.naturalWidth || 320);
      const h = Math.max(1, img.naturalHeight || 96);
      setBitmap({ img, w, h });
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
      className={`relative inline-flex select-none ${
        align === 'left' ? 'justify-start' : 'justify-center'
      } ${interactiveParent ? 'pointer-events-none' : ''}`}
    >
      <span className="sr-only">{alt}</span>
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={alt}
        draggable={false}
        onContextMenu={(e) => e.preventDefault()}
        onDragStart={(e) => e.preventDefault()}
        className={`pointer-events-none select-none object-contain transition-opacity duration-200 ${
          status === 'ready' ? 'opacity-100' : 'opacity-0'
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
