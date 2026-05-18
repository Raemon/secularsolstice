'use client';

import { useState, useMemo, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import VersionDetailPanel from './VersionDetailPanel';
import type { SongVersion } from './types';
import { useUser } from '../contexts/UserContext';
import { useSongs } from './SongsContext';
import { detectFileType } from '@/lib/lyricsExtractor';
import { generateChordmarkRenderedContent } from '../chordmark-converter/clientRenderUtils';

const emptyForm = {
  label: '', content: '', audioUrl: '', slidesMovieUrl: '', slideMovieStart: 0,
  playMovieAudio: false, bpm: 0, transpose: 0, previousVersionId: '', nextVersionId: '',
  slideCredits: '', programCredits: '', blobUrl: '',
};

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
  const [newVersionForm, setNewVersionForm] = useState(emptyForm);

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
    const trimmedLabel = newVersionForm.label.trim();
    if (!trimmedLabel) { setPanelError('Label is required'); return; }
    if (!userName || userName.trim().length < 3) {
      setPanelError('Please set your username (at least 3 characters) before creating versions');
      return;
    }
    if (!songId) { setPanelError('Could not determine song'); return; }
    setIsSubmitting(true);
    setPanelError(null);
    try {
      const fileType = detectFileType(trimmedLabel, newVersionForm.content);
      const renderedContent = fileType === 'chordmark' && newVersionForm.content
        ? generateChordmarkRenderedContent(newVersionForm.content) : undefined;
      const response = await fetch('/api/songs/versions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          songId, label: trimmedLabel, content: newVersionForm.content || null,
          audioUrl: newVersionForm.audioUrl || null, slidesMovieUrl: newVersionForm.slidesMovieUrl || null,
          slideMovieStart: newVersionForm.slideMovieStart ?? null, playMovieAudio: newVersionForm.playMovieAudio ?? false,
          bpm: newVersionForm.bpm || null,
          transpose: newVersionForm.transpose ?? null, previousVersionId: version.id || null,
          createdBy: userName, renderedContent, slideCredits: newVersionForm.slideCredits || null,
          programCredits: newVersionForm.programCredits || null, blobUrl: newVersionForm.blobUrl || null,
        }),
      });
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || 'Failed to create version');
      }
      const data = await response.json();
      setCreating(false);
      await refetch();
      router.push(`/songs/${songId}/${data.version.id}`);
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
