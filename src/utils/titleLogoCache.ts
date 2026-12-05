import { useEffect, useMemo, useState } from 'react';
import type { MediaItem, MediaType } from '../types/media';

const resolvedLogoMemoryCache = new Map<string, string | null>();
const inFlightLogoRequests = new Map<string, Promise<string | null>>();

export function buildTitleLogoCacheKey(
  mediaType: MediaType,
  id: number,
  language: string
): string {
  const shortLang = (language || 'pt-BR').split('-')[0].toLowerCase() || 'pt';
  return `${mediaType}:${id}:${shortLang}`;
}

export async function fetchResolvedTitleLogo(
  mediaType: MediaType,
  id: number,
  language: string
): Promise<string | null> {
  const key = buildTitleLogoCacheKey(mediaType, id, language);
  if (resolvedLogoMemoryCache.has(key)) {
    return resolvedLogoMemoryCache.get(key) ?? null;
  }

  const existing = inFlightLogoRequests.get(key);
  if (existing) {
    return existing;
  }

  const request = fetch(
    `/api/logo/${mediaType}/${id}?lang=${encodeURIComponent(language)}`
  )
    .then((res) =>
      res.ok ? (res.json() as Promise<{ logoUrl?: string | null }>) : null
    )
    .then((data) => {
      const url =
        typeof data?.logoUrl === 'string' && data.logoUrl.trim().length > 0
          ? data.logoUrl.trim()
          : null;
      resolvedLogoMemoryCache.set(key, url);
      return url;
    })
    .catch(() => null)
    .finally(() => {
      inFlightLogoRequests.delete(key);
    });

  inFlightLogoRequests.set(key, request);
  return request;
}

/**
 * Resolves and caches official title logo URLs for a list of MediaItems
 * that do not yet carry `logoUrl`, deduplicating concurrent lookups.
 */
export function useResolvedTitleLogos(
  items: MediaItem[],
  language: string
): Record<string, string | null> {
  const missing = useMemo(
    () => items.filter((item) => !item.logoUrl && item.id > 0),
    [items]
  );

  const missingSignature = useMemo(
    () =>
      missing
        .map((item) => buildTitleLogoCacheKey(item.mediaType, item.id, language))
        .join('|'),
    [missing, language]
  );

  const [resolvedMap, setResolvedMap] = useState<Record<string, string | null>>(
    () => {
      const initial: Record<string, string | null> = {};
      for (const item of missing) {
        const key = buildTitleLogoCacheKey(item.mediaType, item.id, language);
        if (resolvedLogoMemoryCache.has(key)) {
          initial[key] = resolvedLogoMemoryCache.get(key) ?? null;
        }
      }
      return initial;
    }
  );

  useEffect(() => {
    if (missing.length === 0) return;

    let active = true;
    const toFetch: MediaItem[] = [];
    const cachedUpdates: Record<string, string | null> = {};

    for (const item of missing) {
      const key = buildTitleLogoCacheKey(item.mediaType, item.id, language);
      if (resolvedLogoMemoryCache.has(key)) {
        cachedUpdates[key] = resolvedLogoMemoryCache.get(key) ?? null;
      } else {
        toFetch.push(item);
      }
    }

    if (Object.keys(cachedUpdates).length > 0) {
      setResolvedMap((prev) => ({ ...prev, ...cachedUpdates }));
    }

    if (toFetch.length === 0) return;

    Promise.all(
      toFetch.map(async (item) => {
        const key = buildTitleLogoCacheKey(item.mediaType, item.id, language);
        const url = await fetchResolvedTitleLogo(item.mediaType, item.id, language);
        return [key, url] as const;
      })
    ).then((entries) => {
      if (!active) return;
      setResolvedMap((prev) => {
        const next = { ...prev };
        for (const [key, url] of entries) {
          next[key] = url;
        }
        return next;
      });
    });

    return () => {
      active = false;
    };
  }, [missingSignature, language, missing]);

  return resolvedMap;
}

export function useResolvedTitleLogo(
  item: MediaItem | null | undefined,
  language: string
): string | null {
  const singleList = useMemo(() => (item ? [item] : []), [item]);
  const map = useResolvedTitleLogos(singleList, language);
  if (!item) return null;
  if (item.logoUrl) return item.logoUrl;
  const key = buildTitleLogoCacheKey(item.mediaType, item.id, language);
  return map[key] ?? null;
}
