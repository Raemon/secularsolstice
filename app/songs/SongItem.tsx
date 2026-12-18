'use client';

import { memo } from 'react';
import Link from 'next/link';
import type { Song, SongVersion } from './types';
import MyTooltip from '@/app/components/Tooltip';
import HighlightMatch from '@/app/components/HighlightMatch';
import DraftBadge from '@/app/components/DraftBadge';
import { formatRelativeTimestamp } from '@/lib/dateUtils';
import { groupBy, map } from 'lodash';
import useIsMobile from '@/app/hooks/useIsMobile';
import useIsClient from '@/app/hooks/useIsClient';

const MOBILE_MAX_LABEL_CHARS = 12;

const formatDate = (dateStr: string) => {
  const date = new Date(dateStr);
  return date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }) +
    ' ' + date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' });
};

const TruncatedFilename = ({label: fullLabel, className, searchTerm}: {label: string; className?: string; searchTerm?: string}) => {
  const isMobile = useIsMobile();
  const label = isMobile && fullLabel.length > MOBILE_MAX_LABEL_CHARS
    ? fullLabel.slice(0, MOBILE_MAX_LABEL_CHARS - 1) + '…'
    : fullLabel;
  const lastDot = label.lastIndexOf('.');
  if (lastDot === -1) return <span className={`block truncate ${className}`}><HighlightMatch text={label} searchTerm={searchTerm} /></span>;
  const name = label.slice(0, lastDot);
  const ext = label.slice(lastDot);
  const tailChars = 5;
  if (name.length <= tailChars) return <span className={`block truncate ${className}`}><HighlightMatch text={label} searchTerm={searchTerm} /></span>;
  const splitIndex = name.length - tailChars;
  // If search term spans the split boundary, show full label without truncation
  if (searchTerm && searchTerm.trim()) {
    const matchIndex = label.toLowerCase().indexOf(searchTerm.toLowerCase());
    if (matchIndex !== -1 && matchIndex < splitIndex && matchIndex + searchTerm.length > splitIndex) {
      return <span className={`block truncate ${className}`}><HighlightMatch text={label} searchTerm={searchTerm} /></span>;
    }
  }
  const nameHead = name.slice(0, splitIndex);
  const nameTail = name.slice(splitIndex);
  return (
    <span className={`flex min-w-0 ${className}`}>
      <span className="truncate"><HighlightMatch text={nameHead} searchTerm={searchTerm} /></span>
      <span className="flex-shrink-0"><HighlightMatch text={nameTail + ext} searchTerm={searchTerm} /></span>
    </span>
  );
};

const VersionRow = ({version, songId, isSelected, searchTerm}: {version: SongVersion; songId: string; isSelected: boolean; searchTerm?: string}) => {
  const isClient = useIsClient();
  return (
    <Link 
      href={`/songs/${songId}/${version.id}`}
      data-version-id={version.id}
      className={`flex items-center gap-2 sm:gap-3 px-2 rounded-sm py-1 md:py-[3px] leading-5 ${isSelected ? 'text-primary' : 'hover:bg-white/10'}`}
    >
      <span className={`w-[12ch] shrink-0 lg:shrink lg:flex-1 lg:w-[100px] font-mono text-xs min-w-0 ${isSelected ? 'font-medium' : ''}`}>
        <TruncatedFilename label={version.label} className={isSelected ? 'text-primary' : 'text-gray-400'} searchTerm={searchTerm} />
      </span>
      {/* Fixed width (fits "2023"/"11mo") so every row's column lines up regardless of timestamp length */}
      <MyTooltip wrapperClassName="shrink-0 w-[5ch] text-right" content={<div>{isClient && formatDate(version.createdAt)}{version.createdBy && ` - ${version.createdBy}`}</div>} placement="left">
        <span className="text-gray-400 text-2xs tabular-nums whitespace-nowrap">{formatRelativeTimestamp(version.createdAt)}</span>
      </MyTooltip>
    </Link>
  );
};

const CompactSongItem = ({song, isSelected, searchTerm}: {song: Song; isSelected: boolean; searchTerm?: string}) => {
  const tagsMinusSong = song.tags.filter(tag => tag !== 'song');
  return (
    <Link
      href={`/songs/${song.id}`}
      data-song-id={song.id}
      className="group flex items-baseline gap-3 bg-black/30 border-b border-white/10 pl-3 sm:pl-4 pr-3 sm:pr-4 py-1.5 hover:bg-white/5 transition-colors"
    >
      <span className={`flex-1 min-w-0 truncate font-georgia text-lg leading-[1.3] ${isSelected ? 'text-primary' : 'group-hover:text-gray-300'}`}>
        <HighlightMatch text={song.title} searchTerm={searchTerm} />
      </span>
      {song.draft && <DraftBadge className="self-center" />}
      <span className="shrink min-w-0 max-w-[50%] truncate text-right text-xs text-gray-400">
        {tagsMinusSong.map((tag, i) => (
          <span key={tag}>{i > 0 && ', '}<HighlightMatch text={tag} searchTerm={searchTerm} /></span>
        ))}
      </span>
    </Link>
  );
};

const SongItem = ({song, selectedSongId, selectedVersionId, showTags = true, maxVersions, sortReadmeFirst = true, searchTerm, compact = false}: {
  song: Song;
  selectedSongId?: string;
  selectedVersionId?: string;
  showTags?: boolean;
  maxVersions?: number;
  sortReadmeFirst?: boolean;
  searchTerm?: string;
  compact?: boolean;
}) => {
  if (compact) return <CompactSongItem song={song} isSelected={selectedSongId === song.id} searchTerm={searchTerm} />;
  const tagsMinusSong = song.tags.filter(tag => tag !== 'song');
  const isSongSelected = selectedSongId === song.id && !selectedVersionId;

  // Group versions by label and get the most recent version for each label
  const versionsByLabel = groupBy(song.versions, 'label');
  const mostRecentVersions = map(versionsByLabel, versions => 
    versions.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0]
  ).sort((a, b) => {
    if (sortReadmeFirst) {
      if (a.label === 'README.md' && b.label !== 'README.md') return -1;
      if (a.label !== 'README.md' && b.label === 'README.md') return 1;
      return 0;
    }
    return 0;
  });

  return (
    <div className="flex bg-black/30 border-b border-white/10" data-song-id={song.id}>
      <Link
        href={`/songs/${song.id}`}
        className="group flex-1 lg:flex-none lg:w-[42%] lg:shrink-0 min-w-0 pl-3 sm:pl-4 pr-2 py-2.5 text-lg leading-[1.3] font-georgia hover:bg-white/5 transition-colors"
      >
        <div className="flex flex-col min-w-0 break-words">
          <span className={isSongSelected ? 'text-primary' : 'group-hover:text-gray-300'}>
            <HighlightMatch text={song.title} searchTerm={searchTerm} />
            {song.draft && <DraftBadge className="ml-2 align-middle" />}
          </span>
          {showTags && <span className="font-sans text-xs mt-1 text-gray-400">
            {tagsMinusSong.map((tag, i) => (
              <span key={tag}>{i > 0 && ', '}<span className="whitespace-nowrap"><HighlightMatch text={tag} searchTerm={searchTerm} /></span></span>
            ))}
          </span>}
        </div>
      </Link>
      <div className="shrink-0 lg:shrink lg:flex-1 py-2.5 min-w-0 flex flex-col pr-1 sm:pr-2">
        {mostRecentVersions.length === 0 ? (
          <p className="px-2 py-1 text-xs text-gray-400">No versions stored yet.</p>
        ) : (
          (maxVersions ? mostRecentVersions.slice(0, maxVersions) : mostRecentVersions).map((version) => (
            <VersionRow
              key={version.id}
              version={version}
              songId={song.id}
              isSelected={selectedVersionId === version.id}
              searchTerm={searchTerm}
            />
          ))
        )}
      </div>
    </div>
  );
};

// Memoized: the songs list re-renders every row on each search/sort change otherwise.
export default memo(SongItem);