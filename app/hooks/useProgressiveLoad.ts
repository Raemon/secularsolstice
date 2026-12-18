'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { requireArray } from '@/lib/fetchJson';

export type FetchOptions = { bypassCache: boolean };

// Module-level store that keeps a loaded list across navigations/remounts.
// Create one per list at module scope with createProgressiveLoadCache().
export type ProgressiveLoadCache<T> = { items: T[]; timestamp: number };
export const createProgressiveLoadCache = <T>(): ProgressiveLoadCache<T> => ({ items: [], timestamp: 0 });

export type ProgressiveLoadConfig<T> = {
  initialLimit: number;
  expandedLimit: number;
  // limit 0 means "no limit". bypassCache is true for refetch() calls.
  fetchItems: (limit: number, offset: number, signal: AbortSignal, opts: FetchOptions) => Promise<T[]>;
  // After the initial batch, fetch everything (limit 0, offset 0) and swap it in.
  fetchAll?: boolean;
  // Dedupes appended pages.
  getId?: (item: T) => string;
  // Persist across remounts. When it (or initialItems) already has items, the
  // quick first batch is skipped so a full list never shrinks to initialLimit.
  cache?: ProgressiveLoadCache<T>;
  // SSR seed, shown immediately. With a cache it seeds an empty cache (and so
  // skips the first batch); without one it is only the pre-fetch placeholder.
  initialItems?: T[];
};

export type ProgressiveLoadResult<T> = {
  items: T[];
  loading: boolean;
  loadingMore: boolean;
  error: string | null;
  hasMore: boolean;
  loadMore: () => Promise<void>;
  refetch: () => Promise<void>;
};

export const useProgressiveLoad = <T>({
  initialLimit,
  expandedLimit,
  fetchItems,
  fetchAll = false,
  getId,
  cache,
  initialItems,
}: ProgressiveLoadConfig<T>): ProgressiveLoadResult<T> => {
  const [items, setItemsState] = useState<T[]>(() => cache?.items.length ? cache.items : (initialItems ?? []));
  const itemsRef = useRef(items);
  const [loading, setLoading] = useState(items.length === 0);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(true);
  const [currentOffset, setCurrentOffset] = useState(0);
  const abortControllerRef = useRef<AbortController | null>(null);
  const loadedIdsRef = useRef<Set<string>>(new Set());
  const mountTimestampRef = useRef(cache?.timestamp ?? 0);

  const setItems = useCallback((next: T[]) => {
    itemsRef.current = next;
    if (cache) {
      cache.items = next;
      cache.timestamp = Date.now();
      mountTimestampRef.current = cache.timestamp;
    }
    setItemsState(next);
  }, [cache]);

  const trackIds = useCallback((list: T[], reset: boolean) => {
    if (!getId) return list;
    if (reset) loadedIdsRef.current.clear();
    const fresh = reset ? list : list.filter(item => !loadedIdsRef.current.has(getId(item)));
    fresh.forEach(item => loadedIdsRef.current.add(getId(item)));
    return fresh;
  }, [getId]);

  const load = useCallback(async (bypassCache = false) => {
    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;
    const { signal } = controller;
    const opts = { bypassCache };

    // Reset paging state; an aborted loadMore never clears its own flag.
    setError(null);
    setLoadingMore(false);
    setHasMore(true);

    // A refetch keeps what's shown until the full list replaces it, so a failure loses nothing.
    const keepShown = (cache?.items.length ?? 0) > 0 || (bypassCache && itemsRef.current.length > 0);

    try {
      // Quick first batch, unless a list is already on screen.
      if (!keepShown) {
        setLoading(true);
        const initialBatch = requireArray<T>(await fetchItems(initialLimit, 0, signal, opts));
        if (signal.aborted) return;
        setItems(trackIds(initialBatch, true));
        setCurrentOffset(initialBatch.length);
        setLoading(false);
        if (initialBatch.length < initialLimit) {
          setHasMore(false);
          return;
        }
      }

      setLoadingMore(true);
      const expanded = requireArray<T>(await fetchItems(fetchAll ? 0 : expandedLimit, 0, signal, opts));
      if (signal.aborted) return;
      setItems(trackIds(expanded, true));
      setCurrentOffset(expanded.length);
      setHasMore(!fetchAll && expanded.length >= expandedLimit);
      setLoading(false);
      setLoadingMore(false);
    } catch (err) {
      if (signal.aborted) return;
      console.error('Progressive load error:', err);
      setError(err instanceof Error ? err.message : 'An error occurred');
      setLoading(false);
      setLoadingMore(false);
    }
  }, [fetchItems, initialLimit, expandedLimit, fetchAll, cache, setItems, trackIds]);

  const loadMore = useCallback(async () => {
    if (loadingMore || !hasMore) return;

    abortControllerRef.current?.abort();
    const controller = new AbortController();
    abortControllerRef.current = controller;
    const { signal } = controller;

    setLoadingMore(true);
    setError(null);
    try {
      const pageSize = expandedLimit - initialLimit;
      const nextBatch = requireArray<T>(await fetchItems(pageSize, currentOffset, signal, { bypassCache: false }));
      if (signal.aborted) return;
      setItems([...itemsRef.current, ...trackIds(nextBatch, false)]);
      setCurrentOffset(prev => prev + nextBatch.length);
      setHasMore(nextBatch.length >= pageSize);
      setLoadingMore(false);
    } catch (err) {
      if (signal.aborted) return;
      console.error('Load more error:', err);
      setError(err instanceof Error ? err.message : 'An error occurred');
      setLoadingMore(false);
    }
  }, [loadingMore, hasMore, fetchItems, expandedLimit, initialLimit, currentOffset, setItems, trackIds]);

  useEffect(() => {
    if (cache && cache.items.length === 0 && initialItems?.length) setItems(initialItems);
    // Another instance refreshed the cache between our render and mount.
    else if (cache && cache.timestamp > mountTimestampRef.current && cache.items.length > 0) setItems(cache.items);
    load();
    return () => abortControllerRef.current?.abort();
  // initialItems is a mount-time seed only.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [load, cache]);

  const refetch = useCallback(() => load(true), [load]);

  return { items, loading, loadingMore, error, hasMore, loadMore, refetch };
};

export default useProgressiveLoad;
