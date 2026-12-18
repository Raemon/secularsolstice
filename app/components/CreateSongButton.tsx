'use client';

import { useState } from 'react';
import { useUser } from '../contexts/UserContext';
import type { SongRecord, SongVersionRecord } from '@/lib/songsRepository';
import useSignInPrompt from './useSignInPrompt';
import { toolbarButtonClass } from './toolbarButtonClass';
import CreateSongModal from './CreateSongModal';

export type CreateSongButtonProps = {
  onSongCreated?: (data?: { song?: SongRecord; version?: SongVersionRecord }) => Promise<void> | void;
  onError?: (error: string) => void;
  defaultTags?: string[];
  buttonText?: string;
  versionLabel?: string;
  buttonClassName?: string;
};

const CreateSongButton = ({ onSongCreated, onError, defaultTags, buttonText = '+ Song', versionLabel, buttonClassName }: CreateSongButtonProps) => {
  const { loading } = useUser();
  const { requireSignIn, signInModal } = useSignInPrompt();
  const [isOpen, setIsOpen] = useState(false);
  const triggerClass = buttonClassName ?? toolbarButtonClass;

  return (
    <>
      <button
        onClick={() => (isOpen ? setIsOpen(false) : requireSignIn(() => setIsOpen(true)))}
        disabled={loading}
        className={`${triggerClass} disabled:opacity-50`}
      >
        {buttonText}
      </button>
      {signInModal}
      {isOpen && (
        <CreateSongModal
          onClose={() => setIsOpen(false)}
          onSongCreated={onSongCreated}
          onError={onError}
          defaultTags={defaultTags}
          versionLabel={versionLabel}
        />
      )}
    </>
  );
};

export default CreateSongButton;
