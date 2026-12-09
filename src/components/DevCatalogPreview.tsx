import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CURATED_CATALOG } from '../data/catalogSeed';
import { useLanguage } from '../i18n/LanguageContext';
import type {
  CatalogResponse,
  MediaItem,
  NavSection,
  StreamingPlatformSlug,
  StremioAddon,
} from '../types/media';
import { filterKidsSafeItems } from '../utils/kidsFilter';
import { filterMediaCatalog, getMediaKey } from '../utils/media';
import { getPlatformBySlug } from '../utils/platforms';
import {
  ensureDefaultMemberAddons,
  loadInstalledAddons,
} from '../utils/stremio';
import {
  createEmptyTasteProfile,
  loadTasteProfile,
  recordTasteInteraction,
  saveTasteProfile,
  type TasteProfile,
} from '../utils/tasteProfile';
import { CatalogSearchPrompt } from './CatalogSearchPrompt';
import { ContinueWatchingSection } from './ContinueWatchingSection';
import { CuratedBrowseSections } from './CuratedBrowseSections';
import { FeaturedSpotlight } from './FeaturedSpotlight';
import { FloatingHeader } from './FloatingHeader';
import { MediaCard } from './MediaCard';
import { MediaInfoModal } from './MediaInfoModal';
import { PlatformShowcaseView } from './PlatformShowcaseView';
import { SettingsModal } from './SettingsModal';
import { StreamingPlatformsRail } from './StreamingPlatformsRail';
import { TopTenSection } from './TopTenSection';
import { WatchView } from './WatchView';

export function DevCatalogPreview() {
  const { language, t } = useLanguage();
  const isKidsPreview = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('kids') === '1';
  }, []);

  const isVipPreview = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('vip') === '1';
  }, []);

  const initialPlatform = useMemo<StreamingPlatformSlug | null>(() => {
    if (typeof window === 'undefined') return null;
    const raw = new URLSearchParams(window.location.search).get('platform');
    return getPlatformBySlug(raw)?.slug ?? null;
  }, []);

  const showContinueWatchingPreview = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('cw') === '1';
  }, []);

  const previewContinueWatchingItems = useMemo(() => {
    if (!showContinueWatchingPreview) return [];
    const pool = isKidsPreview
      ? filterKidsSafeItems(CURATED_CATALOG)
      : CURATED_CATALOG;
    const movie = pool.find((item) => item.mediaType === 'movie');
    const tv = pool.find((item) => item.mediaType === 'tv');
    return [
      ...(tv
        ? [
            {
              media: tv,
              currentTime: 960,
              duration: 2880,
              season: 1,
              episode: 2,
              updatedAt: Date.now() - 1000,
            },
          ]
        : []),
      ...(movie
        ? [
            {
              media: movie,
              currentTime: 2400,
              duration: 9960,
              updatedAt: Date.now(),
            },
          ]
        : []),
    ];
  }, [showContinueWatchingPreview, isKidsPreview]);

  const [isDark, setIsDark] = useState<boolean>(
    () =>
      !(
        typeof window !== 'undefined' &&
        new URLSearchParams(window.location.search).get('theme') === 'light'
      )
  );
  const [activeSection, setActiveSection] = useState<NavSection>('home');
  const [selectedPlatform, setSelectedPlatform] =
    useState<StreamingPlatformSlug | null>(initialPlatform);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [debouncedQuery, setDebouncedQuery] = useState<string>('');
  const [selectedMedia, setSelectedMedia] = useState<MediaItem | null>(null);
  const [infoModalItem, setInfoModalItem] = useState<MediaItem | null>(null);
  const initialSettingsParam = useMemo(() => {
    if (typeof window === 'undefined') return null;
    return new URLSearchParams(window.location.search).get('settings');
  }, []);
  const [settingsOpen, setSettingsOpen] = useState<boolean>(() =>
    Boolean(initialSettingsParam)
  );
  const [catalogItems, setCatalogItems] = useState<MediaItem[]>(() =>
    isKidsPreview ? filterKidsSafeItems(CURATED_CATALOG) : CURATED_CATALOG
  );
  const [watchlist, setWatchlist] = useState<MediaItem[]>([]);
  const [installedAddons, setInstalledAddons] = useState<StremioAddon[]>(
    loadInstalledAddons
  );
  const [tasteProfile, setTasteProfile] = useState<TasteProfile>(() =>
    loadTasteProfile()
  );
  const [openSearchSignal, setOpenSearchSignal] = useState<number>(0);
  const tasteRecordedKeysRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) root.classList.add('dark');
    else root.classList.remove('dark');
  }, [isDark]);

  useEffect(() => {
    saveTasteProfile(tasteProfile);
  }, [tasteProfile]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(searchQuery.trim());
    }, 220);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    let active = true;
    const categoryParam = activeSection === 'watchlist' ? 'home' : activeSection;
    const params = new URLSearchParams();
    params.set('category', categoryParam);
    params.set('page', '1');
    params.set('lang', language);
    if (isKidsPreview) {
      params.set('kids', '1');
    }
    if (debouncedQuery) {
      params.set('query', debouncedQuery);
    }

    fetch(`/api/catalog?${params.toString()}`)
      .then((res) => (res.ok ? (res.json() as Promise<CatalogResponse>) : null))
      .then((data) => {
        if (!active || !data?.items) return;
        setCatalogItems(
          isKidsPreview ? filterKidsSafeItems(data.items) : data.items
        );
      })
      .catch(() => {
        // Seed fallback already loaded
      });
    return () => {
      active = false;
    };
  }, [activeSection, debouncedQuery, language, isKidsPreview]);

  const watchlistKeys = useMemo(
    () => new Set(watchlist.map((item) => getMediaKey(item))),
    [watchlist]
  );

  const toggleWatchlist = useCallback((item: MediaItem) => {
    const key = getMediaKey(item);
    let added = false;
    setWatchlist((prev) => {
      const exists = prev.some((entry) => getMediaKey(entry) === key);
      if (exists) {
        return prev.filter((entry) => getMediaKey(entry) !== key);
      }
      added = true;
      return [item, ...prev];
    });
    if (added) {
      setTasteProfile((prev) => recordTasteInteraction(prev, item, 3));
    }
  }, []);

  const handleOpenMedia = useCallback((item: MediaItem) => {
    const key = getMediaKey(item);
    tasteRecordedKeysRef.current.add(key);
    setTasteProfile((prev) => recordTasteInteraction(prev, item, 6));
    setSelectedMedia(item);
  }, []);

  const handleResetTasteProfile = useCallback(() => {
    tasteRecordedKeysRef.current.clear();
    setTasteProfile(createEmptyTasteProfile());
  }, []);

  const selectedPlatformConfig = useMemo(
    () => getPlatformBySlug(selectedPlatform),
    [selectedPlatform]
  );

  const categoryScope =
    activeSection === 'movie'
      ? 'movie'
      : activeSection === 'tv'
        ? 'tv'
        : 'all';

  const displayedGridItems = useMemo(() => {
    if (activeSection === 'watchlist') {
      const filteredWatchlist = filterMediaCatalog(watchlist, {
        query: debouncedQuery,
      });
      return isKidsPreview
        ? filterKidsSafeItems(filteredWatchlist)
        : filteredWatchlist;
    }
    if (debouncedQuery.length > 0) {
      const base =
        catalogItems.length > 0
          ? catalogItems
          : filterMediaCatalog(CURATED_CATALOG, { query: debouncedQuery });
      return isKidsPreview ? filterKidsSafeItems(base) : base;
    }
    return [];
  }, [activeSection, watchlist, catalogItems, debouncedQuery, isKidsPreview]);

  const showGridSection =
    activeSection === 'watchlist' || debouncedQuery.length > 0;

  const isPlatformThemeActive = Boolean(selectedPlatformConfig && !selectedMedia);

  return (
    <div
      className={`flex min-h-screen flex-col text-[#1d1d1f] dark:text-[#f5f5f7] ${
        isPlatformThemeActive ? 'platform-theme-dark text-[#f5f5f7]' : ''
      }`}
    >
      {isPlatformThemeActive && selectedPlatformConfig && (
        <div
          aria-hidden="true"
          data-testid="platform-fullpage-backdrop"
          className="pointer-events-none fixed inset-0 z-0 transition-colors duration-300"
          style={{
            backgroundColor: selectedPlatformConfig.pageBgColor,
            backgroundImage:
              selectedPlatformConfig.slug === 'netflix'
                ? 'none'
                : `radial-gradient(1200px 560px at 50% -6%, ${selectedPlatformConfig.heroGlowColor}, transparent 70%)`,
          }}
        />
      )}
      <FloatingHeader
        activeSection={activeSection}
        onSelectSection={(sec) => {
          setActiveSection(sec);
          setSelectedPlatform(null);
          setSelectedMedia(null);
        }}
        searchQuery={searchQuery}
        onSearchChange={(val) => {
          setSearchQuery(val);
          if (val.trim().length > 0 && selectedPlatform) {
            setSelectedPlatform(null);
          }
          if (selectedMedia) {
            setSelectedMedia(null);
          }
        }}
        onResetHome={() => {
          setActiveSection('home');
          setSelectedPlatform(null);
          setSearchQuery('');
          setDebouncedQuery('');
          setSelectedMedia(null);
        }}
        isDark={isDark}
        onToggleTheme={() => setIsDark((prev) => !prev)}
        onOpenSettings={() => setSettingsOpen(true)}
        addonsCount={installedAddons.filter((a) => a.enabled).length}
        watchlistCount={watchlist.length}
        openSearchSignal={openSearchSignal}
      />

      <main className="relative z-10 mx-auto flex w-full max-w-[1440px] flex-1 flex-col justify-between px-3.5 pt-4 pb-8 sm:px-6 lg:px-8">
        {selectedMedia ? (
          <WatchView
            item={selectedMedia}
            isSaved={watchlistKeys.has(getMediaKey(selectedMedia))}
            watchlistKeys={watchlistKeys}
            addons={ensureDefaultMemberAddons(installedAddons)}
            isKids={isKidsPreview}
            isVip={isVipPreview}
            userEmail={isVipPreview ? 'vip@gmail.com' : 'membro@gmail.com'}
            devMode
            onOpenSettings={() => setSettingsOpen(true)}
            onSelectMedia={handleOpenMedia}
            onProgressUpdate={(payload) => {
              const key = getMediaKey(payload.media);
              if (!tasteRecordedKeysRef.current.has(key) && payload.currentTime >= 10) {
                tasteRecordedKeysRef.current.add(key);
                setTasteProfile((prev) => recordTasteInteraction(prev, payload.media, 4));
              }
            }}
            onPlaybackEnded={() => {}}
            onToggleWatchlist={toggleWatchlist}
            onBack={() => setSelectedMedia(null)}
          />
        ) : selectedPlatformConfig ? (
          <PlatformShowcaseView
            platform={selectedPlatformConfig}
            watchlistKeys={watchlistKeys}
            isKids={isKidsPreview}
            onSelectMedia={handleOpenMedia}
            onToggleWatchlist={toggleWatchlist}
            onBack={() => setSelectedPlatform(null)}
          />
        ) : (
          <div className="space-y-10">
            {activeSection === 'home' && debouncedQuery.length === 0 && (
              <FeaturedSpotlight
                items={catalogItems.slice(0, 5)}
                watchlistKeys={watchlistKeys}
                isKids={isKidsPreview}
                onWatch={handleOpenMedia}
                onToggleWatchlist={toggleWatchlist}
              />
            )}

            {activeSection === 'home' &&
              debouncedQuery.length === 0 &&
              previewContinueWatchingItems.length > 0 && (
                <ContinueWatchingSection
                  items={previewContinueWatchingItems}
                  onResume={(entry) => handleOpenMedia(entry.media)}
                  onMarkCompleted={() => {}}
                  onDismiss={() => {}}
                />
              )}

            {(activeSection === 'home' || activeSection === 'trending') &&
              debouncedQuery.length === 0 && (
                <TopTenSection isKids={isKidsPreview} onSelect={handleOpenMedia} />
              )}

            {activeSection === 'home' && debouncedQuery.length === 0 && (
              <StreamingPlatformsRail
                onSelectPlatform={(slug) => setSelectedPlatform(slug)}
              />
            )}

            {activeSection !== 'watchlist' && debouncedQuery.length === 0 && (
              <>
                <CuratedBrowseSections
                  scope={categoryScope}
                  tasteProfile={tasteProfile}
                  watchlistKeys={watchlistKeys}
                  isKids={isKidsPreview}
                  onSelectMedia={handleOpenMedia}
                  onMoreInfo={(item) => setInfoModalItem(item)}
                  onToggleWatchlist={toggleWatchlist}
                />
                <CatalogSearchPrompt
                  onOpenSearch={() => setOpenSearchSignal((n) => n + 1)}
                />
              </>
            )}

            {showGridSection && (
              <section aria-labelledby="preview-catalog-heading" className="space-y-4">
                <div className="flex items-baseline justify-between border-b border-black/[0.08] pb-3 dark:border-white/[0.08]">
                  <h2
                    id="preview-catalog-heading"
                    className="font-display text-lg font-semibold tracking-tight text-[#1d1d1f] dark:text-[#f5f5f7] sm:text-xl"
                  >
                    {debouncedQuery.length > 0
                      ? `${t.searchResultsFor} "${debouncedQuery}"`
                      : t.myListTitle}
                  </h2>
                  <span className="font-mono text-xs text-[#6e6e73] tabular-nums dark:text-[#98989d]">
                    {displayedGridItems.length}
                  </span>
                </div>

                {displayedGridItems.length === 0 ? (
                  <div className="glass-panel rounded-2xl p-10 text-center">
                    <p className="font-display text-base font-medium text-[#1d1d1f] dark:text-[#f5f5f7]">
                      {activeSection === 'watchlist'
                        ? t.emptyWatchlistTitle
                        : t.noResultsTitle}
                    </p>
                    <p className="mt-1.5 text-sm text-[#6e6e73] dark:text-[#98989d]">
                      {activeSection === 'watchlist'
                        ? t.emptyWatchlistHint
                        : t.noResultsHint}
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 md:grid-cols-4 lg:grid-cols-5">
                    {displayedGridItems.map((item) => (
                      <MediaCard
                        key={getMediaKey(item)}
                        item={item}
                        isSaved={watchlistKeys.has(getMediaKey(item))}
                        onSelect={handleOpenMedia}
                        onToggleWatchlist={toggleWatchlist}
                      />
                    ))}
                  </div>
                )}
              </section>
            )}
          </div>
        )}

        <footer className="mt-12 flex items-center justify-center border-t border-black/[0.08] pt-5 text-center text-xs text-[#6e6e73] dark:border-white/[0.09] dark:text-[#98989d]">
          <span>
            Copyright © {new Date().getFullYear()} REFLIX · {t.createdBy}{' '}
            <a
              href="https://instagram.com/unkowvs"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-[#1d1d1f] underline decoration-black/25 underline-offset-4 transition-colors hover:text-[#007aff] hover:decoration-[#007aff] dark:text-[#f2f3f5] dark:decoration-white/30 dark:hover:text-[#70b5ff] dark:hover:decoration-[#70b5ff]"
            >
              unkowvs
            </a>
          </span>
        </footer>
      </main>

      <SettingsModal
        isOpen={settingsOpen}
        initialTab={initialSettingsParam === 'access' ? 'access' : 'addons'}
        onClose={() => setSettingsOpen(false)}
        addons={installedAddons}
        onInstallAddon={(addon) =>
          setInstalledAddons((prev) => [
            addon,
            ...prev.filter((a) => a.id !== addon.id),
          ])
        }
        onToggleAddon={(id) =>
          setInstalledAddons((prev) =>
            prev.map((a) => (a.id === id ? { ...a, enabled: !a.enabled } : a))
          )
        }
        onRemoveAddon={(id) =>
          setInstalledAddons((prev) => prev.filter((a) => a.id !== id))
        }
        isDark={isDark}
        onToggleTheme={() => setIsDark((prev) => !prev)}
        tasteProfile={tasteProfile}
        onResetTasteProfile={handleResetTasteProfile}
        isOwner={initialSettingsParam === 'access'}
        ownerEmail={initialSettingsParam === 'access' ? 'pedrogabrielsoarez88@gmail.com' : ''}
      />

      <MediaInfoModal
        item={infoModalItem}
        isSaved={
          infoModalItem ? watchlistKeys.has(getMediaKey(infoModalItem)) : false
        }
        isVip={isVipPreview}
        onClose={() => setInfoModalItem(null)}
        onWatch={handleOpenMedia}
        onDownload={(item) => {
          setSelectedMedia(item);
        }}
        onToggleWatchlist={toggleWatchlist}
      />
    </div>
  );
}
