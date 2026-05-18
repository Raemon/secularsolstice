'use client';

import { useRouter } from 'next/navigation';
import SongInfoHeader from './SongInfoHeader';
import VersionHeader from './VersionHeader';
import VersionContent from './VersionContent';
import { useSongs } from './SongsContext';

// All-versions view for a single song. Reads from the persistent list
// context, which already carries the latest version per label with content.
const SongOnlyDetail = ({ songId }: { songId: string }) => {
  const router = useRouter();
  const { songs, loading, loadingMore, refetch } = useSongs();
  const song = songs.find(s => s.id === songId) || null;

  const handleClose = () => router.push('/songs');

  if (!song) {
    // The seed only holds the most-recent songs; the full corpus arrives
    // via the background fetch, so keep showing "Loading…" until it lands.
    const stillLoading = loading || loadingMore;
    return (
      <div className="flex-1 h-[calc(100vh-250px)] overflow-y-auto sticky top-0">
        <div className="pl-4 w-full lg:p-20 relative max-w-4xl mx-auto">
          <p className="text-gray-400">{stillLoading ? 'Loading…' : 'Song not found.'}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 h-[calc(100vh-250px)] overflow-y-auto sticky top-0">
      <div className="pl-4 w-full lg:p-20 relative max-w-4xl mx-auto">
        <SongInfoHeader
          songId={song.id}
          title={song.title}
          tags={song.tags}
          onClose={handleClose}
          onArchive={refetch}
        />
        {[...song.versions].sort((a, b) => {
          if (a.label === 'README.md' && b.label !== 'README.md') return -1;
          if (a.label !== 'README.md' && b.label === 'README.md') return 1;
          return 0;
        }).map(version => (
          <div key={version.id} className="mb-8 flex flex-col gap-2">
            <VersionHeader version={version} />
            <div className="border-b border-gray-500 pb-3">
              <VersionContent version={version} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default SongOnlyDetail;
