'use client';

import { useCallback, useRef } from 'react';
import { ChangelogVersion } from './useChangelogProgressiveLoad';
import { ProgramChangelogVersion } from './useProgramChangelogProgressiveLoad';
import { useProgressiveLoad } from './useProgressiveLoad';
import { fetchList } from '@/lib/fetchJson';

const INITIAL_BATCH_SIZE = 20;
const FULL_BATCH_SIZE = 500;

export type CombinedChangelogItem =
  | { type: 'song'; data: ChangelogVersion }
  | { type: 'program'; data: ProgramChangelogVersion };

type UseCombinedChangelogResult = {
  items: CombinedChangelogItem[];
  loading: boolean;
  loadingMore: boolean;
  error: string | null;
  hasMore: boolean;
  loadMore: () => Promise<void>;
};

// Per-stream offsets at a given position in the merged list.
type Cursor = { song: number; program: number };

const getId = (item: CombinedChangelogItem) => `${item.type}-${item.data.id}`;
const byDateDesc = (a: CombinedChangelogItem, b: CombinedChangelogItem) =>
  new Date(b.data.createdAt).getTime() - new Date(a.data.createdAt).getTime();

const useCombinedChangelogProgressiveLoad = ({ username, excludeUsername }: { username?: string; excludeUsername?: string } = {}): UseCombinedChangelogResult => {
  // Merged offset -> stream offsets, recorded after each page so the next page
  // resumes each stream exactly where the merged list left it.
  const cursorsRef = useRef(new Map<number, Cursor>());

  // Returns merged items [offset, offset + limit). The next `limit` merged
  // items take at most `limit` from each stream, so fetch that many from both,
  // merge by date and keep the first `limit`. Leftovers are refetched next page,
  // which keeps the visible list free of date gaps between the two streams.
  const fetchItems = useCallback(async (limit: number, offset: number, signal: AbortSignal): Promise<CombinedChangelogItem[]> => {
    const cursor = offset === 0 ? { song: 0, program: 0 } : cursorsRef.current.get(offset);
    if (!cursor) throw new Error('Changelog paging out of sync; reload to continue');
    const filters = (username ? `&username=${encodeURIComponent(username)}` : '')
      + (excludeUsername ? `&excludeUsername=${encodeURIComponent(excludeUsername)}` : '');
    const get = <V,>(path: string, streamOffset: number) =>
      fetchList<V>(`/api/${path}?limit=${limit}&offset=${streamOffset}${filters}`, 'versions', { signal, cache: 'default' });
    const [songs, programs] = await Promise.all([
      get<ChangelogVersion>('changelog', cursor.song),
      get<ProgramChangelogVersion>('program-changelog', cursor.program),
    ]);
    const page = [
      ...songs.map(data => ({ type: 'song' as const, data })),
      ...programs.map(data => ({ type: 'program' as const, data })),
    ].sort(byDateDesc).slice(0, limit);
    if (!signal.aborted) {
      const songCount = page.filter(i => i.type === 'song').length;
      cursorsRef.current.set(offset + page.length, { song: cursor.song + songCount, program: cursor.program + page.length - songCount });
    }
    return page;
  }, [username, excludeUsername]);

  const { items, loading, loadingMore, error, hasMore, loadMore } = useProgressiveLoad<CombinedChangelogItem>({
    initialLimit: INITIAL_BATCH_SIZE,
    expandedLimit: FULL_BATCH_SIZE,
    fetchItems,
    getId,
  });

  return { items, loading, loadingMore, error, hasMore, loadMore };
};

export default useCombinedChangelogProgressiveLoad;
