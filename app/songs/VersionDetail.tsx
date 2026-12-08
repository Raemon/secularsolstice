'use client';

import { useState, useMemo, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import VersionDetailPanel from './VersionDetailPanel';
import type { SongVersion } from './types';
import { useUser } from '../contexts/UserContext';
import { useSongs } from './SongsContext';
import { emptyVersionForm } from './versionForm';
import { postNewVersion, validateNewVersion } from './postNewVersion';

// Detail panel for a single version. The version (with content) is fetched
// server-side per route; the persistent song list does not remount around it.
const VersionDetail = ({ version, previousVersions }: { version: SongVersion; previousVersions: SongVersion[] }) => {
  const router = useRouter();
  const { userName } = useUser();
  const { songs, refetch, setListDimmed } = useSongs();

  const [isCreatingVersion, setIsCreatingVersion] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isArchiving, setIsArchiving] = useState(false);
  const [panelError, setPanelError] = useState<string | null>(null);
  const [newVersionForm, setNewVersionForm] = useState(emptyVersionForm);

  // Resolve the owning song from the persistent list for tags. Title and id
  // fall back to the server-fetched version so an off-seed song still works.
  const selectedSong = useMemo(
    () => songs.find(s => s.id === version.songId) || songs.find(s => s.versions.some(v => v.id === version.id)) || null,
    [songs, version.songId, version.id],
  );
  const songTitle = selectedSong?.title ?? (version as SongVersion & { songTitle?: string }).songTitle ?? '';
  const songId = selectedSong?.id ?? version.songId;
  const tags = selectedSong?.tags ?? [];

  const setCreating = (creating: boolean) => {
    setIsCreatingVersion(creating);
    setListDimmed(creating);
  };

  // Undim the persistent list if we navigate away mid "create version".
  useEffect(() => () => setListDimmed(false), [setListDimmed]);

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
    setNewVersionForm({
      label: version.label, content: content || '',
      audioUrl: version.audioUrl || '', slidesMovieUrl: version.slidesMovieUrl || '',
      slideMovieStart: version.slideMovieStart || 0, playMovieAudio: version.playMovieAudio ?? false,
      bpm: version.bpm || 0, transpose: version.transpose || 0,
      previousVersionId: version.id, nextVersionId: '',
      slideCredits: version.slideCredits || '', programCredits: version.programCredits || '',
      blobUrl: version.blobUrl || '',
    });
    setCreating(true);
    setPanelError(null);
  };

  const handleCancelCreateVersion = () => {
    setCreating(false);
    setPanelError(null);
  };

  const handleFormChange = (updates: Partial<typeof newVersionForm>) => {
    setNewVersionForm(prev => ({ ...prev, ...updates }));
    setPanelError(null);
  };

  const handleSubmitVersion = async () => {
    const validationError = validateNewVersion(newVersionForm, userName);
    if (validationError) { setPanelError(validationError); return; }
    if (!songId) { setPanelError('Could not determine song'); return; }
    setIsSubmitting(true);
    setPanelError(null);
    try {
      const created = await postNewVersion({ songId, form: newVersionForm, previousVersionId: version.id || null, userName });
      setCreating(false);
      await refetch();
      router.push(`/songs/${songId}/${created.id}`);
    } catch (err) {
      console.error('Error creating version:', err);
      setPanelError(err instanceof Error ? err.message : 'Failed to create version');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleArchiveVersion = async () => {
    if (!songId) return;
    if (!window.confirm('Delete this version?')) return;
    setIsArchiving(true);
    setPanelError(null);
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
      setPanelError(err instanceof Error ? err.message : 'Failed to delete version');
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
        isCreatingVersion={isCreatingVersion}
        newVersionForm={newVersionForm}
        isSubmitting={isSubmitting}
        isArchiving={isArchiving}
        error={panelError}
        songId={songId}
        tags={tags}
        onClose={handleClose}
        onTogglePreviousVersions={() => {}}
        onVersionClick={handleVersionClick}
        onCreateVersionClick={handleCreateVersionClick}
        onCancelCreateVersion={handleCancelCreateVersion}
        onFormChange={handleFormChange}
        onSubmitVersion={handleSubmitVersion}
        onArchiveVersion={handleArchiveVersion}
      />
    </div>
  );
};

export default VersionDetail;
