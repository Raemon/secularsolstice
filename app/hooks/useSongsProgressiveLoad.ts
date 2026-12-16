'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import type { Song } from '../songs/types';
import { requireArray } from '@/lib/fetchJson';

const INITIAL_BATCH_SIZE = 20;

// Persists the loaded list across navigations/remounts.
let cachedSongs: Song[] = [];
let cacheTimestamp = 0;

type UseSongsProgressiveLoadResult = {
  songs: Song[];
  loading: boolean;
  loadingMore: boolean;
  error: string | null;
  refetch: () => Promise<void>;
};

const useSongsProgressiveLoad = (seed?: Song[]): UseSongsProgressiveLoadResult => {
  const initialSongs = cachedSongs.length > 0 ? cachedSongs : (seed && seed.length > 0 ? seed : []);
  const [songs, setSongs] = useState<Song[]>(initialSongs);
  const [loading, setLoading] = useState(initialSongs.length === 0);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const mountTimestampRef = useRef(cacheTimestamp);

  const fetchSongs = useCallback(async ({ bypassCache = false } = {}) => {
    if (abortControllerRef.current) abortControllerRef.current.abort();
    abortControllerRef.current = new AbortController();
    const signal = abortControllerRef.current.signal;
    setError(null);

    try {
      // Fast first paint only when there is nothing to show yet (no SSR
      // seed and an empty cache). A seeded list skips straight to the
      // full fetch below, so there is no visible 50->20 shrink.
      if (cachedSongs.length === 0) {
        setLoading(true);
        const res = await fetch(`/api/songs?limit=${INITIAL_BATCH_SIZE}&includeArchived=1`, { signal });
        if (!res.ok) throw new Error(`Failed to fetch songs: ${res.status}`);
        const firstBatch = requireArray<Song>((await res.json()).songs);
        if (signal.aborted) return;
        cachedSongs = firstBatch;
        cacheTimestamp = Date.now();
        setSongs(firstBatch);
        setLoading(false);
      }

      // Load the whole corpus (recency-ordered) and swap it in. This is
      // the only path that loads songs beyond the SSR seed/initial batch.
      setLoadingMore(true);
      // The list response is cacheable; after an edit, skip browser and CDN caches.
      const url = bypassCache ? `/api/songs?offset=0&includeArchived=1&t=${Date.now()}` : '/api/songs?offset=0&includeArchived=1';
      const res = await fetch(url, { signal, cache: bypassCache ? 'no-store' : 'default' });
      if (!res.ok) throw new Error(`Failed to fetch songs: ${res.status}`);
      const allSongs = requireArray<Song>((await res.json()).songs);
      if (signal.aborted) return;
      cachedSongs = allSongs;
      cacheTimestamp = Date.now();
      setSongs(allSongs);
      setLoading(false);
      setLoadingMore(false);
    } catch (err) {
      if (signal.aborted) return;
      console.error('Songs load error:', err);
      setError(err instanceof Error ? err.message : 'An error occurred');
      setLoading(false);
      setLoadingMore(false);
    }
  }, []);

  useEffect(() => {
    if (seed && seed.length > 0 && cachedSongs.length === 0) {
      cachedSongs = seed;
      cacheTimestamp = Date.now();
      mountTimestampRef.current = cacheTimestamp;
    }
    if (cacheTimestamp > mountTimestampRef.current && cachedSongs.length > 0) {
      setSongs(cachedSongs);
      mountTimestampRef.current = cacheTimestamp;
    }
    fetchSongs();
    return () => {
      if (abortControllerRef.current) abortControllerRef.current.abort();
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fetchSongs]);

  const refetch = useCallback(() => fetchSongs({ bypassCache: true }), [fetchSongs]);

  return { songs, loading, loadingMore, error, refetch };
};

export default useSongsProgressiveLoad;
