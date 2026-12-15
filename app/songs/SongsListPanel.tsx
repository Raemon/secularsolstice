'use client';

import maxBy from 'lodash/maxBy';
import { useState, useEffect, useRef, useMemo } from 'react';
import { useRouter, useParams } from 'next/navigation';
import SearchInput from './SearchInput';
import SongItem from './SongItem';
import type { SongVersion } from './types';
import { useSongs } from './SongsContext';
import SortDropdown, { LIST_SORT_CHOICES, type ListSortOption } from '../components/SortDropdown';
import NewSongMenu from './NewSongMenu';
import ListDensityMenu, { type ListDensity } from './ListDensityMenu';

const getLatestVersion = (versions: SongVersion[]) => maxBy(versions, (version) => new Date(version.createdAt).getTime());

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
  const searchInputRef = useRef<HTMLInputElement>(null);

  const changeSearchTerm = (value: string) => {
    if (!searchTerm.trim() && value.trim()) setDensity('expanded');
    setSearchTerm(value);
  };

  const filteredSongs = useMemo(() => {
    const searchLower = searchTerm.toLowerCase();
    return songs.filter(song => {
      if (song.title.toLowerCase().includes(searchLower)) return true;
      if (song.tags.some(tag => tag.toLowerCase().includes(searchLower))) return true;
      return song.versions.some(version => version.label.toLowerCase().includes(searchLower));
    }).sort((a, b) => {
      const aOnlyReadme = a.versions.length > 0 && a.versions.every(v => v.label === 'README.md');
      const bOnlyReadme = b.versions.length > 0 && b.versions.every(v => v.label === 'README.md');
      if (aOnlyReadme && !bOnlyReadme) return 1;
      if (!aOnlyReadme && bOnlyReadme) return -1;
      if (sortOption === 'alphabetical') {
        return a.title.toLowerCase().localeCompare(b.title.toLowerCase());
      } else if (sortOption === 'recently-updated') {
        if (a.versions.length === 0 && b.versions.length === 0) return 0;
        if (a.versions.length === 0) return 1;
        if (b.versions.length === 0) return -1;
        const aLatest = getLatestVersion(a.versions);
        const bLatest = getLatestVersion(b.versions);
        if (!aLatest || !bLatest) return 0;
        return new Date(bLatest.createdAt).getTime() - new Date(aLatest.createdAt).getTime();
      }
      return 0;
    });
  }, [songs, searchTerm, sortOption]);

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

  if (error) {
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
        <SongItem
          key={song.id}
          song={song}
          selectedSongId={selectedSongId}
          selectedVersionId={selectedVersionId}
          searchTerm={searchTerm}
          compact={density === 'compact'}
        />
      ))}
      {loadingMore && <span className="text-xs text-gray-400 block px-3 py-2">loading...</span>}
    </div>
  );
};

export default SongsListPanel;
