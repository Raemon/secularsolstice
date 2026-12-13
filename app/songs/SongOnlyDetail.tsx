'use client';

import { useRouter } from 'next/navigation';
import SongInfoHeader from './SongInfoHeader';
import VersionHeader from './VersionHeader';
import VersionContent from './VersionContent';
import CreateVersionForm from './CreateVersionForm';
import { useSongs } from './SongsContext';
import { useUser } from '../contexts/UserContext';
import Tooltip from '../components/Tooltip';
import { emptyVersionForm } from './versionForm';
import { useCreateVersion } from './useCreateVersion';

// All-versions view for a single song. Reads from the persistent list
// context, which already carries the latest version per label with content.
const SongOnlyDetail = ({ songId }: { songId: string }) => {
  const router = useRouter();
  const { songs, loading, loadingMore, refetch } = useSongs();
  const { canEdit, loading: userLoading } = useUser();
  const song = songs.find(s => s.id === songId) || null;
  const creation = useCreateVersion(songId);

  const handleClose = () => router.push('/songs');
  const handleSubmit = () => creation.submit(creation.form.previousVersionId.trim() || null);

  if (!song) {
    // The seed only holds the most-recent songs; the full corpus arrives
    // via the background fetch, so keep showing "Loading…" until it lands.
    const stillLoading = loading || loadingMore;
    return (
      <div className="flex-1 min-w-0 xl:h-[calc(100vh-250px)] xl:overflow-y-auto xl:sticky xl:top-0">
        <div className="md:pl-4 w-full lg:p-20 relative max-w-4xl mx-auto">
          <p className="text-gray-400">{stillLoading ? 'Loading…' : 'Song not found.'}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex-1 min-w-0 xl:h-[calc(100vh-250px)] xl:overflow-y-auto xl:sticky xl:top-0">
      <div className="md:pl-4 w-full lg:p-20 relative max-w-4xl mx-auto">
        <SongInfoHeader
          songId={song.id}
          title={song.title}
          tags={song.tags}
          onClose={handleClose}
          onArchive={refetch}
          disableClose={creation.isCreating}
        />
        <div className="flex justify-end my-4 border-b border-gray-500 pb-2">
          {canEdit || userLoading ? (
            <button
              onClick={creation.isCreating ? creation.cancel : () => creation.start(emptyVersionForm)}
              disabled={creation.isSubmitting || !canEdit}
              className="text-gray-400 text-xs py-2 md:py-0 hover:text-gray-200 disabled:opacity-50"
            >
              {creation.isCreating ? 'Cancel' : '+ Version'}
            </button>
          ) : (
            <Tooltip content="Log in to add a version" placement="left-start">
              <button disabled className="text-gray-400 text-xs opacity-50 cursor-not-allowed">+ Version</button>
            </Tooltip>
          )}
        </div>
        {creation.isCreating && (
          <div className="mb-8">
            <CreateVersionForm
              form={creation.form}
              onFormChange={creation.updateForm}
              onSubmit={handleSubmit}
              onCancel={creation.cancel}
              isSubmitting={creation.isSubmitting}
              error={creation.error}
              autosaveKey={`new-version-${songId}`}
              songId={songId}
            />
          </div>
        )}
        {!creation.isCreating && [...song.versions].sort((a, b) => {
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
