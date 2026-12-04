import { useEffect, useState } from 'react';
import { CURATED_CATALOG } from '../data/catalogSeed';
import type { MediaItem, MediaType } from '../types/media';
import { StremioStreamPlayer } from './StremioStreamPlayer';
import { FloatingHeader } from './FloatingHeader';
import { WatchView } from './WatchView';

export function DevPlayerPreview() {
  const [isDark, setIsDark] = useState<boolean>(() =>
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('theme') === 'dark'
  );

  const params =
    typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search)
      : new URLSearchParams();
  const mode = params.get('mode');
  const queryType: MediaType = params.get('type') === 'tv' ? 'tv' : 'movie';
  const parsedId = Number(params.get('id') || '969681');
  const queryId = Number.isInteger(parsedId) && parsedId > 0 ? parsedId : 969681;

  const sampleItem = CURATED_CATALOG[0];
  const watchItem: MediaItem =
    queryType === 'tv'
      ? {
          id: queryId,
          mediaType: 'tv',
          title: 'Game of Thrones',
          originalTitle: 'Game of Thrones',
          overview: 'Preview de série no player oficial.',
          posterUrl: null,
          backdropUrl: null,
          releaseYear: '2011',
          voteAverage: 8.4,
          genreIds: [18, 10765],
          genres: ['Drama'],
        }
      : {
          id: queryId,
          mediaType: 'movie',
          title:
            queryId === 969681
              ? 'Homem-Aranha: Um Novo Dia'
              : sampleItem.title,
          originalTitle:
            queryId === 969681
              ? 'Spider-Man: Brand New Day'
              : sampleItem.originalTitle,
          overview: sampleItem.overview,
          posterUrl: null,
          backdropUrl: null,
          releaseYear: queryId === 969681 ? '2026' : sampleItem.releaseYear,
          voteAverage: 8.4,
          genreIds: [878, 28, 12],
          genres: ['Ficção Científica', 'Ação', 'Aventura'],
        };

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) root.classList.add('dark');
    else root.classList.remove('dark');
  }, [isDark]);

  return (
    <div className="flex min-h-screen flex-col text-[#1d1d1f] dark:text-[#f5f5f7]">
      <FloatingHeader
        activeSection="movie"
        onSelectSection={() => {}}
        searchQuery=""
        onSearchChange={() => {}}
        onResetHome={() => {}}
        isDark={isDark}
        onToggleTheme={() => setIsDark((p) => !p)}
        onOpenSettings={() => {}}
        addonsCount={0}
        watchlistCount={0}
      />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pt-6 pb-10 sm:px-6">
        {mode === 'watch' ? (
          <WatchView
            item={watchItem}
            isSaved={false}
            addons={[]}
            preferredSource="vidrift"
            devMode
            onOpenSettings={() => {}}
            onProgressUpdate={() => {}}
            onPlaybackEnded={() => {}}
            onToggleWatchlist={() => {}}
            onBack={() => {}}
          />
        ) : (
          <div className="space-y-4">
            <div className="glass-panel flex flex-wrap items-center justify-between gap-3 rounded-2xl px-3.5 py-2.5">
              <span className="text-xs font-medium text-[#6e6e73] dark:text-[#98989d]">
                Fonte: Addons Stremio · Prévia do Player
              </span>
            </div>

            <div className="glass-panel overflow-hidden rounded-2xl p-1.5">
              <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-black">
                <StremioStreamPlayer
                  src="/api/dev/sample-video"
                  poster={sampleItem.backdropUrl}
                  title={sampleItem.title}
                  streamLabel="1080p Dublado · HEVC"
                  addonName="Brazuca Addon"
                  onProgress={() => {}}
                  onEnded={() => {}}
                />
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
