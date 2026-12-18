'use client';

import { useState } from 'react';
import SongTitle from './SongTitle';
import BackToSongsButton from './BackToSongsButton';
import Tooltip from '../components/Tooltip';
import { useUser } from '../contexts/UserContext';
import { ArchiveIcon } from './HeaderActionIcons';
import { headerIconButtonClasses } from './headerActionClasses';

// Archives the song, or brings it back: an archived song is left out of lists until "Show Archived" is clicked.
const SongArchiveButton = ({songId, archived, onChange}: {songId: string; archived: boolean; onChange?: () => void}) => {
  const { canEdit, loading } = useUser();
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);
  if (loading || !canEdit) return null;

  const toggle = async () => {
    setSaving(true);
    setFailed(false);
    try {
      const response = await fetch(`/api/songs/${songId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ archived: !archived }),
      });
      if (!response.ok) throw new Error('Failed to update archived status');
      onChange?.();
    } catch (err) {
      console.error('Error archiving song:', err);
      setFailed(true);
    } finally {
      setSaving(false);
    }
  };

  const label = archived ? 'Unarchive song' : 'Archive song';
  const tip = failed ? 'That didn\u2019t save. Try again.' : archived ? 'Unarchive: list this song again' : 'Archive: hide this song from lists. It stays available under \u201cShow Archived\u201d.';
  return (
    <Tooltip content={tip} placement="bottom">
      <button type="button" onClick={toggle} disabled={saving} aria-label={label} aria-pressed={archived} className={`${headerIconButtonClasses} disabled:opacity-50 ${archived ? 'text-gray-200' : ''}`}>
        <ArchiveIcon />
      </button>
    </Tooltip>
  );
};

const SongInfoHeader = ({songId, title, createdBy, archived, onArchivedChange, onClose, disableClose = false, hideCloseOnMobile = false}: {
  songId?: string;
  title: string;
  createdBy: string | null;
  /** Leave out where the song's archived status isn't known: the label and the archive button are then not shown. */
  archived?: boolean;
  onArchivedChange?: () => void;
  onClose: () => void;
  disableClose?: boolean;
  hideCloseOnMobile?: boolean;
}) => {
  return (
    <>
      <h2 className="font-georgia sm:-ml-8 text-[2.8125rem] sm:text-[3.375rem] leading-tight mt-2 mb-6 sm:my-8 sm:mt-0 flex items-center gap-1 sm:gap-3 text-balance break-words">
        <BackToSongsButton onClick={onClose} disabled={disableClose} hideOnMobile={hideCloseOnMobile} />
        <SongTitle songId={songId} title={title} createdBy={createdBy} />
        {archived && <span className="shrink-0 self-center font-sans text-2xs uppercase tracking-wide px-1.5 py-0.5 rounded border border-white/25 text-gray-400">Archived</span>}
        {songId && archived !== undefined && <span className="shrink-0 self-center"><SongArchiveButton songId={songId} archived={archived} onChange={onArchivedChange} /></span>}
      </h2>
    </>
  );
};

export default SongInfoHeader;
