'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { appendUnique, requireArray } from '@/lib/fetchJson';

export type ProgressiveLoadConfig<T> = {
  initialLimit: number;
  expandedLimit: number;
  fetchItems: (limit: number, offset: number, signal: AbortSignal) => Promise<T[]>;
  // Optional: set to true to fetch ALL items after initial batch (uses offset instead of limit)
  fetchAll?: boolean;
  // Optional: for fetchAll mode, extract IDs to exclude duplicates
  getId?: (item: T) => string;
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
}: ProgressiveLoadConfig<T>): ProgressiveLoadResult<T> => {
  const [items, setItems] = useState<T[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(true);
  const [currentOffset, setCurrentOffset] = useState(0);
  const abortControllerRef = useRef<AbortController | null>(null);

  // keepShown (a refetch): what's on screen stays until its replacement arrives.
  const load = useCallback(async (keepShown = false) => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    abortControllerRef.current = new AbortController();
    const signal = abortControllerRef.current.signal;

    if (!keepShown) {
      setItems([]);
      setLoading(true);
      setLoadingMore(false);
    }
    setError(null);

    try {
      const first = requireArray<T>(await fetchItems(initialLimit, 0, signal));
      if (signal.aborted) return;
      const isEverything = first.length < initialLimit;
      if (!keepShown || isEverything) setItems(first);
      setLoading(false);

      if (isEverything) {
        setHasMore(false);
        return;
      }

      setLoadingMore(true);

      if (fetchAll) {
        const remaining = requireArray<T>(await fetchItems(0, initialLimit, signal));
        if (signal.aborted) return;
        setItems(appendUnique(first, remaining, getId));
        setHasMore(false);
      } else {
        // Fetch up to expanded limit (replaces what's shown)
        const expandedBatch = requireArray<T>(await fetchItems(expandedLimit, 0, signal));
        if (signal.aborted) return;
        setItems(expandedBatch);
        setCurrentOffset(expandedBatch.length);
        setHasMore(expandedBatch.length >= expandedLimit);
      }

      setLoadingMore(false);
    } catch (err) {
      if (signal.aborted) return;
      console.error('Progressive load error:', err);
      setError(err instanceof Error ? err.message : 'An error occurred');
      setLoading(false);
      setLoadingMore(false);
    }
  }, [fetchItems, initialLimit, expandedLimit, fetchAll, getId]);

  const loadMore = useCallback(async () => {
    if (loadingMore || !hasMore) return;
    
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    abortControllerRef.current = new AbortController();
    const signal = abortControllerRef.current.signal;

    setLoadingMore(true);
    setError(null);
    try {
      const pageSize = expandedLimit - initialLimit; // Use difference as page size
      const nextBatch = requireArray<T>(await fetchItems(pageSize, currentOffset, signal));
      if (signal.aborted) return;
      setItems(prev => appendUnique(prev, nextBatch, getId));
      setCurrentOffset(prev => prev + nextBatch.length);
      setHasMore(nextBatch.length >= pageSize);
      setLoadingMore(false);
    } catch (err) {
      if (signal.aborted) return;
      console.error('Load more error:', err);
      setError(err instanceof Error ? err.message : 'An error occurred');
      setLoadingMore(false);
    }
  }, [loadingMore, hasMore, fetchItems, expandedLimit, initialLimit, currentOffset, getId]);

  const refetch = useCallback(() => load(true), [load]);

  useEffect(() => {
    load();
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, [load]);

  return { items, loading, loadingMore, error, hasMore, loadMore, refetch };
};

export default useProgressiveLoad;
