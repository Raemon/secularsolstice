'use client';

import { useRef } from 'react';
import { useUser } from '../contexts/UserContext';
import useCreateSong, { buildReadmeContent } from '../hooks/useCreateSong';
import type { SongRecord, SongVersionRecord } from '@/lib/songsRepository';
import CreateModal, { modalFieldClass, modalTitleInputClass } from './CreateModal';

export type CreateSongModalProps = {
  onClose: () => void;
  onSongCreated?: (data?: { song?: SongRecord; version?: SongVersionRecord }) => Promise<void> | void;
  onError?: (error: string) => void;
  defaultTags?: string[];
  versionLabel?: string;
  initialTitle?: string;
};

const CreateSongModal = ({ onClose, onSongCreated, onError, defaultTags, versionLabel, initialTitle }: CreateSongModalProps) => {
  const { userName } = useUser();
  const handleCreated = async (data?: { song?: SongRecord; version?: SongVersionRecord }) => {
    onClose();
    await onSongCreated?.(data);
  };
  const {
    newSongTitle,
    setNewSongTitle,
    versionFields,
    setVersionFields,
    labelPlaceholder,
    isSubmittingSong,
    error: createSongError,
    handleCreateSong,
    resetError,
  } = useCreateSong({createdBy: userName, onSongCreated: handleCreated, onError, defaultTags, versionLabel, initialTitle});

  // A ref, since a second Enter can arrive before isSubmittingSong re-renders.
  const submittingRef = useRef(false);
  const submitOnce = async () => {
    if (submittingRef.current) return;
    submittingRef.current = true;
    try {
      await handleCreateSong();
    } finally {
      submittingRef.current = false;
    }
  };

  const hasTypedContent =Boolean(newSongTitle.trim() || versionFields.content.trim() || versionFields.slideCredits.trim() || versionFields.programCredits.trim() || buildReadmeContent(versionFields));
  const dismissIfEmpty = () => {
    if (!hasTypedContent) onClose();
  };

  const itemName = defaultTags?.includes('speech') ? 'Speech' : 'Song';

  return (
    <CreateModal
      heading={`New ${itemName}`}
      onDismiss={dismissIfEmpty}
      onCancel={onClose}
      onSubmit={submitOnce}
      isSubmitting={isSubmittingSong}
      error={createSongError}
    >
      <input
        type="text"
        value={newSongTitle}
        onChange={(e) => { setNewSongTitle(e.target.value); resetError(); }}
        placeholder="Title"
        className={`${modalTitleInputClass} mb-5`}
        onKeyDown={(e) => e.key === 'Enter' && submitOnce()}
        enterKeyHint="go"
        autoFocus
      />
      <div className="text-xs uppercase tracking-wider text-gray-400 mb-1.5">First version</div>
      <div className="flex flex-col gap-2 sm:gap-1.5">
        <input
          type="text"
          value={versionFields.label}
          onChange={(e) => setVersionFields({ label: e.target.value })}
          placeholder={labelPlaceholder}
          autoCapitalize="none"
          autoCorrect="off"
          className={`${modalFieldClass} font-mono`}
        />
        <textarea
          value={versionFields.content}
          onChange={(e) => setVersionFields({ content: e.target.value })}
          placeholder="Content"
          rows={5}
          className={`${modalFieldClass} font-mono resize-y`}
        />
        <div className="flex flex-col sm:flex-row gap-2 sm:gap-1.5">
          <input
            type="text"
            value={versionFields.slideCredits}
            onChange={(e) => setVersionFields({ slideCredits: e.target.value })}
            placeholder="Slide credits"
            className={modalFieldClass}
          />
          <input
            type="text"
            value={versionFields.programCredits}
            onChange={(e) => setVersionFields({ programCredits: e.target.value })}
            placeholder="Program credits"
            className={modalFieldClass}
          />
        </div>
        <div className="text-xs uppercase tracking-wider text-gray-400 mt-2.5">Readme</div>
        <input
          type="text"
          value={versionFields.readmeAuthor}
          onChange={(e) => setVersionFields({ readmeAuthor: e.target.value })}
          placeholder="Originally written by..."
          className={modalFieldClass}
        />
        <input
          type="text"
          value={versionFields.readmeTagline}
          onChange={(e) => setVersionFields({ readmeTagline: e.target.value })}
          placeholder="One-line description"
          className={modalFieldClass}
        />
        <textarea
          value={versionFields.readmeNotes}
          onChange={(e) => setVersionFields({ readmeNotes: e.target.value })}
          placeholder="Notes, links to recordings..."
          rows={2}
          className={`${modalFieldClass} resize-y`}
        />
      </div>
    </CreateModal>
  );
};

export default CreateSongModal;
