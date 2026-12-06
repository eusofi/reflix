import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  readBrowserZoomMetrics,
  resolveSantaHatVisibility,
} from '../utils/brandLogoZoom';

interface ProtectedBrandLogoProps {
  alt?: string;
  className?: string;
  surface?: 'auto' | 'dark' | 'light';
  interactiveParent?: boolean;
  showSantaHat?: boolean | 'auto';
}

const BRAND_LOGO_SRC = '/assets/aistudio/logo_7469b5bc.png';
const SANTA_HAT_SRC = '/assets/santa-hat.png';

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error(`Failed to load ${src}`));
    img.src = src;
  });
}

function useBrowserZoomSantaHat(mode: boolean | 'auto'): boolean {
  const [visible, setVisible] = useState<boolean>(() =>
    resolveSantaHatVisibility(mode)
  );

  useEffect(() => {
    if (mode !== 'auto') {
      setVisible(mode);
      return;
    }

    let dprMediaQuery: MediaQueryList | null = null;
    const sync = () => {
      const next = resolveSantaHatVisibility('auto', readBrowserZoomMetrics());
      setVisible(next);
    };

    const bindDprListener = () => {
      if (dprMediaQuery) {
        dprMediaQuery.removeEventListener('change', onDprChange);
      }
      if (typeof window !== 'undefined' && typeof window.matchMedia === 'function') {
        dprMediaQuery = window.matchMedia(
          `(resolution: ${window.devicePixelRatio || 1}dppx)`
        );
        dprMediaQuery.addEventListener('change', onDprChange);
      }
    };

    const onDprChange = () => {
      sync();
      bindDprListener();
    };

    sync();
    bindDprListener();

    window.addEventListener('resize', sync, { passive: true });
    window.visualViewport?.addEventListener('resize', sync, { passive: true });
    window.visualViewport?.addEventListener('scroll', sync, { passive: true });

    return () => {
      window.removeEventListener('resize', sync);
      window.visualViewport?.removeEventListener('resize', sync);
      window.visualViewport?.removeEventListener('scroll', sync);
      if (dprMediaQuery) {
        dprMediaQuery.removeEventListener('change', onDprChange);
      }
    };
  }, [mode]);

  return visible;
}

/**
 * Renders the REFLIX brand mark onto an HTML5 <canvas>, blocking context menus,
 * drag-saving, text selection, and mobile long-press PNG downloads.
 * Composites the Santa hat only when `showSantaHat` is true or browser zoom is ~50%.
 */
export function ProtectedBrandLogo({
  alt = 'Logo REFLIX',
  className = 'h-7 w-7 sm:h-8 sm:w-8',
  surface = 'auto',
  interactiveParent = false,
  showSantaHat = 'auto',
}: ProtectedBrandLogoProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const hatEnabled = useBrowserZoomSantaHat(showSantaHat);
  const [assets, setAssets] = useState<{
    logo: HTMLImageElement;
    hat: HTMLImageElement | null;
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

    Promise.allSettled([
      loadImage(BRAND_LOGO_SRC),
      hatEnabled ? loadImage(SANTA_HAT_SRC) : Promise.reject(new Error('disabled')),
    ]).then(([logoRes, hatRes]) => {
      if (cancelled) return;
      if (logoRes.status === 'fulfilled') {
        setAssets({
          logo: logoRes.value,
          hat: hatEnabled && hatRes.status === 'fulfilled' ? hatRes.value : null,
        });
      }
    });

    return () => {
      cancelled = true;
    };
  }, [hatEnabled]);

  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !assets) return;

    const baseSize = 128;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(baseSize * dpr);
    canvas.height = Math.round(baseSize * dpr);

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, baseSize, baseSize);

    const onDarkSurface =
      surface === 'dark' ||
      (surface === 'auto' &&
        (isDarkTheme || Boolean(canvas.closest('.platform-theme-dark'))));

    // Draw the stylized R slightly shifted down when wearing the Santa hat
    const logoScale = assets.hat ? 0.8 : 0.92;
    const logoBox = baseSize * logoScale;
    const logoX = (baseSize - logoBox) * 0.56;
    const logoY = assets.hat ? baseSize - logoBox - 4 : (baseSize - logoBox) / 2;

    ctx.save();
    if ('filter' in ctx) {
      ctx.filter = onDarkSurface
        ? 'brightness(1.25) contrast(1.1)'
        : 'brightness(0.35) contrast(1.25)';
    }
    ctx.drawImage(assets.logo, logoX, logoY, logoBox, logoBox);
    ctx.restore();

    if (assets.hat) {
      const hatW = baseSize * 0.72;
      const hatAspect =
        (assets.hat.naturalHeight || 178) / Math.max(1, assets.hat.naturalWidth || 256);
      const hatH = hatW * hatAspect;

      ctx.save();
      // Position the fur brim flush along the top crest of the R, pom-pom on left
      ctx.translate(baseSize * 0.45, baseSize * 0.27);
      ctx.rotate(0.16);
      ctx.shadowColor = 'rgba(0, 0, 0, 0.36)';
      ctx.shadowBlur = 4;
      ctx.shadowOffsetY = 2;
      ctx.drawImage(assets.hat, -hatW * 0.5, -hatH * 0.55, hatW, hatH);
      ctx.restore();
    }
  }, [assets, surface, isDarkTheme]);

  return (
    <span
      data-santa-hat={hatEnabled ? 'visible' : 'hidden'}
      onContextMenu={(e) => e.preventDefault()}
      onDragStart={(e) => e.preventDefault()}
      style={{
        WebkitTouchCallout: 'none',
        WebkitUserSelect: 'none',
        userSelect: 'none',
      }}
      className={`relative inline-flex shrink-0 items-center justify-center select-none ${
        interactiveParent ? 'pointer-events-none' : ''
      } ${className}`}
    >
      <span className="sr-only">{alt}</span>
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={alt}
        draggable={false}
        onContextMenu={(e) => e.preventDefault()}
        onDragStart={(e) => e.preventDefault()}
        className={`pointer-events-none h-full w-full select-none object-contain transition-opacity duration-150 ${
          assets ? 'opacity-100' : 'opacity-0'
        }`}
        style={{
          WebkitTouchCallout: 'none',
          WebkitUserSelect: 'none',
          userSelect: 'none',
        }}
      />
      {!interactiveParent && (
        <span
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
    </span>
  );
}
