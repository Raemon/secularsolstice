'use client';

import { useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import VersionDetailPanel from './VersionDetailPanel';
import type { SongVersion } from './types';
import { useSongs } from './SongsContext';
import { useCreateVersion } from './useCreateVersion';

// Detail panel for a single version. The version (with content) is fetched
// server-side per route; the persistent song list does not remount around it.
const VersionDetail = ({ version, previousVersions }: { version: SongVersion; previousVersions: SongVersion[] }) => {
  const router = useRouter();
  const { songs, refetch } = useSongs();
  const [isArchiving, setIsArchiving] = useState(false);

  // Resolve the owning song from the persistent list for tags. Title and id
  // fall back to the server-fetched version so an off-seed song still works.
  const selectedSong = useMemo(
    () => songs.find(s => s.id === version.songId) || songs.find(s => s.versions.some(v => v.id === version.id)) || null,
    [songs, version.songId, version.id],
  );
  const songTitle = selectedSong?.title ?? (version as SongVersion & { songTitle?: string }).songTitle ?? '';
  const songId = selectedSong?.id ?? version.songId;
  const tags = selectedSong?.tags ?? [];
  const creation = useCreateVersion(songId);

  const handleClose = () => router.push('/songs');

  const handleVersionClick = (v: SongVersion) => {
    if (songId) router.push(`/songs/${songId}/${v.id}`);
  };

  const handleCreateVersionClick = async () => {
    // The current version's content is lazy-loaded; fetch it so the new
    // version form is prefilled with the existing text.
    let content = version.content;
    if (content === null && version.id && version.id !== 'new') {
      try {
        const res = await fetch(`/api/songs/versions/${version.id}/content`);
        if (res.ok) content = (await res.json()).content ?? '';
      } catch {
        content = '';
      }
    }
    creation.start({
      label: version.label, content: content || '',
      audioUrl: version.audioUrl || '', slidesMovieUrl: version.slidesMovieUrl || '',
      slideMovieStart: version.slideMovieStart || 0, playMovieAudio: version.playMovieAudio ?? false,
      bpm: version.bpm || 0, transpose: version.transpose || 0,
      previousVersionId: version.id, nextVersionId: '',
      slideCredits: version.slideCredits || '', programCredits: version.programCredits || '',
      blobUrl: version.blobUrl || '',
    });
  };

  const handleArchiveVersion = async () => {
    if (!songId) return;
    if (!window.confirm('Delete this version?')) return;
    setIsArchiving(true);
    creation.setError(null);
    try {
      const response = await fetch(`/api/songs/versions/${version.id}/archive`, { method: 'POST' });
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || 'Failed to delete version');
      }
      await refetch();
      router.push(`/songs/${songId}`);
    } catch (err) {
      console.error('Error deleting version:', err);
      creation.setError(err instanceof Error ? err.message : 'Failed to delete version');
    } finally {
      setIsArchiving(false);
    }
  };

  return (
    <div className="flex-1 h-[100vh] sticky top-0 overflow-y-auto">
      <VersionDetailPanel
        songTitle={songTitle}
        version={version}
        previousVersions={previousVersions}
        isExpandedPreviousVersions={false}
        isCreatingVersion={creation.isCreating}
        newVersionForm={creation.form}
        isSubmitting={creation.isSubmitting}
        isArchiving={isArchiving}
        error={creation.error}
        songId={songId}
        tags={tags}
        onClose={handleClose}
        onTogglePreviousVersions={() => {}}
        onVersionClick={handleVersionClick}
        onCreateVersionClick={handleCreateVersionClick}
        onCancelCreateVersion={creation.cancel}
        onFormChange={creation.updateForm}
        onSubmitVersion={() => creation.submit(version.id || null)}
        onArchiveVersion={handleArchiveVersion}
      />
    </div>
  );
};

export default VersionDetail;
