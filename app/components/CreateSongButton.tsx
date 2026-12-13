'use client';

import { useUser } from '../contexts/UserContext';
import useCreateSong, { buildReadmeContent } from '../hooks/useCreateSong';
import type { SongRecord, SongVersionRecord } from '@/lib/songsRepository';
import Tooltip from './Tooltip';
import CreateModal, { modalFieldClass, modalTitleInputClass } from './CreateModal';

export type CreateSongButtonProps = {
  onSongCreated?: (data?: { song?: SongRecord; version?: SongVersionRecord }) => Promise<void> | void;
  onError?: (error: string) => void;
  defaultTags?: string[];
  buttonText?: string;
  versionLabel?: string;
  buttonClassName?: string;
};

const CreateSongButton = ({ onSongCreated, onError, defaultTags, buttonText = '+ Song', versionLabel, buttonClassName }: CreateSongButtonProps) => {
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

  const itemName = defaultTags?.includes('speech') ? 'Speech' : 'Song';
  const triggerClass = buttonClassName ?? 'text-[13px] leading-tight px-3 py-2 md:px-2.5 md:py-1 border border-gray-500 rounded-md text-white whitespace-nowrap';

  if (!canEdit) {
    const disabledButton = <button className={`${triggerClass} opacity-50`} disabled={true}>{buttonText}</button>;
    if (loading) return disabledButton;
    return <Tooltip content="Sign in to create a song">{disabledButton}</Tooltip>;
  }

  return (
    <>
      <button onClick={() => (isCreatingSong ? closeModal() : openModal())} className={triggerClass}>
        {buttonText}
      </button>
      {isCreatingSong && (
        <CreateModal
          heading={`New ${itemName}`}
          onDismiss={dismissIfEmpty}
          onCancel={closeModal}
          onSubmit={handleCreateSong}
          isSubmitting={isSubmittingSong}
          error={createSongError}
        >
          <input
            type="text"
            value={newSongTitle}
            onChange={(e) => { setNewSongTitle(e.target.value); resetError(); }}
            placeholder="Title"
            className={`${modalTitleInputClass} mb-5`}
            onKeyDown={(e) => e.key === 'Enter' && handleCreateSong()}
            enterKeyHint="go"
            autoFocus
          />
          <div className="text-[11px] uppercase tracking-wider text-gray-500 mb-1.5">First version</div>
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
            <div className="text-[11px] uppercase tracking-wider text-gray-500 mt-2.5">Readme</div>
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
      )}
    </>
  );
};

export default CreateSongButton;
