import { Bookmark, Check } from 'lucide-react';
import type { MediaItem } from '../types/media';
import { PROTECTED_CONTAINER_PROPS } from '../utils/imageProtection';
import { CardSnowCap } from './CardSnowCap';
import { MediaPoster } from './MediaPoster';

interface MediaCardProps {
  item: MediaItem;
  isSaved: boolean;
  onSelect: (item: MediaItem) => void;
  onToggleWatchlist: (item: MediaItem) => void;
  className?: string;
}

export function MediaCard({
  item,
  isSaved,
  onSelect,
  onToggleWatchlist,
  className = '',
}: MediaCardProps) {
  return (
    <article
      {...PROTECTED_CONTAINER_PROPS}
      className={`apple-glass-card group relative aspect-[2/3] w-full overflow-hidden rounded-[2px] bg-[#18191d] ring-1 ring-black/[0.08] hover:ring-black/25 dark:ring-white/[0.12] dark:hover:ring-white/30 ${className}`}
    >
      <button
        type="button"
        onClick={() => onSelect(item)}
        aria-label={`Assistir ${item.title}`}
        className="block h-full w-full overflow-hidden rounded-[2px] text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#007aff]"
      >
        <MediaPoster
          item={item}
          className="h-full w-full transition-transform duration-300 ease-out group-hover:scale-[1.035]"
        />
      </button>

      <CardSnowCap variant="poster" />

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onToggleWatchlist(item);
        }}
        aria-pressed={isSaved}
        aria-label={
          isSaved
            ? `Remover ${item.title} da minha lista`
            : `Adicionar ${item.title} à minha lista`
        }
        className={`apple-glass-interactive absolute right-2 top-2.5 z-30 inline-flex h-8 w-8 items-center justify-center rounded-full border backdrop-blur-md focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-white ${
          isSaved
            ? 'border-[#0a84ff]/60 bg-[#007aff]/90 text-white opacity-100'
            : 'border-white/20 bg-black/65 text-white/90 opacity-0 hover:bg-black/85 group-hover:opacity-100 group-focus-within:opacity-100'
        }`}
      >
        {isSaved ? (
          <Check className="h-3.5 w-3.5" aria-hidden="true" />
        ) : (
          <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
        )}
      </button>
    </article>
  );
}
