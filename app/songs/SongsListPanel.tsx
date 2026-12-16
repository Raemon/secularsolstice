'use client';

import { useState, useEffect, useRef, useMemo, useDeferredValue } from 'react';
import { useRouter, useParams } from 'next/navigation';
import SearchInput from './SearchInput';
import SongItem from './SongItem';
import type { Song } from './types';
import { useSongs } from './SongsContext';
import InlineListError from '../components/InlineListError';
import SortDropdown, { LIST_SORT_CHOICES, type ListSortOption } from '../components/SortDropdown';
import NewSongMenu from './NewSongMenu';
import ShowArchivedButton from '../components/ShowArchivedButton';
import ListDensityMenu, { type ListDensity } from './ListDensityMenu';

// Lowercased title, tags and version labels, cached per song object (refetches
// replace song objects rather than mutating them). Fields are joined with \n,
// which a one-line search term can't contain, so matches never span fields.
const searchKeys = new WeakMap<Song, string>();
const searchKey = (song: Song) => {
  let key = searchKeys.get(song);
  if (key === undefined) {
    key = [song.title, ...song.tags, ...song.versions.map(v => v.label)].join('\n').toLowerCase();
    searchKeys.set(song, key);
  }
  return key;
};

// The /songs list. Stays mounted (hidden) while a song is open; selection is
// derived from the URL params, so navigation never re-fetches or remounts it.
const SongsListPanel = ({ hasDetail }: { hasDetail: boolean }) => {
  const router = useRouter();
  const params = useParams<{ songId?: string; versionId?: string }>();
  const selectedSongId = params?.songId;
  const selectedVersionId = params?.versionId;

  const { songs, loading, loadingMore, error } = useSongs();
  const [searchTerm, setSearchTerm] = useState('');
  const [sortOption, setSortOption] = useState<ListSortOption>('recently-updated');
  const [density, setDensity] = useState<ListDensity>('compact');
  const [showArchived, setShowArchived] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);

  const changeSearchTerm = (value: string) => {
    if (!searchTerm.trim() && value.trim()) setDensity('expanded');
    setSearchTerm(value);
  };

  // Sort once per (songs, sort option); filtering a pre-sorted list keeps order.
  const archivedCount = useMemo(() => songs.filter(song => song.archived).length, [songs]);
  const sortedSongs = useMemo(() => {
    const keyed = songs.filter(song => showArchived || !song.archived).map(song => ({
      song,
      onlyReadme: song.versions.length > 0 && song.versions.every(v => v.label === 'README.md'),
      title: song.title.toLowerCase(),
      latest: song.versions.length ? Math.max(...song.versions.map(v => new Date(v.createdAt).getTime())) : null,
    }));
    keyed.sort((a, b) => {
      if (a.onlyReadme !== b.onlyReadme) return a.onlyReadme ? 1 : -1;
      if (sortOption === 'alphabetical') return a.title.localeCompare(b.title);
      if (sortOption === 'recently-updated') {
        if (a.latest === null || b.latest === null) return a.latest === b.latest ? 0 : a.latest === null ? 1 : -1;
        return b.latest - a.latest;
      }
      return 0;
    });
    return keyed.map(k => k.song);
  }, [songs, sortOption, showArchived]);

  // Typing stays responsive: the list re-renders with the deferred term in the background.
  const deferredSearchTerm = useDeferredValue(searchTerm);
  const filteredSongs = useMemo(() => {
    // Untrimmed, to agree with HighlightMatch.
    const needle = deferredSearchTerm.toLowerCase();
    if (!needle.trim()) return sortedSongs;
    return sortedSongs.filter(song => searchKey(song).includes(needle));
  }, [sortedSongs, deferredSearchTerm]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === '/' && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
      const isTyping = ['INPUT', 'TEXTAREA'].includes(document.activeElement?.tagName ?? '') || (document.activeElement as HTMLElement | null)?.isContentEditable;
      if (e.key === 'Escape' && hasDetail && !isTyping && !e.defaultPrevented) {
        router.push('/songs');
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [hasDetail, router]);

  // A failed background refresh keeps the list already shown (e.g. the SSR seed).
  if (error && songs.length === 0) {
    return <p className="text-red-600 px-4">Error: {error}</p>;
  }

  if (loading) {
    return <p className="text-gray-400 px-4">Loading songs...</p>;
  }

  return (
    <div className="sm:px-4 max-w-[650px] min-w-0 flex-1 w-full">
      <div className="flex flex-wrap gap-y-2 items-center sticky top-0 bg-[#11101b] px-3 sm:px-0 py-3 md:py-4 gap-x-3 z-10">
        <SearchInput ref={searchInputRef} searchTerm={searchTerm} onSearchChange={changeSearchTerm} />
        <SortDropdown choices={LIST_SORT_CHOICES} value={sortOption} onChange={setSortOption} />
        <ListDensityMenu density={density} onChange={setDensity} />
        <NewSongMenu />
      </div>
      {filteredSongs.map((song) => (
        <div key={song.id} className={song.archived ? 'opacity-60' : undefined}>
          <SongItem
            song={song}
            selectedSongId={selectedSongId}
            selectedVersionId={selectedVersionId}
            searchTerm={deferredSearchTerm}
            compact={density === 'compact'}
          />
        </div>
      ))}
      {!loadingMore && <ShowArchivedButton count={archivedCount} shown={showArchived} onToggle={() => setShowArchived(!showArchived)} className="px-3 sm:px-0 py-3" />}
      {loadingMore && <span className="text-xs text-gray-400 block px-3 py-2">loading...</span>}
      <InlineListError error={error} className="px-3" />
    </div>
  );
};

export default SongsListPanel;
