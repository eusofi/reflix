import { useEffect, useMemo, useState } from 'react';
import type { CategoryShelfData } from '../data/catalogCategories';
import { CURATED_CATALOG } from '../data/catalogSeed';
import { useLanguage } from '../i18n/LanguageContext';
import type { MediaItem } from '../types/media';
import {
  buildSeedCategoryShelves,
  type CategoryScope,
} from '../utils/categories';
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
  onSelectMedia: (item: MediaItem) => void;
  onMoreInfo: (item: MediaItem) => void;
  onToggleWatchlist: (item: MediaItem) => void;
}

export function CuratedBrowseSections({
  scope,
  tasteProfile,
  watchlistKeys,
  onSelectMedia,
  onMoreInfo,
  onToggleWatchlist,
}: CuratedBrowseSectionsProps) {
  const { language, t } = useLanguage();

  const initialShelves = useMemo(
    () => buildSeedCategoryShelves(scope),
    [scope]
  );
  const [shelves, setShelves] = useState<CategoryShelfData[]>(initialShelves);

  const initialRecs = useMemo(
    () => buildSeedRecommendations(CURATED_CATALOG, tasteProfile, scope, 12),
    [tasteProfile, scope]
  );
  const [recommendations, setRecommendations] = useState<MediaItem[]>(initialRecs);

  useEffect(() => {
    setShelves(buildSeedCategoryShelves(scope));
    let active = true;

    fetch(`/api/categories?scope=${scope}&lang=${encodeURIComponent(language)}`)
      .then((res) =>
        res.ok
          ? (res.json() as Promise<{ shelves?: CategoryShelfData[] }>)
          : null
      )
      .then((data) => {
        if (!active || !data?.shelves?.length) return;
        setShelves(data.shelves);
      })
      .catch(() => {
        // Keep seed fallback cleanly
      });

    return () => {
      active = false;
    };
  }, [scope, language]);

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
      buildSeedRecommendations(CURATED_CATALOG, tasteProfile, scope, 12)
    );
    let active = true;
    const params = new URLSearchParams();
    params.set('scope', scope);
    params.set('lang', language);
    if (topGenresKey) params.set('genres', topGenresKey);
    if (excludeKey) params.set('exclude', excludeKey);

    fetch(`/api/recommendations?${params.toString()}`)
      .then((res) =>
        res.ok ? (res.json() as Promise<{ items?: MediaItem[] }>) : null
      )
      .then((data) => {
        if (!active || !data?.items?.length) return;
        setRecommendations(data.items);
      })
      .catch(() => {
        // Keep seed fallback cleanly
      });

    return () => {
      active = false;
    };
  }, [scope, language, topGenresKey, excludeKey, tasteProfile]);

  const dominantGenreId = getDominantTasteGenreId(tasteProfile);
  const dominantGenreLabel = dominantGenreId ? t.genres[dominantGenreId] : null;

  const primarySuggestions = useMemo(
    () => recommendations.slice(0, 6),
    [recommendations]
  );
  const closingSuggestions = useMemo(() => {
    const rest = recommendations.slice(6, 12);
    if (rest.length >= 3) return rest;
    const primaryIds = new Set(primarySuggestions.map((m) => getMediaKey(m)));
    const fallbackExtras = CURATED_CATALOG.filter(
      (item) =>
        (scope === 'all' || item.mediaType === scope) &&
        !primaryIds.has(getMediaKey(item))
    ).slice(0, 6);
    return [...rest, ...fallbackExtras].slice(0, 6);
  }, [recommendations, primarySuggestions, scope]);

  const topShelves = shelves.slice(0, 3);
  const midShelves = shelves.slice(3, 6);
  const bottomShelves = shelves.slice(6);

  const renderShelf = (shelf: CategoryShelfData) => {
    const translatedTitle = t.categories[shelf.id] || shelf.title;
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
    );
  };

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

      {bottomShelves.map(renderShelf)}
    </div>
  );
}
