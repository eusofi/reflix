import {
  useCallback,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type ReactNode,
  type Ref,
} from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { computeEdgeFadeMetrics, type EdgeFadeMetrics } from '../utils/platforms';

export interface EdgeFadeHorizontalRailHandle {
  scrollByOffset: (direction: -1 | 1) => void;
  getScrollElement: () => HTMLDivElement | null;
}

interface EdgeFadeHorizontalRailProps {
  children: ReactNode;
  ariaLabel: string;
  showNavButtons?: boolean;
  scrollStepPx?: number;
  className?: string;
  trackClassName?: string;
  fadeMode?: 'dark' | 'adaptive';
  railRef?: Ref<EdgeFadeHorizontalRailHandle>;
  onMetricsChange?: (metrics: EdgeFadeMetrics) => void;
}

export function EdgeFadeHorizontalRail({
  children,
  ariaLabel,
  showNavButtons = false,
  scrollStepPx = 460,
  className = '',
  trackClassName = 'gap-3.5 sm:gap-4',
  fadeMode = 'dark',
  railRef,
  onMetricsChange,
}: EdgeFadeHorizontalRailProps) {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const scrollTimeoutRef = useRef<number | null>(null);
  const [isSwiping, setIsSwiping] = useState(false);
  const [metrics, setMetrics] = useState<EdgeFadeMetrics>({
    showLeftFade: false,
    showRightFade: true,
    progress: 0,
  });

  const updateMetrics = useCallback(() => {
    const el = scrollerRef.current;
    if (!el) return;
    const next = computeEdgeFadeMetrics(
      el.scrollLeft,
      el.scrollWidth,
      el.clientWidth
    );
    setMetrics((prev) => {
      if (
        prev.showLeftFade === next.showLeftFade &&
        prev.showRightFade === next.showRightFade &&
        Math.abs(prev.progress - next.progress) < 0.01
      ) {
        return prev;
      }
      return next;
    });
    onMetricsChange?.(next);
  }, [onMetricsChange]);

  useEffect(() => {
    updateMetrics();
    const el = scrollerRef.current;
    if (!el) return;

    const ro =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => updateMetrics())
        : null;
    ro?.observe(el);

    const raf = window.requestAnimationFrame(() => updateMetrics());
    return () => {
      window.cancelAnimationFrame(raf);
      ro?.disconnect();
    };
  }, [updateMetrics, children]);

  useEffect(() => {
    return () => {
      if (scrollTimeoutRef.current !== null) {
        window.clearTimeout(scrollTimeoutRef.current);
      }
    };
  }, []);

  const handleScroll = useCallback(() => {
    updateMetrics();
    setIsSwiping(true);
    if (scrollTimeoutRef.current !== null) {
      window.clearTimeout(scrollTimeoutRef.current);
    }
    scrollTimeoutRef.current = window.setTimeout(() => {
      setIsSwiping(false);
    }, 280);
  }, [updateMetrics]);

  const scrollByOffset = useCallback(
    (direction: -1 | 1) => {
      const el = scrollerRef.current;
      if (!el) return;
      el.scrollBy({ left: direction * scrollStepPx, behavior: 'smooth' });
    },
    [scrollStepPx]
  );

  useImperativeHandle(
    railRef,
    () => ({
      scrollByOffset,
      getScrollElement: () => scrollerRef.current,
    }),
    [scrollByOffset]
  );

  const leftMaskStop = metrics.showLeftFade ? (isSwiping ? '56px' : '30px') : '0px';
  const rightMaskStop = metrics.showRightFade ? (isSwiping ? '72px' : '46px') : '0px';
  const edgeMask = `linear-gradient(to right, transparent 0%, #000 ${leftMaskStop}, #000 calc(100% - ${rightMaskStop}), transparent 100%)`;

  return (
    <div className={`group/rail relative ${className}`}>
      <div
        ref={scrollerRef}
        onScroll={handleScroll}
        role="region"
        aria-label={ariaLabel}
        data-swiping={isSwiping ? 'true' : 'false'}
        data-left-fade={metrics.showLeftFade ? 'true' : 'false'}
        data-right-fade={metrics.showRightFade ? 'true' : 'false'}
        style={{
          WebkitMaskImage: edgeMask,
          maskImage: edgeMask,
        }}
        className={`no-scrollbar flex snap-x snap-proximity overflow-x-auto scroll-smooth pb-1.5 pt-0.5 ${trackClassName}`}
      >
        {children}
      </div>

      {showNavButtons && metrics.showLeftFade && (
        <button
          type="button"
          onClick={() => scrollByOffset(-1)}
          aria-label={`Rolar ${ariaLabel} para a esquerda`}
          className="absolute left-2 top-1/2 z-30 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-black/70 text-white opacity-0 shadow-lg backdrop-blur-md transition-all duration-200 hover:bg-black/90 group-hover/rail:opacity-100 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-[#007aff] sm:inline-flex"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden="true" />
        </button>
      )}

      {showNavButtons && metrics.showRightFade && (
        <button
          type="button"
          onClick={() => scrollByOffset(1)}
          aria-label={`Rolar ${ariaLabel} para a direita`}
          className="absolute right-2 top-1/2 z-30 hidden h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-white/20 bg-black/70 text-white opacity-0 shadow-lg backdrop-blur-md transition-all duration-200 hover:bg-black/90 group-hover/rail:opacity-100 focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-[#007aff] sm:inline-flex"
        >
          <ChevronRight className="h-4 w-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}
