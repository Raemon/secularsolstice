'use client';

import { useState } from 'react';
import SongTags from './SongTags';
import SongTitle from './SongTitle';
import { useUser } from '../contexts/UserContext';
import BackToSongsButton from './BackToSongsButton';

const SongInfoHeader = ({songId, title, tags = [], onClose, disableClose = false, hideCloseOnMobile = false, onArchive}: {
  songId?: string;
  title: string;
  tags?: string[];
  onClose: () => void;
  disableClose?: boolean;
  hideCloseOnMobile?: boolean;
  onArchive?: () => void;
}) => {
  const { canEdit } = useUser();
  const [isArchiving, setIsArchiving] = useState(false);
  const handleArchive = async () => {
    if (!songId || !canEdit) return;
    setIsArchiving(true);
    try {
      const response = await fetch(`/api/songs/${songId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ archived: true }),
      });
      if (!response.ok) throw new Error('Failed to archive song');
      onArchive?.();
      onClose();
    } catch (err) {
      console.error('Error archiving song:', err);
    } finally {
      setIsArchiving(false);
    }
  };
  return (
    <>
      <h2 className="font-georgia sm:-ml-8 text-[2.8125rem] sm:text-[3.375rem] leading-tight mt-2 mb-6 sm:my-8 sm:mt-0 flex items-center gap-1 sm:gap-3 text-balance break-words">
        <BackToSongsButton onClick={onClose} disabled={disableClose} hideOnMobile={hideCloseOnMobile} />
        <SongTitle songId={songId} title={title} />
        {/* commented out until I can make archiving a bit more safe --Ray */}
        {/* {songId && canEdit && (
          <button
            onClick={handleArchive}
            disabled={isArchiving}
            className="text-gray-400 hover:text-red-500 text-xs disabled:opacity-50"
            title="Archive song"
          >
            {isArchiving ? '...' : 'archive'}
          </button>
        )} */}
      </h2>
      <SongTags songId={songId} initialTags={tags} />
    </>
  );
};

export default SongInfoHeader;



