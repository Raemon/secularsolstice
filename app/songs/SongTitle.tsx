'use client';

import { useState, useRef, useEffect, useLayoutEffect } from 'react';
import { useUser } from '../contexts/UserContext';
import Link from 'next/link';
import Tooltip from '../components/Tooltip';
import ConfirmModal from '../components/ConfirmModal';
import { isOwnerOrAdmin } from '@/lib/ownership';

const selectAllContents = (element: HTMLElement) => {
  const range = document.createRange();
  range.selectNodeContents(element);
  const selection = window.getSelection();
  selection?.removeAllRanges();
  selection?.addRange(range);
};

// createdBy is the song's creator; when it isn't known, only admins may rename.
const SongTitle = ({songId, title, createdBy = null}: {songId?: string; title: string; createdBy?: string | null}) => {
  const { loading, isAdmin, userName } = useUser();
  const canRename = !loading && isOwnerOrAdmin({ createdBy }, { isAdmin, username: userName });
  const [isEditing, setIsEditing] = useState(false);
  const [displayTitle, setDisplayTitle] = useState(title);
  const [pendingTitle, setPendingTitle] = useState<string | null>(null);
  const editableRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    setDisplayTitle(title);
  }, [title]);

  useLayoutEffect(() => {
    const element = editableRef.current;
    if (!isEditing || !element) return;
    element.textContent = displayTitle;
    element.focus();
    selectAllContents(element);
    // Only when editing starts; later typing lives in the DOM until it's committed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isEditing]);

  const stopEditing = () => {
    setPendingTitle(null);
    setIsEditing(false);
  };

  const proposeTitle = () => {
    if (pendingTitle !== null) return;
    const typedTitle = (editableRef.current?.textContent ?? '').replace(/\s+/g, ' ').trim();
    if (!typedTitle || typedTitle === displayTitle || !songId) {
      stopEditing();
      return;
    }
    setPendingTitle(typedTitle);
  };

  const saveTitle = async (newTitle: string) => {
    const previousTitle = displayTitle;
    setDisplayTitle(newTitle);
    stopEditing();
    try {
      const response = await fetch(`/api/songs/${songId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: newTitle }),
      });
      if (!response.ok) throw new Error('Failed to update title');
    } catch (err) {
      console.error('Error updating title:', err);
      setDisplayTitle(previousTitle);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      editableRef.current?.blur();
    } else if (e.key === 'Escape') {
      stopEditing();
    }
  };

  const titleText = isEditing ? (
    <span
      ref={editableRef}
      contentEditable={pendingTitle === null}
      suppressContentEditableWarning
      role="textbox"
      aria-label="Song title"
      spellCheck={false}
      onBlur={proposeTitle}
      onKeyDown={handleKeyDown}
      onPaste={(e) => {
        e.preventDefault();
        document.execCommand('insertText', false, e.clipboardData.getData('text/plain').replace(/\s+/g, ' '));
      }}
      className="min-w-[1ch] outline-none caret-white"
    />
  ) : (
    <Link href={`/songs/${songId}`}>{displayTitle}</Link>
  );

  return (
    <span className="flex flex-1 items-center gap-2 min-w-0">
      <span className="min-w-0">{titleText}</span>
      {songId && canRename && (
        <Tooltip content="Edit title" wrapperClassName="ml-auto shrink-0">
          <button
            onClick={() => setIsEditing(true)}
            aria-label="Edit title"
            disabled={isEditing}
            className={`text-gray-400 opacity-50 py-4 hover:text-white hover:opacity-100 ${isEditing ? 'invisible' : ''}`}
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
              <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
            </svg>
          </button>
        </Tooltip>
      )}
      {pendingTitle !== null && (
        <ConfirmModal
          message={<>Change title from <strong>&ldquo;{displayTitle}&rdquo;</strong> to <strong>&ldquo;{pendingTitle}&rdquo;</strong>?</>}
          confirmLabel="Change title"
          onConfirm={() => saveTitle(pendingTitle)}
          onCancel={stopEditing}
        />
      )}
    </span>
  );
};

export default SongTitle;
