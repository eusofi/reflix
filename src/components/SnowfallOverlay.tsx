import { useEffect, useRef } from 'react';

interface Snowflake {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  phase: number;
  alpha: number;
}

interface SnowfallOverlayProps {
  density?: number;
  className?: string;
}

export function SnowfallOverlay({
  density = 52,
  className = '',
}: SnowfallOverlayProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let width = Math.max(320, window.innerWidth || 1280);
    let height = Math.max(320, window.innerHeight || 720);
    let dpr = Math.min(window.devicePixelRatio || 1, 1.5);

    const resize = () => {
      width = Math.max(320, window.innerWidth || 1280);
      height = Math.max(320, window.innerHeight || 720);
      dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();

    const responsiveCount =
      width < 640 ? Math.max(26, Math.round(density * 0.6)) : density;

    // Seeded Mulberry32 PRNG so flakes scatter naturally across the entire viewport
    let rngState = 0x5f3759df;
    const nextRand = () => {
      rngState = (rngState + 0x6d2b79f5) | 0;
      let t = Math.imul(rngState ^ (rngState >>> 15), 1 | rngState);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };

    const flakes: Snowflake[] = Array.from({ length: responsiveCount }, () => {
      const rx = nextRand();
      const ry = nextRand();
      const rr = nextRand();
      const rvy = nextRand();
      const rvx = nextRand();
      const rphase = nextRand();
      const ralpha = nextRand();
      return {
        x: rx * width,
        y: ry * height,
        r: 1.4 + rr * 2.2,
        vy: 0.42 + rvy * 0.72,
        vx: (rvx - 0.5) * 0.25,
        phase: rphase * Math.PI * 2,
        alpha: 0.45 + ralpha * 0.45,
      };
    });

    const drawFrame = (timeSec: number) => {
      ctx.clearRect(0, 0, width, height);
      const isDark = document.documentElement.classList.contains('dark');

      for (let i = 0; i < flakes.length; i += 1) {
        const flake = flakes[i];
        const drawX =
          flake.x + Math.sin(timeSec * 0.85 + flake.phase) * (6 + flake.r * 2);
        const drawY = flake.y;

        ctx.beginPath();
        ctx.arc(drawX, drawY, flake.r, 0, Math.PI * 2);
        if (isDark) {
          ctx.fillStyle = `rgba(255, 255, 255, ${flake.alpha.toFixed(3)})`;
          ctx.shadowColor = 'rgba(255, 255, 255, 0.45)';
          ctx.shadowBlur = flake.r * 1.8;
        } else {
          ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(0.95, flake.alpha + 0.15).toFixed(3)})`;
          ctx.shadowColor = 'rgba(100, 116, 139, 0.35)';
          ctx.shadowBlur = flake.r * 1.4;
        }
        ctx.fill();
      }
      ctx.shadowBlur = 0;
    };

    if (prefersReducedMotion) {
      drawFrame(0);
      window.addEventListener('resize', resize, { passive: true });
      return () => {
        window.removeEventListener('resize', resize);
      };
    }

    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dtScale = Math.min(2.4, Math.max(0.4, (now - lastTs) / 16.67));
      lastTs = now;

      for (let i = 0; i < flakes.length; i += 1) {
        const f = flakes[i];
        f.y += f.vy * dtScale;
        f.x += f.vx * dtScale;

        if (f.y > height + 8) {
          f.y = -8;
          f.x = (f.x + width * 0.37) % width;
        }
        if (f.x < -16) f.x = width + 16;
        if (f.x > width + 16) f.x = -16;
      }

      drawFrame(now * 0.001);
      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);
    window.addEventListener('resize', resize, { passive: true });

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, [density]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      data-testid="snowfall-overlay"
      className={`pointer-events-none fixed inset-0 z-50 h-full w-full select-none ${className}`}
    />
  );
}
