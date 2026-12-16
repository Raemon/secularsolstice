'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { requireArray } from '@/lib/fetchJson';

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
  const loadedIdsRef = useRef<Set<string>>(new Set());

  const itemsRef = useRef<T[]>([]);
  itemsRef.current = items;
  const shownQueryRef = useRef<typeof fetchItems | null>(null);

  // A refetch keeps what's shown until its replacement arrives, so a failed request loses nothing.
  // A different query starts empty: what's shown belongs to the old one.
  const load = useCallback(async () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    abortControllerRef.current = new AbortController();
    const signal = abortControllerRef.current.signal;
    const isRefetch = shownQueryRef.current === fetchItems && itemsRef.current.length > 0;
    shownQueryRef.current = fetchItems;

    if (!isRefetch) {
      setItems([]);
      setLoading(true);
    }
    setError(null);

    try {
      // First batch - quick initial load, shown at once only when there is nothing to show yet
      const first = requireArray(await fetchItems(initialLimit, 0, signal));
      if (signal.aborted) return;
      const commit = (next: T[]) => {
        setItems(next);
        loadedIdsRef.current = new Set(getId ? next.map(getId) : []);
      };
      if (!isRefetch || first.length < initialLimit) commit(first);
      setLoading(false);

      // If we got fewer than requested, there's nothing more
      if (first.length < initialLimit) {
        setHasMore(false);
        return;
      }

      // Load expanded batch in background
      setLoadingMore(true);

      if (fetchAll) {
        // Fetch everything past the first batch, merged without duplicates
        const remaining = requireArray(await fetchItems(0, initialLimit, signal));
        if (signal.aborted) return;
        const firstIds = new Set(getId ? first.map(getId) : []);
        commit([...first, ...(getId ? remaining.filter(item => !firstIds.has(getId(item))) : remaining)]);
        setHasMore(false);
      } else {
        // Fetch up to expanded limit (replaces what's shown)
        const expandedBatch = requireArray(await fetchItems(expandedLimit, 0, signal));
        if (signal.aborted) return;

        commit(expandedBatch);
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
      const nextBatch = requireArray(await fetchItems(pageSize, currentOffset, signal));
      if (signal.aborted) return;
      
      if (getId) {
        const newItems = nextBatch.filter(item => !loadedIdsRef.current.has(getId(item)));
        newItems.forEach(item => loadedIdsRef.current.add(getId(item)));
        setItems(prev => [...prev, ...newItems]);
      } else {
        setItems(prev => [...prev, ...nextBatch]);
      }
      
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

  useEffect(() => {
    load();
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, [load]);

  return { items, loading, loadingMore, error, hasMore, loadMore, refetch: load };
};

export default useProgressiveLoad;
