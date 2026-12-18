'use client';

import { useState, useEffect, useRef, useMemo, type FocusEvent, type KeyboardEvent } from 'react';
import camelCase from 'lodash/camelCase';
import type { VersionOption } from '../../types';
import { formatRelativeTimestamp } from '@/lib/dateUtils';
import CreateSongModal from '../../../components/CreateSongModal';
import useSignInPrompt from '../../../components/useSignInPrompt';
import type { SongRecord, SongVersionRecord } from '@/lib/songsRepository';
import { defaultExtension } from '@/lib/fileExtensions';
import ProgramActionButton from './ProgramActionButton';
import ShowArchivedButton from '../../../components/ShowArchivedButton';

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
  const [isOpen, setIsOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedIndex, setSelectedIndex] = useState<number>(-1);
  const [creatingKind, setCreatingKind] = useState<CreateKind | null>(null);
  const [newItemTitle, setNewItemTitle] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const { requireSignIn, signInModal } = useSignInPrompt();

  const matchingVersions = useMemo(() => {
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
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  }, [searchTerm, versions]);
  const archivedMatchCount = useMemo(() => matchingVersions.filter((version) => version.archived).length, [matchingVersions]);
  const filteredVersions = useMemo(
    () => matchingVersions.filter((version) => showArchived || !version.archived).slice(0, 8),
    [matchingVersions, showArchived],
  );

  useEffect(() => {
    setSelectedIndex(-1);
  }, [searchTerm, filteredVersions]);

  if (disabled) {
    return null;
  }

  const handleNewVersionCreated = async (data?: { song?: SongRecord; version?: SongVersionRecord }) => {
    if (data?.version?.id) {
      await onAddElement(programId, data.version.id);
    }
    await onSongCreated?.(data);
  };

  const close = () => {
    setIsOpen(false);
    setSearchTerm('');
    setShowArchived(false);
  };

  const handleBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (!containerRef.current?.contains(event.relatedTarget as Node | null)) {
      close();
    }
  };

  const startCreating = (kind: CreateKind) => {
    const title = searchTerm.trim();
    close();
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
      inputRef.current?.focus();
    } else {
      startCreating(createOptions[index - filteredVersions.length].kind);
    }
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      close();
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
    <div ref={containerRef} onBlur={handleBlur} className="relative mt-1">
      {isOpen ? (
        <input
          ref={inputRef}
          autoFocus
          value={searchTerm}
          onChange={(event) => setSearchTerm(event.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Search songs/speeches..."
          aria-label="Add songs or speeches"
          className="w-full max-w-xs text-sm italic py-1 bg-transparent border-0 border-b border-white/25 focus:border-white/60 transition-colors outline-none placeholder:text-gray-500"
        />
      ) : (
        <ProgramActionButton onClick={() => setIsOpen(true)}>
          Add song/speech
        </ProgramActionButton>
      )}
      {optionCount > 0 && (
        <div className="absolute top-full left-0 mt-1 z-20 flex flex-col w-[min(400px,calc(100vw-2rem))] rounded-md border border-white/20 bg-[#11101b] shadow-lg shadow-black/60 overflow-hidden">
          {filteredVersions.length > 0 && (
            <div className="flex flex-col max-h-72 overflow-y-auto py-1">
              {filteredVersions.map((version, index) => (
                <button
                  type="button"
                  key={version.id}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => chooseOption(index)}
                  className={optionClass(index)}
                >
                  <span className={`min-w-0 truncate ${version.archived ? 'opacity-60' : ''}`}><span className="font-semibold">{version.songTitle}</span> <span className="text-gray-400">{version.label}</span>{version.archived && <span className="ml-2 italic text-gray-500">archived</span>}</span>
                  <span className="text-2xs text-gray-400 shrink-0">{formatRelativeTimestamp(version.createdAt)}</span>
                </button>
              ))}
            </div>
          )}
          {archivedMatchCount > 0 && (
            // preventDefault keeps focus in the search box, so toggling doesn't close the list
            <div className="px-3 py-1.5 border-t border-white/10" onMouseDown={(event) => event.preventDefault()}>
              <ShowArchivedButton count={archivedMatchCount} shown={showArchived} onToggle={() => setShowArchived(!showArchived)} />
            </div>
          )}
          <div className={`flex flex-col py-1 ${filteredVersions.length > 0 ? 'border-t border-white/10' : ''}`}>
            {createOptions.map((option, offset) => {
              const index = filteredVersions.length + offset;
              return (
                <button
                  type="button"
                  key={option.kind}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => chooseOption(index)}
                  className={optionClass(index)}
                >
                  <span className="min-w-0 truncate text-gray-300">+ {option.label} <span className="text-gray-400">&ldquo;{searchTerm.trim()}&rdquo;</span></span>
                </button>
              );
            })}
          </div>
        </div>
      )}
      {signInModal}
      {creatingKind && (
        <CreateSongModal
          onClose={() => setCreatingKind(null)}
          onSongCreated={handleNewVersionCreated}
          defaultTags={creatingKind === 'speech' ? ['speech'] : undefined}
          versionLabel={topLevelProgramTitle ? `${camelCase(topLevelProgramTitle)}.${defaultExtension(creatingKind)}` : undefined}
          initialTitle={newItemTitle}
        />
      )}
    </div>
  );
};

export default AddElementControls;
