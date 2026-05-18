'use client';

import { createContext, useContext, useState, useMemo, useEffect } from 'react';
import type { Song } from './types';
import useSongsProgressiveLoad from '../hooks/useSongsProgressiveLoad';

type SongsContextValue = {
  songs: Song[];
  loading: boolean;
  loadingMore: boolean;
  error: string | null;
  refetch: () => Promise<void>;
  // True while a version is being created, to dim the persistent list panel.
  listDimmed: boolean;
  setListDimmed: (dimmed: boolean) => void;
};

const SongsContext = createContext<SongsContextValue | null>(null);

const REVALIDATE_MIN_INTERVAL_MS = 10_000;

// Mounted once in the persistent (browse) layout; seeded with the
// server-rendered list for an instant first paint.
export const SongsProvider = ({ initialSongs, children }: { initialSongs: Song[]; children: React.ReactNode }) => {
  const { songs, loading, loadingMore, error, refetch } = useSongsProgressiveLoad(initialSongs);
  const [listDimmed, setListDimmed] = useState(false);

  // The provider never remounts, so revalidate on tab focus to pick up
  // edits made by collaborators in other tabs/sessions.
  useEffect(() => {
    let lastRefetch = Date.now();
    const revalidate = () => {
      if (document.visibilityState !== 'visible') return;
      if (Date.now() - lastRefetch < REVALIDATE_MIN_INTERVAL_MS) return;
      lastRefetch = Date.now();
      refetch();
    };
    document.addEventListener('visibilitychange', revalidate);
    window.addEventListener('focus', revalidate);
    return () => {
      document.removeEventListener('visibilitychange', revalidate);
      window.removeEventListener('focus', revalidate);
    };
  }, [refetch]);

  const value = useMemo<SongsContextValue>(
    () => ({ songs, loading, loadingMore, error, refetch, listDimmed, setListDimmed }),
    [songs, loading, loadingMore, error, refetch, listDimmed],
  );

  return <SongsContext.Provider value={value}>{children}</SongsContext.Provider>;
};

export const useSongs = (): SongsContextValue => {
  const ctx = useContext(SongsContext);
  if (!ctx) throw new Error('useSongs must be used within a SongsProvider');
  return ctx;
};
