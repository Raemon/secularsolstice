'use client';

import maxBy from 'lodash/maxBy';
import { useState, useEffect, useRef, useMemo } from 'react';
import { useRouter, useParams } from 'next/navigation';
import SearchInput from './SearchInput';
import SongItem from './SongItem';
import type { SongVersion } from './types';
import { useSongs } from './SongsContext';
import CreateSongButton from '../components/CreateSongButton';

const getLatestVersion = (versions: SongVersion[]) => maxBy(versions, (version) => new Date(version.createdAt).getTime());

// Persistent left-hand song list. Mounted once; selection is derived from
// the URL params, so navigation never re-fetches or remounts it.
const SongsListPanel = ({ hasDetail }: { hasDetail: boolean }) => {
  const router = useRouter();
  const params = useParams<{ songId?: string; versionId?: string }>();
  const selectedSongId = params?.songId;
  const selectedVersionId = params?.versionId;

  const { songs, loading, loadingMore, error, refetch, listDimmed } = useSongs();
  const [localError, setLocalError] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [sortOption, setSortOption] = useState<'alphabetical' | 'recently-updated'>('recently-updated');
  const searchInputRef = useRef<HTMLInputElement>(null);
  const listContainerRef = useRef<HTMLDivElement>(null);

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

  // Scroll the selected song/version into view when selection changes.
  useEffect(() => {
    if (loading || songs.length === 0 || !listContainerRef.current) return;
    const container = listContainerRef.current;
    let element: Element | null = null;
    if (selectedVersionId) {
      element = container.querySelector(`[data-version-id="${selectedVersionId}"]`);
    } else if (selectedSongId) {
      element = container.querySelector(`[data-song-id="${selectedSongId}"]`);
    }
    if (element) {
      // Only scroll off-screen selections (deep links); re-centering an
      // item the user just clicked would yank the scroll position.
      const rect = element.getBoundingClientRect();
      const isVisible = rect.top >= 0 && rect.bottom <= window.innerHeight;
      if (!isVisible) {
        element.scrollIntoView({ block: 'center', behavior: 'instant' });
      }
    }
  }, [loading, songs.length, selectedSongId, selectedVersionId]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === '/' && document.activeElement?.tagName !== 'INPUT' && document.activeElement?.tagName !== 'TEXTAREA') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
      if (e.key === 'Escape' && hasDetail) {
        router.push('/songs');
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [hasDetail, router]);

  const displayError = error || localError;
  if (displayError) {
    return <p className="text-red-600 px-4">Error: {displayError}</p>;
  }

  if (loading) {
    return <p className="text-gray-400 px-4">Loading songs...</p>;
  }

  return (
    <div
      ref={listContainerRef}
      className={`sm:px-4 shrink-0 max-w-[650px] min-w-0 ${hasDetail
        ? `hidden xl:block w-[650px] ${listDimmed ? 'opacity-50 pointer-events-none' : 'opacity-50 hover:opacity-100'}`
        : 'flex-1 w-full'}`}
    >
      <div className="flex flex-wrap gap-2 items-center sticky top-0 bg-[#11101b] px-3 sm:px-0 py-3 md:py-4 z-10">
        <SearchInput ref={searchInputRef} searchTerm={searchTerm} onSearchChange={setSearchTerm} />
        <div className="flex gap-0">
          <button
            onClick={() => setSortOption('alphabetical')}
            className={`text-[13px] px-2 py-2 md:py-1 whitespace-nowrap outline-none border-none ${sortOption === 'alphabetical' ? 'underline text-white' : 'text-gray-400 hover:underline'}`}
          >A-Z</button>
          <button
            onClick={() => setSortOption('recently-updated')}
            className={`text-[13px] px-2 py-2 md:py-1 whitespace-nowrap border-l border-gray-500 ${sortOption === 'recently-updated' ? 'underline text-white' : 'text-gray-400 hover:underline'}`}
          >Recent</button>
        </div>
        <CreateSongButton onSongCreated={refetch} onError={setLocalError} defaultTags={['song']} />
        <CreateSongButton onSongCreated={refetch} onError={setLocalError} defaultTags={['speech']} buttonText="+ Speech" />
      </div>
      {filteredSongs.map((song) => (
        <SongItem
          key={song.id}
          song={song}
          selectedSongId={selectedSongId}
          selectedVersionId={selectedVersionId}
          searchTerm={searchTerm}
        />
      ))}
      {loadingMore && <span className="text-xs text-gray-500 block px-3 py-2">loading...</span>}
    </div>
  );
};

export default SongsListPanel;
