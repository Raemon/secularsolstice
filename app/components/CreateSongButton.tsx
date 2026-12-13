'use client';

import { useEffect } from 'react';
import { useUser } from '../contexts/UserContext';
import useCreateSong, { buildReadmeContent } from '../hooks/useCreateSong';
import type { SongRecord, SongVersionRecord } from '@/lib/songsRepository';
import Tooltip from './Tooltip';

export type CreateSongButtonProps = {
  onSongCreated?: (data?: { song?: SongRecord; version?: SongVersionRecord }) => Promise<void> | void;
  onError?: (error: string) => void;
  defaultTags?: string[];
  buttonText?: string;
  versionLabel?: string;
};

const CreateSongButton = ({ onSongCreated, onError, defaultTags, buttonText = '+ Song', versionLabel }: CreateSongButtonProps) => {
  const { canEdit, userName, loading } = useUser();
  const {
    isCreatingSong,
    setIsCreatingSong,
    newSongTitle,
    setNewSongTitle,
    versionFields,
    setVersionFields,
    labelPlaceholder,
    resetForm,
    isSubmittingSong,
    error: createSongError,
    handleCreateSong,
    resetError,
  } = useCreateSong({createdBy: userName, onSongCreated, onError, defaultTags, versionLabel});

  const closeModal = () => {
    setIsCreatingSong(false);
    resetForm();
    resetError();
  };

  const hasTypedContent = Boolean(newSongTitle.trim() || versionFields.content.trim() || versionFields.slideCredits.trim() || versionFields.programCredits.trim() || buildReadmeContent(versionFields));
  const dismissIfEmpty = () => {
    if (!hasTypedContent) closeModal();
  };

  const openModal = () => {
    resetForm();
    resetError();
    setIsCreatingSong(true);
  };

  const itemName = buttonText.replace('+ ', '');
  const fieldClass = 'text-xs px-2 py-1.5 w-full rounded bg-black/40 border border-white/10 focus:border-white/30 text-gray-200 outline-none placeholder:text-gray-600';

  useEffect(() => {
    if (!isCreatingSong) return;
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        dismissIfEmpty();
      }
    };
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [isCreatingSong, hasTypedContent]);

  if (!canEdit) {
    const disabledButton = <button className="text-[13px] leading-tight px-3 py-2 md:px-2.5 md:py-1 border border-gray-500 rounded-md text-white whitespace-nowrap opacity-50" disabled={true}>{buttonText}</button>;
    if (loading) return disabledButton;
    return <Tooltip content="Sign in to create a song">{disabledButton}</Tooltip>;
  }

  return (
    <>
      <button
        onClick={() => (isCreatingSong ? closeModal() : openModal())}
        className="text-[13px] leading-tight px-3 py-2 md:px-2.5 md:py-1 border border-gray-500 rounded-md text-white whitespace-nowrap"
      >
        {buttonText}
      </button>
      {isCreatingSong && (
        <div className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-50 p-4" onClick={dismissIfEmpty}>
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-md bg-neutral-900 border border-white/10 rounded-lg shadow-2xl p-5"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-xs uppercase tracking-wider text-gray-400 mb-3">New {itemName}</h2>
            <input
              type="text"
              value={newSongTitle}
              onChange={(e) => { setNewSongTitle(e.target.value); resetError(); }}
              placeholder="Title"
              className="w-full bg-transparent text-xl font-georgia text-white border-0 border-b border-white/15 focus:border-white/50 outline-none pb-1 mb-5 placeholder:text-gray-600"
              onKeyDown={(e) => e.key === 'Enter' && handleCreateSong()}
              autoFocus
            />
            <div className="text-[11px] uppercase tracking-wider text-gray-500 mb-1.5">First version</div>
            <div className="flex flex-col gap-1.5 mb-4">
              <input
                type="text"
                value={versionFields.label}
                onChange={(e) => setVersionFields({ label: e.target.value })}
                placeholder={labelPlaceholder}
                className={`${fieldClass} font-mono`}
              />
              <textarea
                value={versionFields.content}
                onChange={(e) => setVersionFields({ content: e.target.value })}
                placeholder="Content"
                rows={5}
                className={`${fieldClass} font-mono resize-y`}
              />
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={versionFields.slideCredits}
                  onChange={(e) => setVersionFields({ slideCredits: e.target.value })}
                  placeholder="Slide credits"
                  className={fieldClass}
                />
                <input
                  type="text"
                  value={versionFields.programCredits}
                  onChange={(e) => setVersionFields({ programCredits: e.target.value })}
                  placeholder="Program credits"
                  className={fieldClass}
                />
              </div>
              <div className="text-[11px] uppercase tracking-wider text-gray-500 mt-2.5">Readme</div>
              <input
                type="text"
                value={versionFields.readmeAuthor}
                onChange={(e) => setVersionFields({ readmeAuthor: e.target.value })}
                placeholder="Originally written by..."
                className={fieldClass}
              />
              <input
                type="text"
                value={versionFields.readmeTagline}
                onChange={(e) => setVersionFields({ readmeTagline: e.target.value })}
                placeholder="One-line description"
                className={fieldClass}
              />
              <textarea
                value={versionFields.readmeNotes}
                onChange={(e) => setVersionFields({ readmeNotes: e.target.value })}
                placeholder="Notes, links to recordings..."
                rows={2}
                className={`${fieldClass} resize-y`}
              />
            </div>
            {createSongError && (
              <div className="text-red-400 text-xs mb-3">{createSongError}</div>
            )}
            <div className="flex gap-2 justify-end">
              <button onClick={closeModal} className="text-sm px-3 py-1 rounded text-gray-400 hover:text-white">
                Cancel
              </button>
              <button
                onClick={handleCreateSong}
                disabled={isSubmittingSong}
                className="text-sm px-4 py-1 rounded bg-white text-black font-medium hover:bg-gray-200 disabled:opacity-50"
              >
                {isSubmittingSong ? 'Creating…' : 'Create'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};

export default CreateSongButton;
