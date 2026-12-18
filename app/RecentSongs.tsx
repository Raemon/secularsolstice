'use client';
import { useState } from 'react';
import SongItem from './songs/SongItem';
import Link from 'next/link';
import useSongsProgressiveLoad from './hooks/useSongsProgressiveLoad';
import type { Song } from './songs/types';
import ShowArchivedButton from './components/ShowArchivedButton';

const SHOWN = 6;

type RecentSongsProps = {
  initialSongs?: Song[];
};

const RecentSongs = ({ initialSongs }: RecentSongsProps = {}) => {
  const { songs: clientSongs, loading: clientLoading } = useSongsProgressiveLoad();
  const songs = initialSongs || clientSongs;
  const loading = initialSongs ? false : clientLoading;
  const [showArchived, setShowArchived] = useState(false);
  const listed = songs.filter(song => !song.draft);
  // Archived songs recent enough to be listed here; the toggle appears only when there are some.
  const archivedCount = listed.slice(0, SHOWN).filter(song => song.archived).length;
  const recentSongs = listed.filter(song => showArchived || !song.archived).slice(0, SHOWN);

  if (loading) return <div className="text-gray-400 text-sm">Loading...</div>;
  if (!recentSongs.length) return <div className="text-gray-400 text-sm">No recent songs</div>;

  return (
    <div>
      {recentSongs.map(song => (
        <div key={song.id} className={song.archived ? 'opacity-60' : undefined}>
          <SongItem song={song} showTags={false} maxVersions={1} sortReadmeFirst={false} />
        </div>
      ))}
      <div className="flex items-center justify-between px-3 sm:px-4 py-3">
        <ShowArchivedButton count={archivedCount} shown={showArchived} onToggle={() => setShowArchived(!showArchived)} />
        <Link href="/songs" className="text-gray-400 hover:text-white text-xs ml-auto">View all</Link>
      </div>
    </div>
  );
};

export default RecentSongs;