'use client';

import { useState, useMemo, useEffect, useRef } from 'react';
import { useRouter, useSearchParams, usePathname } from 'next/navigation';
import { VersionDetailBody } from './VersionDetailPanel';
import SongPageLayout from './SongPageLayout';
import SongVersionsNav from './SongVersionsNav';
import { useUser } from '../contexts/UserContext';
import type { Song, SongVersion, CurrentVersionSummary } from './types';
import { useSongs } from './SongsContext';
import { useCreateVersion } from './useCreateVersion';
import { versionToForm } from './versionForm';
import OlderVersionBanner, { olderVersionNoticeClass } from './OlderVersionBanner';
import { fetchJson } from '@/lib/fetchJson';
import useSignInPrompt from '../components/useSignInPrompt';

// A song's page with one version selected. `?edit=1` opens it in the editor.
// `song` stands in for a song missing from the list, such as someone else's draft opened by its link.
const VersionDetail = ({ version, previousVersions, song, currentVersion = null }: { version: SongVersion; previousVersions: SongVersion[]; song?: Song; currentVersion?: CurrentVersionSummary | null }) => {
  const router = useRouter();
  const pathname = usePathname();
  const wantsEdit = useSearchParams().get('edit') !== null;
  const { songs, refetch } = useSongs();
  const { canEdit, loading: userLoading } = useUser();
  const { requireSignIn, signInModal, needsSignIn } = useSignInPrompt();
  const [isArchiving, setIsArchiving] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);
  const isOlderVersion = !!currentVersion && currentVersion.id !== version.id;

  // Resolve the owning song from the persistent list for tags. Title and id
  // fall back to the server-fetched version so an off-seed song still works.
  const selectedSong = useMemo(
    () => songs.find(s => s.id === version.songId) || songs.find(s => s.versions.some(v => v.id === version.id)) || song || null,
    [songs, version.songId, version.id, song],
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
    setIsRestoring(true);
    creation.setError(null);
    try {
      const { version: restored } = await fetchJson<{ version: SongVersion }>(`/api/songs/versions/${version.id}/restore`, { method: 'POST' });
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
    setIsArchiving(true);
    creation.setError(null);
    try {
      // Saves a new version with the flag flipped; the same button undoes it.
      const response = await fetch(`/api/songs/versions/${version.id}/archive`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ archived: !version.archived }),
      });
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || 'Failed to archive version');
      }
      await refetch();
      router.push(`/songs/${songId}`);
    } catch (err) {
      console.error('Error archiving version:', err);
      creation.setError(err instanceof Error ? err.message : 'Failed to archive version');
    } finally {
      setIsArchiving(false);
    }
  };

  return (
    <SongPageLayout
      songId={songId}
      title={songTitle}
      createdBy={selectedSong?.createdBy ?? null}
      archived={selectedSong?.archived}
      onArchivedChange={refetch}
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
        draft={selectedSong?.draft}
        songCreatedBy={selectedSong?.createdBy}
        onDraftChange={refetch}
        onCreateVersionClick={handleCreateVersionClick}
        onCancelCreateVersion={handleCancel}
        onFormChange={creation.updateForm}
        onSubmitVersion={() => creation.submit(version.id || null)}
        onArchiveVersion={handleArchiveVersion}
        editNotice={isOlderVersion && (
          <div role="status" className={`mb-4 ${olderVersionNoticeClass}`}>
            You&apos;re editing an older version. Saving makes this text the current <span className="font-mono">{version.label}</span>; the current version stays in History.
          </div>
        )}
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
