'use client';

import { useState, useEffect, useRef, useMemo, type KeyboardEvent } from 'react';
import camelCase from 'lodash/camelCase';
import type { VersionOption } from '../../types';
import { formatRelativeTimestamp } from '@/lib/dateUtils';
import CreateSongButton from '../../../components/CreateSongButton';
import type { SongRecord, SongVersionRecord } from '@/lib/songsRepository';

export type AddElementControlsProps = {
  programId: string;
  versions: VersionOption[];
  onAddElement: (programId: string, versionId: string) => void | Promise<void>;
  onSongCreated?: (data?: { song?: SongRecord; version?: SongVersionRecord }) => Promise<void> | void;
  onCreateSubprogram?: (programId: string) => void | Promise<void>;
  topLevelProgramTitle?: string;
  disabled?: boolean;
};

const quietButtonClass = 'text-xs text-gray-400 hover:text-white whitespace-nowrap';

const AddElementControls = ({ programId, versions, onAddElement, onSongCreated, onCreateSubprogram, topLevelProgramTitle, disabled }: AddElementControlsProps) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedIndex, setSelectedIndex] = useState<number>(-1);
  const containerRef = useRef<HTMLDivElement>(null);

  const filteredVersions = useMemo(() => {
    const normalizedSearch = searchTerm.trim().toLowerCase();
    if (!normalizedSearch) {
      return [];
    }
    return versions
      .filter((version) =>
        version.nextVersionId === null && (
          version.songTitle.trim().toLowerCase().includes(normalizedSearch) ||
          version.label.trim().toLowerCase().includes(normalizedSearch)
        )
      )
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 8);
  }, [searchTerm, versions]);

  useEffect(() => {
    setSelectedIndex(-1);
  }, [searchTerm, filteredVersions]);

  useEffect(() => {
    if (!searchTerm) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setSearchTerm('');
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [searchTerm]);

  if (disabled) {
    return null;
  }

  const handleNewVersionCreated = async (data?: { song?: SongRecord; version?: SongVersionRecord }) => {
    if (data?.version?.id) {
      await onAddElement(programId, data.version.id);
    }
    await onSongCreated?.(data);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (!filteredVersions.length) {
      return;
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setSelectedIndex(prev => prev < filteredVersions.length - 1 ? prev + 1 : prev);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setSelectedIndex(prev => prev > 0 ? prev - 1 : -1);
    } else if (event.key === 'Enter' && selectedIndex >= 0) {
      event.preventDefault();
      void onAddElement(programId, filteredVersions[selectedIndex].id);
      setSearchTerm('');
    }
  };

  return (
    <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
      <CreateSongButton
        buttonClassName={quietButtonClass}
        versionLabel={topLevelProgramTitle ? `${camelCase(topLevelProgramTitle)}.cho` : undefined}
        onSongCreated={handleNewVersionCreated}
      />
      <CreateSongButton
        defaultTags={['speech']}
        buttonText="+ Speech"
        buttonClassName={quietButtonClass}
        versionLabel={topLevelProgramTitle ? `${camelCase(topLevelProgramTitle)}.md` : undefined}
        onSongCreated={handleNewVersionCreated}
      />
      {onCreateSubprogram && (
        <button
          type="button"
          onClick={() => { void onCreateSubprogram(programId); }}
          className={quietButtonClass}
        >
          + Subprogram
        </button>
      )}
      <div ref={containerRef} className="flex flex-col gap-1 relative">
        <div className="relative flex items-center">
          <svg className="absolute left-0 w-3 h-3 text-gray-400 pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            value={searchTerm}
            onChange={(event) => setSearchTerm(event.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Add existing…"
            className="text-xs pl-4 pr-2 py-1 w-32 outline-none border-none bg-transparent placeholder:text-gray-400 focus:placeholder:text-gray-600"
          />
        </div>
        {searchTerm && filteredVersions.length > 0 && (
          <div className="flex flex-col border border-gray-300 absolute top-full left-0 w-[calc(100vw-2rem)] sm:w-[400px] max-w-[400px] bg-black z-10">
            {filteredVersions.map((version, index) => (
              <button
                type="button"
                key={version.id}
                onClick={() => {
                  void onAddElement(programId, version.id);
                  setSearchTerm('');
                }}
                className={`flex justify-between items-center text-left text-sm px-2 py-1 hover:bg-white/20 ${index === selectedIndex ? 'bg-white/20' : ''}`}
              >
                <span><span className="font-semibold">{version.songTitle}</span> <span className="text-gray-400">{version.label}</span></span>
                <span className="text-2xs text-gray-400 ml-2">{formatRelativeTimestamp(version.createdAt)}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default AddElementControls;
