import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { motion } from 'motion/react';
import { useLanguage } from '../i18n/LanguageContext';
import type { MediaItem } from '../types/media';
import { filterKidsSafeItems } from '../utils/kidsFilter';
import { getMediaKey } from '../utils/media';
import {
  EdgeFadeHorizontalRail,
  type EdgeFadeHorizontalRailHandle,
} from './EdgeFadeHorizontalRail';
import { PROTECTED_CONTAINER_PROPS } from '../utils/imageProtection';
import { CardSnowCap } from './CardSnowCap';
import { MediaPoster } from './MediaPoster';

type TopTenFilter = 'all' | 'movie' | 'tv';

interface TopTenSectionProps {
  isKids?: boolean;
  onSelect: (item: MediaItem) => void;
}

export function TopTenSection({ isKids = false, onSelect }: TopTenSectionProps) {
  const { language, t } = useLanguage();
  const [filter, setFilter] = useState<TopTenFilter>('all');
  const [items, setItems] = useState<MediaItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const railRef = useRef<EdgeFadeHorizontalRailHandle>(null);

  const filterOptions: { id: TopTenFilter; label: string }[] = [
    { id: 'all', label: t.top10All },
    { id: 'movie', label: t.top10Movies },
    { id: 'tv', label: t.top10Series },
  ];

  useEffect(() => {
    let active = true;
    setLoading(true);

    fetch(
      `/api/top10?type=${filter}&lang=${encodeURIComponent(language)}${isKids ? '&kids=1' : ''}`
    )
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { items?: MediaItem[] } | null) => {
        if (!active) return;
        const raw = data?.items ?? [];
        const safe = isKids ? filterKidsSafeItems(raw) : raw;
        setItems(safe.slice(0, 10));
      })
      .catch(() => {
        if (!active) return;
        setItems([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [filter, language, isKids]);

  return (
    <section aria-labelledby="top10-heading" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2
            id="top10-heading"
            className="font-display text-[20px] font-bold tracking-tight text-[#1d1d1f] dark:text-[#f2f3f5] sm:text-2xl"
          >
            {t.top10Title}
          </h2>
        </div>

        <div className="flex items-center gap-2">
          <div
            role="group"
            aria-label={t.top10Title}
            className="glass-panel flex items-center gap-0.5 rounded-xl p-1"
          >
            {filterOptions.map((option) => {
              const isSelected = filter === option.id;
              return (
                <button
                  key={option.id}
                  type="button"
                  onClick={() => setFilter(option.id)}
                  aria-pressed={isSelected}
                  className={`relative rounded-lg px-3 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#007aff] ${
                    isSelected
                      ? 'text-[#1d1d1f] dark:text-[#f2f3f5]'
                      : 'text-[#6e6e73] hover:text-[#1d1d1f] dark:text-[#98989d] dark:hover:text-[#f2f3f5]'
                  }`}
                >
                  {isSelected && (
                    <motion.span
                      layoutId="top10-glass-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                      className="glass-active-pill absolute inset-0 rounded-lg"
                      aria-hidden="true"
                    />
                  )}
                  <span className="relative z-10">{option.label}</span>
                </button>
              );
            })}
          </div>

          <div className="hidden sm:flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => railRef.current?.scrollByOffset(-1)}
              aria-label="Rolar Top 10 para a esquerda"
              className="apple-glass-interactive glass-panel inline-flex h-8 w-8 items-center justify-center rounded-xl text-[#1d1d1f] hover:bg-white/80 dark:text-[#f2f3f5] dark:hover:bg-white/[0.1]"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => railRef.current?.scrollByOffset(1)}
              aria-label="Rolar Top 10 para a direita"
              className="apple-glass-interactive glass-panel inline-flex h-8 w-8 items-center justify-center rounded-xl text-[#1d1d1f] hover:bg-white/80 dark:text-[#f2f3f5] dark:hover:bg-white/[0.1]"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {loading ? (
        <div
          aria-label="Carregando Top 10"
          data-testid="top10-loading-skeleton"
          className="flex gap-4 overflow-hidden pb-2 sm:gap-5"
        >
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="relative w-[220px] shrink-0 pl-[50px] sm:w-[258px] sm:pl-[60px] lg:w-[282px] lg:pl-[66px]"
            >
              <span
                aria-hidden="true"
                className={`top10-rank-num pointer-events-none absolute bottom-0 z-10 select-none text-[96px] opacity-55 sm:text-[112px] lg:text-[122px] ${
                  idx === 0 ? 'left-4 sm:left-5 lg:left-6' : 'left-0.5'
                }`}
              >
                {idx + 1}
              </span>
              <div className="mirror-shimmer relative z-20 aspect-[2/3] rounded-[2px] ring-1 ring-black/[0.08] dark:ring-white/[0.12]" />
            </div>
          ))}
        </div>
      ) : (
        <EdgeFadeHorizontalRail
          railRef={railRef}
          ariaLabel="Top 10 hoje"
          fadeMode="adaptive"
          scrollStepPx={520}
          trackClassName="gap-4 sm:gap-5"
        >
          {items.map((item, idx) => {
            const rank = idx + 1;
            const isTen = rank === 10;
            return (
              <div
                key={`top10-${filter}-${getMediaKey(item)}`}
                className={`group relative snap-start shrink-0 ${
                  isTen
                    ? 'w-[252px] pl-[82px] sm:w-[294px] sm:pl-[96px] lg:w-[322px] lg:pl-[104px]'
                    : 'w-[220px] pl-[50px] sm:w-[258px] sm:pl-[60px] lg:w-[282px] lg:pl-[66px]'
                }`}
              >
                <span
                  aria-hidden="true"
                  className={`top10-rank-num pointer-events-none absolute bottom-0 z-10 select-none transition-transform duration-200 ease-out group-hover:-translate-y-1 ${
                    isTen
                      ? 'left-0 text-[82px] tracking-[-0.065em] sm:text-[96px] lg:text-[106px]'
                      : rank === 1
                        ? 'left-4 text-[96px] sm:left-5 sm:text-[112px] lg:left-6 lg:text-[122px]'
                        : 'left-0.5 text-[96px] sm:text-[112px] lg:text-[122px]'
                  }`}
                >
                  {rank}
                </span>

                <button
                  {...PROTECTED_CONTAINER_PROPS}
                  type="button"
                  onClick={() => onSelect(item)}
                  aria-label={`#${rank} no Top 10: Assistir ${item.title}`}
                  className="apple-glass-card relative z-20 block aspect-[2/3] w-full overflow-hidden rounded-[2px] bg-[#18191d] ring-1 ring-black/[0.08] hover:ring-black/25 focus-visible:outline-2 focus-visible:outline-[#007aff] dark:ring-white/[0.12] dark:hover:ring-white/30"
                >
                  <MediaPoster
                    item={item}
                    className="h-full w-full transition-transform duration-300 ease-out group-hover:scale-[1.035]"
                  />
                  <CardSnowCap variant="poster" />
                </button>
              </div>
            );
          })}
        </EdgeFadeHorizontalRail>
      )}
    </section>
  );
}
