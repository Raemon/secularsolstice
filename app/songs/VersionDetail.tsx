'use client';

import { useState, useMemo, useEffect, useRef } from 'react';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import { VersionDetailBody } from './VersionDetailPanel';
import SongPageLayout from './SongPageLayout';
import SongVersionsNav from './SongVersionsNav';
import { useUser } from '../contexts/UserContext';
import type { SongVersion } from './types';
import { useSongs } from './SongsContext';
import { useCreateVersion, postNewVersion, validateNewVersion } from './useCreateVersion';
import { versionToForm } from './versionForm';
import OlderVersionBanner from './OlderVersionBanner';
import useSignInPrompt from '../components/useSignInPrompt';
import type { CurrentVersionSummary } from '@/lib/songsRepository';

// A song's page with one version selected. `?edit=1` opens it in the editor.
const VersionDetail = ({ version, previousVersions, currentVersion = null }: { version: SongVersion; previousVersions: SongVersion[]; currentVersion?: CurrentVersionSummary | null }) => {
  const router = useRouter();
  const pathname = usePathname();
  const wantsEdit = useSearchParams().get('edit') !== null;
  const { songs, refetch } = useSongs();
  const { canEdit, loading: userLoading, userName } = useUser();
  const { requireSignIn, signInModal, needsSignIn } = useSignInPrompt();
  const [isArchiving, setIsArchiving] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);
  const isOlderVersion = !!currentVersion && currentVersion.id !== version.id;
  // Saving from an older version continues the current version's history rather than branching off.
  const parentVersionId = isOlderVersion ? currentVersion.id : version.id;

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
    creation.start(versionToForm(version, content || ''));
  };

  const startedEditFromUrl = useRef(false);
  useEffect(() => {
    if (!wantsEdit || userLoading || !canEdit || startedEditFromUrl.current) return;
    startedEditFromUrl.current = true;
    handleCreateVersionClick();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [wantsEdit, userLoading, canEdit]);

  const handleCancel = () => {
    creation.cancel();
    if (wantsEdit) router.replace(pathname);
  };

  const handleEditFromNav = (v: SongVersion) => {
    if (v.id === version.id) handleCreateVersionClick();
    else router.push(`/songs/${songId}/${v.id}?edit=1`);
  };

  const restoreThisVersion = async () => {
    if (!currentVersion) return;
    const form = versionToForm(version, version.content ?? '');
    const validationError = validateNewVersion(form, userName);
    if (validationError) { creation.setError(validationError); return; }
    setIsRestoring(true);
    creation.setError(null);
    try {
      const restored = await postNewVersion({ songId, form, previousVersionId: currentVersion.id, userName });
      await refetch();
      router.push(`/songs/${songId}/${restored.id}`);
    } catch (err) {
      console.error('Error restoring version:', err);
      creation.setError(err instanceof Error ? err.message : 'Failed to restore version');
      setIsRestoring(false);
    }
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
    <SongPageLayout
      songId={songId}
      title={songTitle}
      tags={tags}
      disableClose={creation.isCreating}
      nav={<SongVersionsNav songId={songId} versions={selectedSong?.versions ?? [version]} activeVersion={version} onEdit={handleEditFromNav} />}
    >
      <VersionDetailBody
        songTitle={songTitle}
        version={version}
        previousVersions={previousVersions}
        isCreatingVersion={creation.isCreating}
        newVersionForm={creation.form}
        isSubmitting={creation.isSubmitting}
        isArchiving={isArchiving}
        error={creation.error}
        songId={songId}
        tags={tags}
        onCreateVersionClick={handleCreateVersionClick}
        onCancelCreateVersion={handleCancel}
        onFormChange={creation.updateForm}
        onSubmitVersion={() => creation.submit(parentVersionId || null)}
        onArchiveVersion={handleArchiveVersion}
        notice={isOlderVersion && (
          <OlderVersionBanner
            version={version}
            currentVersion={currentVersion}
            songId={songId}
            isRestoring={isRestoring}
            needsSignIn={needsSignIn}
            onRestore={() => requireSignIn(restoreThisVersion)}
          />
        )}
      />
      {signInModal}
    </SongPageLayout>
  );
};

export default VersionDetail;
