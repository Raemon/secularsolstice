'use client';

import { useParams } from 'next/navigation';
import SongOnlyDetail from './SongOnlyDetail';
import VersionDetail from './VersionDetail';
import { useSongs } from './SongsContext';

const VersionSkeleton = () => (
  <div className="max-w-[680px] mx-auto px-4 sm:px-8 space-y-3">
    <div className="h-10 w-64 bg-gray-800 animate-pulse rounded mb-12" />
    <div className="h-4 w-full bg-gray-800 animate-pulse rounded" />
    <div className="h-4 w-3/4 bg-gray-800 animate-pulse rounded" />
    <div className="h-4 w-5/6 bg-gray-800 animate-pulse rounded" />
  </div>
);

// Shown while a song route loads from the server: the same page, rendered
// from the song list already in memory, so clicking a song is instant.
const SongRouteFallback = () => {
  const { songId, versionId } = useParams<{ songId: string; versionId?: string }>();
  const { songs } = useSongs();
  if (!versionId) return <SongOnlyDetail songId={songId} />;
  const version = songs.find(s => s.id === songId)?.versions.find(v => v.id === versionId);
  if (!version) return <VersionSkeleton />;
  return <VersionDetail version={version} previousVersions={[]} />;
};

export default SongRouteFallback;
