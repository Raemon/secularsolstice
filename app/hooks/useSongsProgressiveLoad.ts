'use client';

import type { Song } from '../songs/types';
import { createProgressiveLoadCache, useProgressiveLoad, type FetchOptions } from './useProgressiveLoad';

const INITIAL_BATCH_SIZE = 20;

// Persists the loaded list across navigations/remounts.
const cache = createProgressiveLoadCache<Song>();

type UseSongsProgressiveLoadResult = {
  songs: Song[];
  loading: boolean;
  loadingMore: boolean;
  error: string | null;
  refetch: () => Promise<void>;
};

const getId = (s: Song) => s.id;

// The full fetch (recency-ordered) is the only path that loads songs beyond the
// SSR seed/initial batch. The list response is cacheable; refetch (after an
// edit) skips browser and CDN caches.
const fetchSongs = async (limit: number, offset: number, signal: AbortSignal, { bypassCache }: FetchOptions): Promise<Song[]> => {
  const params = new URLSearchParams(limit > 0 ? { limit: String(limit) } : { offset: String(offset) });
  params.set('includeArchived', '1');
  if (bypassCache) params.set('t', String(Date.now()));
  const res = await fetch(`/api/songs?${params}`, { signal, cache: bypassCache ? 'no-store' : 'default' });
  if (!res.ok) throw new Error(`Failed to fetch songs: ${res.status}`);
  return (await res.json()).songs;
};

const useSongsProgressiveLoad = (seed?: Song[]): UseSongsProgressiveLoadResult => {
  const { items, loading, loadingMore, error, refetch } = useProgressiveLoad<Song>({
    initialLimit: INITIAL_BATCH_SIZE,
    expandedLimit: INITIAL_BATCH_SIZE,
    fetchItems: fetchSongs,
    fetchAll: true,
    getId,
    cache,
    initialItems: seed,
  });
  return { songs: items, loading, loadingMore, error, refetch };
};

export default useSongsProgressiveLoad;
