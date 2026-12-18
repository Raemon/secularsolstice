'use client';

import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import VersionDetail from './VersionDetail';
import SongPageLayout from './SongPageLayout';
import { SongTagsSection } from './SongTags';
import SongVersionsNav, { defaultVersion } from './SongVersionsNav';
import CreateVersionForm from './CreateVersionForm';
import { useSongs } from './SongsContext';
import { emptyVersionForm } from './versionForm';
import { useCreateVersion } from './useCreateVersion';
import type { Song } from './types';

const SongNotLoaded = ({ stillLoading }: { stillLoading: boolean }) => (
  <div className="max-w-[680px] mx-auto px-4 sm:px-8">
    <p className="text-gray-400">{stillLoading ? 'Loading…' : 'Song not found.'}</p>
  </div>
);

const NewVersion = ({ song }: { song: Song }) => {
  const router = useRouter();
  const creation = useCreateVersion(song.id);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { creation.start(emptyVersionForm); }, []);

  const backToSong = () => {
    creation.cancel();
    router.replace(`/songs/${song.id}`);
  };

  return (
    <SongPageLayout
      songId={song.id}
      title={song.title}
      createdBy={song.createdBy}
      nav={<SongVersionsNav songId={song.id} versions={song.versions} isNewActive />}
    >
      <div className="mt-16">
        <CreateVersionForm
          form={creation.form}
          onFormChange={creation.updateForm}
          onSubmit={() => creation.submit(creation.form.previousVersionId.trim() || null)}
          onCancel={backToSong}
          isSubmitting={creation.isSubmitting}
          error={creation.error}
          autosaveKey={`new-version-${song.id}`}
          songId={song.id}
          canSetPreviousVersion
        />
      </div>
    </SongPageLayout>
  );
};

// A song missing from the list (someone else's draft, opened by its link) is fetched on its own.
const useUnlistedSong = (songId: string, listed: boolean, listLoaded: boolean): Song | null | undefined => {
  const [fetched, setFetched] = useState<{ id: string; song: Song | null } | null>(null);
  const wanted = !listed && listLoaded;
  useEffect(() => {
    if (!wanted) return;
    let cancelled = false;
    fetch(`/api/songs/${songId}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { song?: Song } | null) => { if (!cancelled) setFetched({ id: songId, song: data?.song ?? null }); })
      .catch(() => { if (!cancelled) setFetched({ id: songId, song: null }); });
    return () => { cancelled = true; };
  }, [songId, wanted]);
  return fetched?.id === songId ? fetched.song : undefined;
};

// /songs/<id>: the README (or newest file) selected, from the song list already
// in memory so it appears without a round trip. `?new=1` shows the new-version form.
const SongOnlyDetail = ({ songId }: { songId: string }) => {
  const { songs, loading, loadingMore, refetch } = useSongs();
  const isNew = useSearchParams().get('new') !== null;
  const listedSong = songs.find(s => s.id === songId);
  const unlistedSong = useUnlistedSong(songId, Boolean(listedSong), !loading && !loadingMore);
  const song = listedSong ?? unlistedSong ?? undefined;

  if (!song) return <SongNotLoaded stillLoading={loading || loadingMore || (!listedSong && unlistedSong === undefined)} />;
  if (isNew) return <NewVersion song={song} />;

  const version = defaultVersion(song.versions);
  if (!version) {
    return (
      <SongPageLayout songId={song.id} title={song.title} createdBy={song.createdBy} archived={song.archived} onArchivedChange={refetch} nav={<SongVersionsNav songId={song.id} versions={[]} />}>
        <p className="mt-16 text-gray-400 text-sm">No versions yet.</p>
        <SongTagsSection songId={song.id} tags={song.tags} draft={song.draft} createdBy={song.createdBy} onDraftChange={refetch} />
      </SongPageLayout>
    );
  }
  return <VersionDetail key={version.id} version={version} previousVersions={[]} song={listedSong ? undefined : song} />;
};

export default SongOnlyDetail;
