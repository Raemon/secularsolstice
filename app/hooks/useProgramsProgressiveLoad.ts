'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import type { Program } from '../programs/types';
import { appendUnique, fetchList } from '@/lib/fetchJson';

const INITIAL_BATCH_SIZE = 20;

// Module-level cache to persist programs across navigations
let cachedPrograms: Program[] = [];
let cacheTimestamp = 0;

type UseProgramsProgressiveLoadResult = {
  programs: Program[];
  loading: boolean;
  loadingMore: boolean;
  error: string | null;
  refetch: () => Promise<void>;
};

const useProgramsProgressiveLoad = (): UseProgramsProgressiveLoadResult => {
  const hasCachedData = cachedPrograms.length > 0;
  const [programs, setPrograms] = useState<Program[]>(cachedPrograms);
  const [loading, setLoading] = useState(!hasCachedData);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const mountTimestampRef = useRef(cacheTimestamp);

  // Shown programs stay until the full list replaces them.
  const fetchPrograms = useCallback(async () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    abortControllerRef.current = new AbortController();
    const signal = abortControllerRef.current.signal;

    // Only show loading if we don't have cached data
    if (cachedPrograms.length === 0) setLoading(true);
    setError(null);

    const showAndCache = (next: Program[]) => {
      cachedPrograms = next;
      cacheTimestamp = Date.now();
      setPrograms(next);
    };

    try {
      const initialPrograms = await fetchList<Program>(`/api/programs?limit=${INITIAL_BATCH_SIZE}`, 'programs', { signal, cache: 'default' });
      if (signal.aborted) return;
      const isEverything = initialPrograms.length < INITIAL_BATCH_SIZE;
      if (cachedPrograms.length === 0 || isEverything) showAndCache(initialPrograms);
      setLoading(false);
      if (isEverything) return;

      setLoadingMore(true);
      const remainingPrograms = await fetchList<Program>(`/api/programs?offset=${INITIAL_BATCH_SIZE}`, 'programs', { signal, cache: 'default' });
      if (signal.aborted) return;
      showAndCache(appendUnique(initialPrograms, remainingPrograms, p => p.id));
      setLoadingMore(false);
    } catch (err) {
      if (signal.aborted) return;
      console.error('Programs load error:', err);
      setError(err instanceof Error ? err.message : 'An error occurred');
      setLoading(false);
      setLoadingMore(false);
    }
  }, []);

  useEffect(() => {
    // If cache was updated by another instance, sync state
    if (cacheTimestamp > mountTimestampRef.current && cachedPrograms.length > 0) {
      setPrograms(cachedPrograms);
      mountTimestampRef.current = cacheTimestamp;
    }
    fetchPrograms();
    return () => {
      if (abortControllerRef.current) abortControllerRef.current.abort();
    };
  }, [fetchPrograms]);

  return { programs, loading, loadingMore, error, refetch: fetchPrograms };
};

export default useProgramsProgressiveLoad;