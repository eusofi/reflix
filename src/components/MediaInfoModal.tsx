import { useEffect, useState } from 'react';
import { Bookmark, Check, Crown, Download, Lock, Play, X } from 'lucide-react';
import { AnimatePresence, motion } from 'motion/react';
import { useLanguage } from '../i18n/LanguageContext';
import type { MediaItem } from '../types/media';
import {
  PROTECTED_CONTAINER_PROPS,
  PROTECTED_IMAGE_PROPS,
} from '../utils/imageProtection';
import { formatRuntime, formatVoteAverage } from '../utils/media';
import { useResolvedTitleLogo } from '../utils/titleLogoCache';
import { AwardLaurelBadge } from './AwardLaurelBadge';
import { ProtectedTitleLogo } from './ProtectedTitleLogo';

interface MediaInfoModalProps {
  item: MediaItem | null;
  isSaved: boolean;
  isVip?: boolean;
  onClose: () => void;
  onWatch: (item: MediaItem) => void;
  onDownload?: (item: MediaItem) => void;
  onToggleWatchlist: (item: MediaItem) => void;
}

export function MediaInfoModal({
  item,
  isSaved,
  isVip = false,
  onClose,
  onWatch,
  onDownload,
  onToggleWatchlist,
}: MediaInfoModalProps) {
  const { language, t } = useLanguage();
  const [details, setDetails] = useState<MediaItem | null>(item);
  const [logoFailed, setLogoFailed] = useState(false);
  const [showVipNotice, setShowVipNotice] = useState(false);

  useEffect(() => {
    setDetails(item);
    setLogoFailed(false);
    setShowVipNotice(false);
    if (!item) return;

    let active = true;
    fetch(`/api/details/${item.mediaType}/${item.id}?lang=${encodeURIComponent(language)}`)
      .then((res) => (res.ok ? (res.json() as Promise<{ item?: MediaItem }>) : null))
      .then((data) => {
        if (!active || !data?.item) return;
        setDetails(data.item);
      })
      .catch(() => {
        // Keep passed item cleanly
      });

    return () => {
      active = false;
    };
  }, [item, language]);

  useEffect(() => {
    if (!item) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown, true);
    return () => window.removeEventListener('keydown', handleKeyDown, true);
  }, [item, onClose]);

  const current = details ?? item;
  const resolvedLogoUrl = useResolvedTitleLogo(current, language);
  const logoSrc = current?.logoUrl || resolvedLogoUrl;
  const backdrop = current?.backdropUrl || current?.posterUrl;
  const runtimeText = current ? formatRuntime(current.runtime) : null;

  const localizedGenres =
    current?.genreIds
      ?.map((gid) => t.genres[gid])
      .filter((name): name is string => Boolean(name)) ?? [];
  const displayGenres =
    localizedGenres.length > 0 ? localizedGenres : current?.genres ?? [];

  return (
    <AnimatePresence>
      {current && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
        >
            <motion.section
            role="dialog"
            aria-modal="true"
            aria-labelledby="media-info-modal-title"
            initial={{ opacity: 0, y: 12, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 10, scale: 0.97 }}
            transition={{ type: 'spring', stiffness: 340, damping: 28 }}
            className="glass-panel relative flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-3xl shadow-2xl"
          >
            {/* Top Artwork Hero */}
            <div
              {...PROTECTED_CONTAINER_PROPS}
              className="relative aspect-[16/8.6] w-full shrink-0 select-none overflow-hidden bg-[#101218]"
            >
              {backdrop ? (
                <img
                  src={backdrop}
                  alt={current.title}
                  referrerPolicy="no-referrer"
                  {...PROTECTED_IMAGE_PROPS}
                  className="pointer-events-none h-full w-full select-none object-cover object-center"
                />
              ) : (
                <div
                  className="h-full w-full"
                  style={{
                    background: `linear-gradient(135deg, ${
                      current.palette?.from ?? '#1a1e28'
                    } 0%, ${current.palette?.to ?? '#31394d'} 100%)`,
                  }}
                />
              )}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/90 via-black/35 to-black/20"
              />

              <button
                type="button"
                onClick={onClose}
                aria-label={t.closeSearch}
                className="apple-glass-interactive absolute right-4 top-4 z-20 inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/25 bg-black/55 text-white backdrop-blur-md hover:bg-black/80 focus-visible:outline-2 focus-visible:outline-white"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>

              <div className="absolute inset-x-6 bottom-5 z-10 flex flex-col items-start gap-3">
                {logoSrc && !logoFailed ? (
                  <>
                    <h2 id="media-info-modal-title" className="sr-only">
                      {current.title}
                    </h2>
                    <ProtectedTitleLogo
                      src={logoSrc}
                      alt={current.title}
                      align="left"
                      surface="dark"
                      onError={() => setLogoFailed(true)}
                      className="max-h-14 w-auto max-w-[260px] drop-shadow-[0_4px_16px_rgba(0,0,0,0.9)] sm:max-h-16 sm:max-w-[320px]"
                      fallback={
                        <span className="font-display text-2xl font-bold tracking-tight text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)] sm:text-3xl">
                          {current.title}
                        </span>
                      }
                    />
                  </>
                ) : (
                  <h2
                    id="media-info-modal-title"
                    className="font-display text-2xl font-bold tracking-tight text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)] sm:text-3xl"
                  >
                    {current.title}
                  </h2>
                )}

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onWatch(current);
                    }}
                    className="apple-glass-interactive inline-flex h-10 items-center gap-2 rounded-full bg-white px-5 text-sm font-semibold text-[#111317] shadow-lg hover:bg-white/95"
                  >
                    <Play className="h-4 w-4 fill-current" aria-hidden="true" />
                    <span>{t.watchNowButton}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => onToggleWatchlist(current)}
                    aria-pressed={isSaved}
                    className={`apple-glass-interactive inline-flex h-10 items-center gap-2 rounded-full border px-4 text-sm font-medium backdrop-blur-md ${
                      isSaved
                        ? 'border-[#0a84ff]/60 bg-[#007aff]/85 text-white'
                        : 'border-white/25 bg-black/55 text-white hover:bg-black/75'
                    }`}
                  >
                    {isSaved ? (
                      <>
                        <Check className="h-4 w-4" aria-hidden="true" />
                        <span>{t.inMyListButton}</span>
                      </>
                    ) : (
                      <>
                        <Bookmark className="h-4 w-4" aria-hidden="true" />
                        <span>{t.addToListButton}</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    data-testid="info-modal-download-btn"
                    onClick={() => {
                      if (!isVip) {
                        setShowVipNotice(true);
                        return;
                      }
                      onClose();
                      if (onDownload) {
                        onDownload(current);
                      } else {
                        onWatch(current);
                      }
                    }}
                    className="apple-glass-interactive inline-flex h-10 items-center gap-2 rounded-full border border-white/25 bg-black/55 px-4 text-sm font-medium text-white backdrop-blur-md hover:bg-black/75"
                  >
                    {isVip ? (
                      <Download className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Lock className="h-4 w-4 text-amber-300" aria-hidden="true" />
                    )}
                    <span>Download</span>
                  </button>
                </div>
              </div>
            </div>

            {showVipNotice && (
              <div
                role="status"
                data-testid="info-modal-vip-notice"
                className="mx-6 mt-4 flex items-center gap-3 rounded-2xl border border-amber-500/35 bg-amber-500/12 px-4 py-3 text-xs text-amber-800 dark:text-amber-200"
              >
                <Crown className="h-4 w-4 shrink-0 text-amber-500 dark:text-amber-300" aria-hidden="true" />
                <span className="flex-1">
                  O download para o dispositivo é exclusivo para contas VIP. Solicite ao administrador a liberação VIP no seu e-mail Google.
                </span>
              </div>
            )}

            {/* Body */}
            <div className="flex-1 space-y-4 overflow-y-auto p-6">
              <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-[#6e6e73] tabular-nums dark:text-[#b4b9c4] sm:text-sm">
                <span>
                  {current.mediaType === 'tv' ? t.seriesLabel : t.movieLabel}
                </span>
                <span aria-hidden="true">·</span>
                <span>{current.releaseYear}</span>
                {runtimeText && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{runtimeText}</span>
                  </>
                )}
                {current.mediaType === 'tv' && current.seasons && current.seasons.length > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>
                      {current.seasons.length}{' '}
                      {current.seasons.length === 1
                        ? t.seasonLabel.toLowerCase()
                        : t.seasonsLabel}
                    </span>
                  </>
                )}
                {current.voteAverage > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>
                      {t.ratingLabel} {formatVoteAverage(current.voteAverage)}
                    </span>
                  </>
                )}
                {displayGenres.length > 0 && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{displayGenres.slice(0, 3).join(', ')}</span>
                  </>
                )}
              </div>

              {current.tagline && (
                <p className="text-sm italic text-[#6e6e73] dark:text-[#a2a6b0]">
                  {current.tagline}
                </p>
              )}

              <AwardLaurelBadge media={current} />

              {current.overview && (
                <p className="text-sm leading-relaxed text-[#1d1d1f] dark:text-[#e5e5ea]">
                  {current.overview}
                </p>
              )}

              {(current.directorOrCreator || (current.cast && current.cast.length > 0)) && (
                <div className="grid gap-4 border-t border-black/[0.08] pt-4 dark:border-white/[0.09] sm:grid-cols-2">
                  {current.directorOrCreator && (
                    <div>
                      <span className="block text-xs font-medium text-[#6e6e73] dark:text-[#98989d]">
                        {current.mediaType === 'tv' ? t.creationLabel : t.directionLabel}
                      </span>
                      <span className="mt-0.5 block text-sm font-medium text-[#1d1d1f] dark:text-[#f5f5f7]">
                        {current.directorOrCreator}
                      </span>
                    </div>
                  )}

                  {current.cast && current.cast.length > 0 && (
                    <div>
                      <span className="block text-xs font-medium text-[#6e6e73] dark:text-[#98989d]">
                        {t.mainCastLabel}
                      </span>
                      <span className="mt-0.5 block text-sm text-[#3a3a3c] dark:text-[#d1d1d6]">
                        {current.cast
                          .slice(0, 4)
                          .map((person) => person.name)
                          .join(', ')}
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>
          </motion.section>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
