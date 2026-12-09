import { useEffect, useMemo, useState } from 'react';
import { CURATED_CATALOG } from '../data/catalogSeed';
import { useLanguage } from '../i18n/LanguageContext';
import type { MediaItem, MediaType, StremioStreamItem } from '../types/media';
import { ensureDefaultMemberAddons } from '../utils/stremio';
import { useResolvedTitleLogo } from '../utils/titleLogoCache';
import { FloatingHeader } from './FloatingHeader';
import { StremioStreamPlayer } from './StremioStreamPlayer';
import { WatchView } from './WatchView';

const PREVIEW_SAMPLE_STREAMS: StremioStreamItem[] = [
  {
    uid: 'fenixflix-1080p-dub',
    addonId: 'com.fenixflix',
    addonName: 'FenixFlix',
    label: 'FenixFlix · 1080p Dublado (PT-BR)',
    description: 'Fonte padrão automática · Áudio Dublado & Legendado',
    url: '/api/dev/sample-video',
    kind: 'direct',
    isHls: false,
  },
  {
    uid: 'fenixflix-4k-leg',
    addonId: 'com.fenixflix',
    addonName: 'FenixFlix',
    label: 'FenixFlix · 4K UHD Legendado',
    description: '2160p HDR · Fallback ativo',
    url: '/api/dev/sample-video',
    kind: 'direct',
    isHls: false,
  },
  {
    uid: 'torrentio-1080p',
    addonId: 'com.stremio.torrentio',
    addonName: 'Torrentio',
    label: 'Torrentio · 1080p WEB-DL',
    description: 'Multi-Áudio · 2.4 GB',
    url: '/api/dev/sample-video',
    kind: 'direct',
    isHls: false,
  },
];

export function DevPlayerPreview() {
  const { language } = useLanguage();
  const [isDark, setIsDark] = useState<boolean>(() =>
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('theme') === 'dark'
  );

  const params =
    typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search)
      : new URLSearchParams();
  const mode = params.get('mode');
  const previewIsVip = params.get('vip') === '1';
  const queryType: MediaType = params.get('type') === 'tv' ? 'tv' : 'movie';
  const parsedId = Number(params.get('id') || '693134');
  const queryId = Number.isInteger(parsedId) && parsedId > 0 ? parsedId : 693134;

  const sampleItem = useMemo(() => {
    const matched = CURATED_CATALOG.find(
      (entry) => entry.id === queryId && entry.mediaType === queryType
    );
    if (matched) return matched;
    if (queryType === 'tv') {
      return (
        CURATED_CATALOG.find((entry) => entry.mediaType === 'tv') ??
        CURATED_CATALOG[0]
      );
    }
    return CURATED_CATALOG[0];
  }, [queryId, queryType]);

  const [selectedItem, setSelectedItem] = useState<MediaItem>(sampleItem);
  const resolvedLogoUrl = useResolvedTitleLogo(selectedItem, language);
  const [previewEpisode, setPreviewEpisode] = useState<number>(1);
  const [selectedStream, setSelectedStream] = useState<StremioStreamItem>(
    PREVIEW_SAMPLE_STREAMS[0]
  );
  const previewAddons = useMemo(
    () =>
      ensureDefaultMemberAddons([
        {
          id: 'com.stremio.torrentio',
          name: 'Torrentio',
          version: '0.0.15',
          manifestUrl: 'https://torrentio.strem.fun/manifest.json',
          baseUrl: 'https://torrentio.strem.fun',
          resources: ['stream'],
          types: ['movie', 'series'],
          idPrefixes: ['tt'],
          catalogs: [],
          enabled: true,
          installedAt: 1700000000000,
        },
      ]),
    []
  );

  useEffect(() => {
    setSelectedItem(sampleItem);
    setPreviewEpisode(1);
  }, [sampleItem]);

  useEffect(() => {
    const root = document.documentElement;
    if (isDark) root.classList.add('dark');
    else root.classList.remove('dark');
  }, [isDark]);

  const previewNextEpisode =
    selectedItem.mediaType === 'tv' && previewEpisode < 3
      ? {
          season: 1,
          episode: previewEpisode + 1,
          episodeName: `Episódio ${previewEpisode + 1}`,
          isNextSeason: false,
        }
      : null;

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
        addonsCount={previewAddons.filter((a) => a.enabled).length}
        watchlistCount={0}
      />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 pt-6 pb-10 sm:px-6">
        {mode === 'watch' ? (
          <WatchView
            item={selectedItem}
            isSaved={false}
            initialResumeTime={1380}
            addons={previewAddons}
            isVip={previewIsVip}
            userEmail={previewIsVip ? 'vip@gmail.com' : 'membro@gmail.com'}
            previewStreams={PREVIEW_SAMPLE_STREAMS}
            devMode
            onOpenSettings={() => {}}
            onSelectMedia={(next) => setSelectedItem(next)}
            onProgressUpdate={() => {}}
            onPlaybackEnded={() => {}}
            onToggleWatchlist={() => {}}
            onBack={() => {}}
          />
        ) : (
          <div className="space-y-4">
            <div className="glass-panel flex flex-wrap items-center justify-between gap-3 rounded-2xl px-3.5 py-2.5">
              <span className="text-xs font-medium text-[#6e6e73] dark:text-[#98989d]">
                Fonte: FenixFlix (Padrão) & Addons Stremio · Prévia do Player
              </span>
            </div>

            <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-black shadow-[0_20px_54px_rgba(0,0,0,0.65)] sm:rounded-2xl">
              <StremioStreamPlayer
                key={`${selectedStream.uid}-e${previewEpisode}`}
                streamIdentityKey={`${selectedStream.uid}-e${previewEpisode}`}
                src={selectedStream.url || '/api/dev/sample-video'}
                poster={sampleItem.backdropUrl}
                logoUrl={resolvedLogoUrl}
                mediaTitle={selectedItem.title}
                title={
                  selectedItem.mediaType === 'tv'
                    ? `${selectedItem.title} · T1 E${previewEpisode}`
                    : selectedItem.title
                }
                streamLabel={selectedStream.label}
                addonName={selectedStream.addonName}
                addons={previewAddons}
                streams={PREVIEW_SAMPLE_STREAMS}
                selectedStreamUid={selectedStream.uid}
                nextEpisode={previewNextEpisode}
                autoplayNextEpisode
                onNextEpisode={() => setPreviewEpisode((ep) => ep + 1)}
                onSelectStream={(s) => setSelectedStream(s)}
                onOpenManageAddons={() => {}}
                onProgress={() => {}}
                onEnded={() => {}}
              />
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
