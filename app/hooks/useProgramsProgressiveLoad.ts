'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import type { Program } from '../programs/types';
import { requireArray } from '@/lib/fetchJson';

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

  // Already-loaded programs stay shown until the full list replaces them, so a failed request loses nothing.
  const fetchPrograms = useCallback(async () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    abortControllerRef.current = new AbortController();
    const signal = abortControllerRef.current.signal;

    // Only show loading if we don't have cached data
    if (cachedPrograms.length === 0) setLoading(true);
    setError(null);

    const commit = (next: Program[]) => {
      cachedPrograms = next;
      cacheTimestamp = Date.now();
      setPrograms(next);
    };

    try {
      // Fetch initial batch; shown at once only when there is nothing to show yet
      const initialRes = await fetch(`/api/programs?limit=${INITIAL_BATCH_SIZE}`, { signal });
      if (!initialRes.ok) throw new Error(`Failed to fetch programs: ${initialRes.status}`);
      const initialPrograms = requireArray<Program>((await initialRes.json()).programs);
      if (signal.aborted) return;
      if (cachedPrograms.length === 0 || initialPrograms.length < INITIAL_BATCH_SIZE) commit(initialPrograms);
      setLoading(false);

      if (initialPrograms.length < INITIAL_BATCH_SIZE) return;

      // Fetch remaining in background
      setLoadingMore(true);
      const remainingRes = await fetch(`/api/programs?offset=${INITIAL_BATCH_SIZE}`, { signal });
      if (!remainingRes.ok) throw new Error(`Failed to fetch remaining programs: ${remainingRes.status}`);
      const remainingPrograms = requireArray<Program>((await remainingRes.json()).programs);
      if (signal.aborted) return;

      const loadedIds = new Set(initialPrograms.map(p => p.id));
      commit([...initialPrograms, ...remainingPrograms.filter(p => !loadedIds.has(p.id))]);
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

  const refetch = useCallback(() => fetchPrograms(), [fetchPrograms]);

  return { programs, loading, loadingMore, error, refetch };
};

export default useProgramsProgressiveLoad;