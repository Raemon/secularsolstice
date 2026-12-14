'use client';

import { useState, useEffect, useRef, useMemo, type KeyboardEvent } from 'react';
import camelCase from 'lodash/camelCase';
import type { VersionOption } from '../../types';
import { formatRelativeTimestamp } from '@/lib/dateUtils';
import CreateSongModal from '../../../components/CreateSongModal';
import useSignInPrompt from '../../../components/useSignInPrompt';
import type { SongRecord, SongVersionRecord } from '@/lib/songsRepository';

type CreateKind = 'song' | 'speech';

const createOptions: { kind: CreateKind; label: string }[] = [
  { kind: 'song', label: 'New Song' },
  { kind: 'speech', label: 'New Speech' },
];

export type AddElementControlsProps = {
  programId: string;
  versions: VersionOption[];
  onAddElement: (programId: string, versionId: string) => void | Promise<void>;
  onSongCreated?: (data?: { song?: SongRecord; version?: SongVersionRecord }) => Promise<void> | void;
  topLevelProgramTitle?: string;
  disabled?: boolean;
};

const AddElementControls = ({ programId, versions, onAddElement, onSongCreated, topLevelProgramTitle, disabled }: AddElementControlsProps) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedIndex, setSelectedIndex] = useState<number>(-1);
  const [creatingKind, setCreatingKind] = useState<CreateKind | null>(null);
  const [newItemTitle, setNewItemTitle] = useState('');
  const containerRef = useRef<HTMLDivElement>(null);
  const { requireSignIn, signInModal } = useSignInPrompt();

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

  const startCreating = (kind: CreateKind) => {
    const title = searchTerm.trim();
    setSearchTerm('');
    requireSignIn(() => {
      setNewItemTitle(title);
      setCreatingKind(kind);
    });
  };

  const optionCount = searchTerm.trim() ? filteredVersions.length + createOptions.length : 0;

  const chooseOption = (index: number) => {
    if (index < filteredVersions.length) {
      void onAddElement(programId, filteredVersions[index].id);
      setSearchTerm('');
    } else {
      startCreating(createOptions[index - filteredVersions.length].kind);
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      setSearchTerm('');
      return;
    }
    if (!optionCount) {
      return;
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setSelectedIndex(prev => prev < optionCount - 1 ? prev + 1 : prev);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setSelectedIndex(prev => prev > 0 ? prev - 1 : -1);
    } else if (event.key === 'Enter' && selectedIndex >= 0) {
      event.preventDefault();
      chooseOption(selectedIndex);
    }
  };

  const optionClass = (index: number) => `flex justify-between items-center gap-3 text-left text-sm px-3 py-1.5 hover:bg-white/10 ${index === selectedIndex ? 'bg-white/10' : ''}`;

  return (
    <div ref={containerRef} className="relative shrink-0">
      <div className="relative flex items-center">
        <svg aria-hidden className="absolute left-0 w-3.5 h-3.5 text-gray-400 pointer-events-none" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
        </svg>
        <input
          value={searchTerm}
          onChange={(event) => setSearchTerm(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Add songs/speeches..."
          aria-label="Add songs or speeches"
          className="w-48 sm:w-60 text-sm pl-5 pr-1 py-1.5 bg-transparent border-0 border-b border-white/25 hover:border-white/40 focus:border-white/60 transition-colors outline-none placeholder:text-gray-400"
        />
      </div>
      {optionCount > 0 && (
        <div className="absolute top-full right-0 mt-1 z-20 flex flex-col w-[min(400px,calc(100vw-2rem))] max-h-80 overflow-y-auto py-1 rounded-md border border-white/20 bg-[#11101b] shadow-lg shadow-black/60">
          {filteredVersions.map((version, index) => (
            <button
              type="button"
              key={version.id}
              onClick={() => chooseOption(index)}
              className={optionClass(index)}
            >
              <span className="min-w-0 truncate"><span className="font-semibold">{version.songTitle}</span> <span className="text-gray-400">{version.label}</span></span>
              <span className="text-2xs text-gray-400 shrink-0">{formatRelativeTimestamp(version.createdAt)}</span>
            </button>
          ))}
          {createOptions.map((option, offset) => {
            const index = filteredVersions.length + offset;
            return (
              <button
                type="button"
                key={option.kind}
                onClick={() => chooseOption(index)}
                className={`${optionClass(index)} ${offset === 0 && filteredVersions.length > 0 ? 'border-t border-white/10 mt-1 pt-2' : ''}`}
              >
                <span className="min-w-0 truncate text-gray-300">+ {option.label} <span className="text-gray-400">&ldquo;{searchTerm.trim()}&rdquo;</span></span>
              </button>
            );
          })}
        </div>
      )}
      {signInModal}
      {creatingKind && (
        <CreateSongModal
          onClose={() => setCreatingKind(null)}
          onSongCreated={handleNewVersionCreated}
          defaultTags={creatingKind === 'speech' ? ['speech'] : undefined}
          versionLabel={topLevelProgramTitle ? `${camelCase(topLevelProgramTitle)}.${creatingKind === 'speech' ? 'md' : 'cho'}` : undefined}
          initialTitle={newItemTitle}
        />
      )}
    </div>
  );
};

export default AddElementControls;
