'use client';
import SongItem from './songs/SongItem';
import Link from 'next/link';
import useSongsProgressiveLoad from './hooks/useSongsProgressiveLoad';
import type { Song } from './songs/types';

type RecentSongsProps = {
  initialSongs?: Song[];
};

const ClientRecentSongs = () => {
  const { songs, loading } = useSongsProgressiveLoad();
  if (loading) return <div className="text-gray-400 text-sm">Loading...</div>;
  return <RecentSongsList songs={songs} />;
};

const RecentSongs = ({ initialSongs }: RecentSongsProps = {}) =>
  initialSongs ? <RecentSongsList songs={initialSongs} /> : <ClientRecentSongs />;

const RecentSongsList = ({ songs }: { songs: Song[] }) => {
  const recentSongs = songs.slice(0, 6);
  if (!recentSongs.length) return <div className="text-gray-400 text-sm">No recent songs</div>;

  return (
    <div>
      {recentSongs.map(song => (
        <SongItem key={song.id} song={song} showTags={false} maxVersions={1} sortReadmeFirst={false} />
      ))}
      <Link href="/songs" className="text-gray-500 p-2 text-sm text-right w-full block">View all</Link>
    </div>
  );
};

export default RecentSongs;