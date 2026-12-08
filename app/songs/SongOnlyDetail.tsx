'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import SongInfoHeader from './SongInfoHeader';
import VersionHeader from './VersionHeader';
import VersionContent from './VersionContent';
import CreateVersionForm from './CreateVersionForm';
import { useSongs } from './SongsContext';
import { useUser } from '../contexts/UserContext';
import Tooltip from '../components/Tooltip';
import { emptyVersionForm, type VersionForm } from './versionForm';
import { postNewVersion, validateNewVersion } from './postNewVersion';

// All-versions view for a single song. Reads from the persistent list
// context, which already carries the latest version per label with content.
const SongOnlyDetail = ({ songId }: { songId: string }) => {
  const router = useRouter();
  const { songs, loading, loadingMore, refetch, setListDimmed } = useSongs();
  const { canEdit, userName } = useUser();
  const song = songs.find(s => s.id === songId) || null;

  const [isCreatingVersion, setIsCreatingVersion] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState<VersionForm>(emptyVersionForm);

  const setCreating = (creating: boolean) => {
    setIsCreatingVersion(creating);
    setListDimmed(creating);
  };

  useEffect(() => () => setListDimmed(false), [setListDimmed]);

  const handleClose = () => router.push('/songs');

  const handleStartCreating = () => {
    setForm(emptyVersionForm);
    setError(null);
    setCreating(true);
  };

  const handleCancel = () => {
    setCreating(false);
    setError(null);
  };

  const handleSubmit = async () => {
    const validationError = validateNewVersion(form, userName);
    if (validationError) { setError(validationError); return; }
    setIsSubmitting(true);
    setError(null);
    try {
      const created = await postNewVersion({ songId, form, previousVersionId: form.previousVersionId.trim() || null, userName });
      setCreating(false);
      await refetch();
      router.push(`/songs/${songId}/${created.id}`);
    } catch (err) {
      console.error('Error creating version:', err);
      setError(err instanceof Error ? err.message : 'Failed to create version');
    } finally {
      setIsSubmitting(false);
    }
  };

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
          disableClose={isCreatingVersion}
        />
        <div className="flex justify-end my-4 border-b border-gray-500 pb-2">
          {canEdit ? (
            <button
              onClick={isCreatingVersion ? handleCancel : handleStartCreating}
              disabled={isSubmitting}
              className="text-gray-400 text-xs hover:text-gray-200 disabled:opacity-50"
            >
              {isCreatingVersion ? 'Cancel' : '+ Version'}
            </button>
          ) : (
            <Tooltip content="Log in to add a version" placement="left-start">
              <button disabled className="text-gray-400 text-xs opacity-50 cursor-not-allowed">+ Version</button>
            </Tooltip>
          )}
        </div>
        {isCreatingVersion && (
          <div className="mb-8">
            <CreateVersionForm
              form={form}
              onFormChange={updates => { setForm(prev => ({ ...prev, ...updates })); setError(null); }}
              onSubmit={handleSubmit}
              onCancel={handleCancel}
              isSubmitting={isSubmitting}
              error={error}
              autosaveKey={`new-version-${songId}`}
              songId={songId}
            />
          </div>
        )}
        {!isCreatingVersion && [...song.versions].sort((a, b) => {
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
