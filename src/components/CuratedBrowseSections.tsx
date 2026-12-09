import { useEffect, useMemo, useState } from 'react';
import type { CategoryShelfData } from '../data/catalogCategories';
import { CURATED_CATALOG } from '../data/catalogSeed';
import { useLanguage } from '../i18n/LanguageContext';
import type { MediaItem } from '../types/media';
import {
  buildSeedCategoryShelves,
  type CategoryScope,
} from '../utils/categories';
import {
  filterKidsCategoryShelves,
  filterKidsSafeItems,
} from '../utils/kidsFilter';
import { getMediaKey } from '../utils/media';
import {
  buildSeedRecommendations,
  getDominantTasteGenreId,
  getTopTasteGenreIds,
  type TasteProfile,
} from '../utils/tasteProfile';
import { EdgeFadeHorizontalRail } from './EdgeFadeHorizontalRail';
import { MediaCard } from './MediaCard';
import { SuggestionCardsRail } from './SuggestionCardsRail';

interface CuratedBrowseSectionsProps {
  scope: CategoryScope;
  tasteProfile: TasteProfile;
  watchlistKeys: Set<string>;
  isKids?: boolean;
  onSelectMedia: (item: MediaItem) => void;
  onMoreInfo: (item: MediaItem) => void;
  onToggleWatchlist: (item: MediaItem) => void;
}

export function CuratedBrowseSections({
  scope,
  tasteProfile,
  watchlistKeys,
  isKids = false,
  onSelectMedia,
  onMoreInfo,
  onToggleWatchlist,
}: CuratedBrowseSectionsProps) {
  const { language, t } = useLanguage();

  const kidsSafeCatalog = useMemo(
    () => (isKids ? filterKidsSafeItems(CURATED_CATALOG) : CURATED_CATALOG),
    [isKids]
  );

  const initialShelves = useMemo(
    () => buildSeedCategoryShelves(scope, CURATED_CATALOG, isKids),
    [scope, isKids]
  );
  const [shelves, setShelves] = useState<CategoryShelfData[]>(initialShelves);

  const initialRecs = useMemo(
    () => buildSeedRecommendations(kidsSafeCatalog, tasteProfile, scope, 73),
    [kidsSafeCatalog, tasteProfile, scope]
  );
  const [recommendations, setRecommendations] = useState<MediaItem[]>(initialRecs);

  useEffect(() => {
    setShelves(buildSeedCategoryShelves(scope, CURATED_CATALOG, isKids));
    let active = true;

    fetch(
      `/api/categories?scope=${scope}&lang=${encodeURIComponent(language)}${isKids ? '&kids=1' : ''}`
    )
      .then((res) =>
        res.ok
          ? (res.json() as Promise<{ shelves?: CategoryShelfData[] }>)
          : null
      )
      .then((data) => {
        if (!active || !data?.shelves?.length) return;
        setShelves(
          isKids
            ? filterKidsCategoryShelves(data.shelves, CURATED_CATALOG)
            : data.shelves
        );
      })
      .catch(() => {
        // Keep seed fallback cleanly
      });

    return () => {
      active = false;
    };
  }, [scope, language, isKids]);

  const topGenresKey = useMemo(
    () => getTopTasteGenreIds(tasteProfile, 3).join(','),
    [tasteProfile]
  );
  const excludeKey = useMemo(
    () => tasteProfile.watchedKeys.slice(0, 20).join(','),
    [tasteProfile.watchedKeys]
  );

  useEffect(() => {
    setRecommendations(
      buildSeedRecommendations(kidsSafeCatalog, tasteProfile, scope, 73)
    );
    let active = true;
    const params = new URLSearchParams();
    params.set('scope', scope);
    params.set('lang', language);
    params.set('limit', '73');
    if (isKids) params.set('kids', '1');
    if (topGenresKey) params.set('genres', topGenresKey);
    if (excludeKey) params.set('exclude', excludeKey);

    fetch(`/api/recommendations?${params.toString()}`)
      .then((res) =>
        res.ok ? (res.json() as Promise<{ items?: MediaItem[] }>) : null
      )
      .then((data) => {
        if (!active || !data?.items?.length) return;
        const safeItems = isKids
          ? filterKidsSafeItems(data.items)
          : data.items;
        if (safeItems.length > 0) {
          setRecommendations(safeItems);
        }
      })
      .catch(() => {
        // Keep seed fallback cleanly
      });

    return () => {
      active = false;
    };
  }, [scope, language, isKids, topGenresKey, excludeKey, tasteProfile, kidsSafeCatalog]);

  const dominantGenreId = getDominantTasteGenreId(tasteProfile);
  const dominantGenreLabel = dominantGenreId ? t.genres[dominantGenreId] : null;

  const uniqueRecommendations = useMemo(() => {
    const seen = new Set<string>();
    const out: MediaItem[] = [];
    for (const item of recommendations) {
      const k = getMediaKey(item);
      if (seen.has(k)) continue;
      seen.add(k);
      out.push(item);
    }
    return out;
  }, [recommendations]);

  const primarySuggestions = useMemo(
    () => uniqueRecommendations.slice(0, 12),
    [uniqueRecommendations]
  );
  const closingSuggestions = useMemo(() => {
    const usedKeys = new Set(primarySuggestions.map((m) => getMediaKey(m)));
    const combined: MediaItem[] = [];
    for (const candidate of [
      ...uniqueRecommendations.slice(12, 24),
      ...kidsSafeCatalog.filter((item) => scope === 'all' || item.mediaType === scope),
    ]) {
      const k = getMediaKey(candidate);
      if (usedKeys.has(k)) continue;
      usedKeys.add(k);
      combined.push(candidate);
      if (combined.length >= 12) break;
    }
    return combined;
  }, [uniqueRecommendations, primarySuggestions, scope, kidsSafeCatalog]);

  const extraBottomSuggestions = useMemo(() => {
    const usedKeys = new Set([
      ...primarySuggestions.map((m) => getMediaKey(m)),
      ...closingSuggestions.map((m) => getMediaKey(m)),
    ]);
    const combined: MediaItem[] = [];
    for (const candidate of [
      ...uniqueRecommendations.slice(24, 36),
      ...kidsSafeCatalog.filter((item) => scope === 'all' || item.mediaType === scope),
    ]) {
      const k = getMediaKey(candidate);
      if (usedKeys.has(k)) continue;
      usedKeys.add(k);
      combined.push(candidate);
      if (combined.length >= 12) break;
    }
    return combined;
  }, [uniqueRecommendations, primarySuggestions, closingSuggestions, scope, kidsSafeCatalog]);

  const bottomDiscoveryGridItems = useMemo(() => {
    const pool: MediaItem[] = [];
    const seen = new Set<string>();
    const addCandidate = (candidate: MediaItem) => {
      if (scope !== 'all' && candidate.mediaType !== scope) return;
      const key = getMediaKey(candidate);
      if (seen.has(key)) return;
      seen.add(key);
      pool.push(candidate);
    };

    for (const item of uniqueRecommendations) addCandidate(item);
    for (const shelf of shelves.slice(3)) {
      for (const item of shelf.items) addCandidate(item);
    }
    for (const shelf of shelves.slice(0, 3)) {
      for (const item of shelf.items) addCandidate(item);
    }
    for (const item of kidsSafeCatalog) addCandidate(item);

    return pool.slice(0, 73);
  }, [shelves, uniqueRecommendations, scope, kidsSafeCatalog]);

  const topShelves = shelves.slice(0, 3);
  const midShelves = shelves.slice(3, 7);
  const deepShelves = shelves.slice(7, 11);
  const finalShelves = shelves.slice(11);

  const renderShelf = (shelf: CategoryShelfData) => {
    const translatedTitle = t.categories[shelf.id] || shelf.title;
    const seenKeys = new Set<string>();
    const uniqueShelfItems = shelf.items.filter((item) => {
      const k = getMediaKey(item);
      if (seenKeys.has(k)) return false;
      seenKeys.add(k);
      return true;
    });
    return (
      <section
        key={`${scope}-${shelf.id}`}
        aria-labelledby={`category-heading-${scope}-${shelf.id}`}
        className="space-y-3.5"
      >
        <h2
          id={`category-heading-${scope}-${shelf.id}`}
          className="font-display text-[20px] font-bold tracking-tight text-[#1d1d1f] dark:text-[#f5f5f7] sm:text-2xl"
        >
          {translatedTitle}
        </h2>

        <EdgeFadeHorizontalRail
          ariaLabel={translatedTitle}
          showNavButtons
          fadeMode="adaptive"
          scrollStepPx={520}
          trackClassName="gap-3 sm:gap-3.5"
        >
          {uniqueShelfItems.map((item) => (
            <div
              key={`cat-${scope}-${shelf.id}-${getMediaKey(item)}`}
              className="w-[170px] shrink-0 snap-start sm:w-[208px] md:w-[226px] lg:w-[248px]"
            >
              <MediaCard
                item={item}
                isSaved={watchlistKeys.has(getMediaKey(item))}
                onSelect={onSelectMedia}
                onToggleWatchlist={onToggleWatchlist}
              />
            </div>
          ))}
        </EdgeFadeHorizontalRail>
      </section>
    );
  };

  const bottomDiscoveryTitle =
    scope === 'tv'
      ? t.bottomDiscoverySeries
      : scope === 'movie'
        ? t.bottomDiscoveryMovies
        : t.bottomDiscoveryAll;

  const bottomDiscoveryShelves = useMemo(() => {
    const slices: { id: string; title: string; start: number; end: number }[] = [
      { id: 'discover-all', title: bottomDiscoveryTitle, start: 0, end: 19 },
      { id: 'discover-picks', title: t.bottomDiscoveryPicks, start: 19, end: 37 },
      { id: 'discover-marathon', title: t.bottomDiscoveryMarathon, start: 37, end: 55 },
      { id: 'discover-gems', title: t.bottomDiscoveryHiddenGems, start: 55, end: 73 },
    ];
    return slices
      .map((slice) => ({
        id: slice.id,
        title: slice.title,
        items: bottomDiscoveryGridItems.slice(slice.start, slice.end),
      }))
      .filter((shelf) => shelf.items.length > 0);
  }, [
    bottomDiscoveryGridItems,
    bottomDiscoveryTitle,
    t.bottomDiscoveryPicks,
    t.bottomDiscoveryMarathon,
    t.bottomDiscoveryHiddenGems,
  ]);

  return (
    <div className="space-y-10">
      {topShelves.map(renderShelf)}

      <SuggestionCardsRail
        id={`${scope}-primary`}
        title={
          dominantGenreLabel
            ? t.suggestionsTasteTitle
            : t.suggestionsPrimaryTitle
        }
        subtitle={
          dominantGenreLabel
            ? `${t.suggestionsTasteSubtitlePrefix} ${dominantGenreLabel}`
            : null
        }
        items={primarySuggestions}
        onPlay={onSelectMedia}
        onMoreInfo={onMoreInfo}
      />

      {midShelves.map(renderShelf)}

      <SuggestionCardsRail
        id={`${scope}-closing`}
        title={t.suggestionsClosingTitle}
        items={closingSuggestions}
        onPlay={onSelectMedia}
        onMoreInfo={onMoreInfo}
      />

      {deepShelves.map(renderShelf)}

      {extraBottomSuggestions.length > 0 && (
        <SuggestionCardsRail
          id={`${scope}-discover-more`}
          title={
            scope === 'tv'
              ? t.suggestionsMoreSeriesTitle
              : scope === 'movie'
                ? t.suggestionsMoreMoviesTitle
                : t.suggestionsMoreAllTitle
          }
          items={extraBottomSuggestions}
          onPlay={onSelectMedia}
          onMoreInfo={onMoreInfo}
        />
      )}

      {finalShelves.map(renderShelf)}

      {bottomDiscoveryShelves.length > 0 && (
        <div
          data-testid="expanded-catalog-rails"
          data-count={bottomDiscoveryGridItems.length}
          className="space-y-10"
        >
          {bottomDiscoveryShelves.map((shelf) => (
            <section
              key={`${scope}-${shelf.id}`}
              aria-labelledby={`category-heading-${scope}-${shelf.id}`}
              data-testid="expanded-catalog-rail"
              className="space-y-3.5"
            >
              <h2
                id={`category-heading-${scope}-${shelf.id}`}
                className="font-display text-[20px] font-bold tracking-tight text-[#1d1d1f] dark:text-[#f5f5f7] sm:text-2xl"
              >
                {shelf.title}
              </h2>

              <EdgeFadeHorizontalRail
                ariaLabel={shelf.title}
                showNavButtons
                fadeMode="adaptive"
                scrollStepPx={520}
                trackClassName="gap-3 sm:gap-3.5"
              >
                {shelf.items.map((item) => (
                  <div
                    key={`cat-${scope}-${shelf.id}-${getMediaKey(item)}`}
                    className="w-[170px] shrink-0 snap-start sm:w-[208px] md:w-[226px] lg:w-[248px]"
                  >
                    <MediaCard
                      item={item}
                      isSaved={watchlistKeys.has(getMediaKey(item))}
                      onSelect={onSelectMedia}
                      onToggleWatchlist={onToggleWatchlist}
                    />
                  </div>
                ))}
              </EdgeFadeHorizontalRail>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
