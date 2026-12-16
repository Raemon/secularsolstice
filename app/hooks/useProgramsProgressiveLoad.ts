'use client';

import type { Program } from '../programs/types';
import { createProgressiveLoadCache, useProgressiveLoad, type FetchOptions } from './useProgressiveLoad';

const INITIAL_BATCH_SIZE = 20;

// Persists programs across navigations/remounts.
const cache = createProgressiveLoadCache<Program>();

type UseProgramsProgressiveLoadResult = {
  programs: Program[];
  loading: boolean;
  loadingMore: boolean;
  error: string | null;
  refetch: () => Promise<void>;
};

const getId = (p: Program) => p.id;

const fetchPrograms = async (limit: number, offset: number, signal: AbortSignal, { bypassCache }: FetchOptions): Promise<Program[]> => {
  const params = new URLSearchParams();
  if (limit > 0) params.set('limit', String(limit));
  if (offset > 0) params.set('offset', String(offset));
  if (bypassCache) params.set('t', String(Date.now()));
  const res = await fetch(`/api/programs?${params}`, { signal, cache: bypassCache ? 'no-store' : 'default' });
  if (!res.ok) throw new Error(`Failed to fetch programs: ${res.status}`);
  return (await res.json()).programs;
};

const useProgramsProgressiveLoad = (): UseProgramsProgressiveLoadResult => {
  const { items, loading, loadingMore, error, refetch } = useProgressiveLoad<Program>({
    initialLimit: INITIAL_BATCH_SIZE,
    expandedLimit: INITIAL_BATCH_SIZE,
    fetchItems: fetchPrograms,
    fetchAll: true,
    getId,
    cache,
  });
  return { programs: items, loading, loadingMore, error, refetch };
};

export default useProgramsProgressiveLoad;
