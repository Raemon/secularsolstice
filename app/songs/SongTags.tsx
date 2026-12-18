'use client';

import { menuPanelClass } from '../components/menuClasses';
import { useState, useRef } from 'react';
import { useUser } from '../contexts/UserContext';
import useSignInPrompt from '../components/useSignInPrompt';
import Tooltip from '../components/Tooltip';

export const SUGGESTED_TAGS = ['song', 'speech', 'activity', 'act 1', 'act 2', 'act 3', 'act 4'];

const SongTags = ({songId, initialTags = []}: {songId?: string; initialTags?: string[]}) => {
  const { loading } = useUser();
  const { requireSignIn, signInModal, needsSignIn } = useSignInPrompt();
  const [tags, setTags] = useState<string[]>(initialTags);
  const [newTag, setNewTag] = useState('');
  const [isUpdatingTags, setIsUpdatingTags] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const [highlightedIndex, setHighlightedIndex] = useState(-1);
  const inputRef = useRef<HTMLInputElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Reset from the prop only when its contents change: parents pass a fresh array
  // (often a `tags = []` default) on every render, which would wipe a just-added tag.
  const initialTagsKey = initialTags.join('\n');
  const [syncedTagsKey, setSyncedTagsKey] = useState(initialTagsKey);
  if (initialTagsKey !== syncedTagsKey) {
    setSyncedTagsKey(initialTagsKey);
    setTags(initialTags);
  }

  const filteredSuggestions = SUGGESTED_TAGS.filter(tag => 
    !tags.includes(tag) && tag.toLowerCase().includes(newTag.toLowerCase())
  );

  const handleAddTag = async (tagOverride?: string) => {
    const trimmedTag = (tagOverride ?? newTag).trim();
    if (!trimmedTag || tags.includes(trimmedTag) || !songId) {
      return;
    }
    const updatedTags = [...tags, trimmedTag];
    setTags(updatedTags);
    setNewTag('');
    setIsUpdatingTags(true);
    try {
      const response = await fetch(`/api/songs/${songId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tags: updatedTags }),
      });
      if (!response.ok) {
        throw new Error('Failed to update tags');
      }
    } catch (err) {
      console.error('Error updating tags:', err);
      setTags(tags);
    } finally {
      setIsUpdatingTags(false);
    }
  };

  const handleRemoveTag = async (tagToRemove: string) => {
    if (!songId) return;
    const updatedTags = tags.filter(t => t !== tagToRemove);
    setTags(updatedTags);
    setIsUpdatingTags(true);
    try {
      const response = await fetch(`/api/songs/${songId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tags: updatedTags }),
      });
      if (!response.ok) {
        throw new Error('Failed to update tags');
      }
    } catch (err) {
      console.error('Error updating tags:', err);
      setTags(tags);
    } finally {
      setIsUpdatingTags(false);
    }
  };


  if (!songId) {
    return null;
  }

  const removeButton = (tag: string) => (
    <button
      onClick={() => requireSignIn(() => handleRemoveTag(tag))}
      disabled={isUpdatingTags}
      aria-label={`Remove tag ${tag}`}
      className="text-gray-400 hover:text-white disabled:opacity-50"
    >
      ×
    </button>
  );

  const tagInput = (
    <input
      ref={inputRef}
      type="text"
      value={newTag}
      onChange={(e) => { setNewTag(e.target.value); setShowDropdown(true); setHighlightedIndex(-1); }}
      onFocus={() => { if (!needsSignIn) setShowDropdown(true); }}
      onPointerDown={(e) => {
        if (!needsSignIn) return;
        e.preventDefault();
        requireSignIn(() => inputRef.current?.focus());
      }}
      readOnly={needsSignIn}
      onBlur={(e) => { if (!dropdownRef.current?.contains(e.relatedTarget as Node)) setShowDropdown(false); }}
      onKeyDown={(e) => {
        if (needsSignIn) {
          if (e.key !== 'Tab' && e.key !== 'Shift') { e.preventDefault(); requireSignIn(() => inputRef.current?.focus()); }
          return;
        }
        if (e.key === 'Enter') {
          e.preventDefault();
          if (highlightedIndex >= 0 && filteredSuggestions[highlightedIndex]) {
            handleAddTag(filteredSuggestions[highlightedIndex]);
            setShowDropdown(false);
            setHighlightedIndex(-1);
          } else {
            handleAddTag();
          }
        } else if (e.key === 'ArrowDown') {
          e.preventDefault();
          setHighlightedIndex(prev => Math.min(prev + 1, filteredSuggestions.length - 1));
        } else if (e.key === 'ArrowUp') {
          e.preventDefault();
          setHighlightedIndex(prev => Math.max(prev - 1, -1));
        } else if (e.key === 'Escape') {
          setShowDropdown(false);
          setHighlightedIndex(-1);
        }
      }}
      placeholder="Add tag"
      disabled={isUpdatingTags}
      className="input-sized-text w-24 text-xs px-2 py-1 border-none bg-transparent outline-none disabled:opacity-50"
    />
  );

  return (
    <div className="flex flex-wrap items-center gap-2">
      {tags.map(tag => (
        <span key={tag} className="text-sm lg:text-xs px-2 py-0.5 rounded-md bg-white/5 text-gray-300 border border-white/10 flex items-center gap-1">
          {tag}
          {!loading && (needsSignIn ? (
            <Tooltip content="Log in to remove tags" placement="bottom">{removeButton(tag)}</Tooltip>
          ) : removeButton(tag))}
        </span>
      ))}
      {!loading && (
        <div className="relative">
          {needsSignIn ? <Tooltip content="Log in to add tags" placement="bottom">{tagInput}</Tooltip> : tagInput}
          {showDropdown && filteredSuggestions.length > 0 && (
            <div ref={dropdownRef} className={`absolute top-full left-0 mt-1 min-w-full ${menuPanelClass}`}>
              {filteredSuggestions.map((tag, index) => (
                <div
                  key={tag}
                  className={`input-sized-text text-xs px-3 py-1.5 text-white hover:text-primary cursor-pointer ${index === highlightedIndex ? 'text-primary' : 'hover:bg-white/10'}`}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => { handleAddTag(tag); setShowDropdown(false); setHighlightedIndex(-1); }}
                  onMouseEnter={() => setHighlightedIndex(index)}
                >
                  {tag}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
      {signInModal}
    </div>
  );
};

// Marks a song as a draft, or publishes it. Drafts stay listed but are left off the home page.
const SongDraftToggle = ({songId, draft: initialDraft, onChange}: {songId: string; draft: boolean; onChange?: () => void}) => {
  const { loading } = useUser();
  const { requireSignIn, signInModal, needsSignIn } = useSignInPrompt();
  const [draft, setDraft] = useState(initialDraft);
  const [saving, setSaving] = useState(false);
  const [syncedDraft, setSyncedDraft] = useState(initialDraft);
  if (initialDraft !== syncedDraft) {
    setSyncedDraft(initialDraft);
    setDraft(initialDraft);
  }

  const toggle = async () => {
    const next = !draft;
    setDraft(next);
    setSaving(true);
    try {
      const response = await fetch(`/api/songs/${songId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ draft: next }),
      });
      if (!response.ok) throw new Error('Failed to update draft status');
      onChange?.();
    } catch (err) {
      console.error('Error updating draft status:', err);
      setDraft(!next);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return null;
  const checkbox = (
    <label className={`flex items-center gap-2 text-xs text-gray-300 ${saving ? 'opacity-50' : 'cursor-pointer'}`}>
      <input type="checkbox" checked={draft} disabled={saving} onChange={() => requireSignIn(toggle)} />
      Draft (still in progress; hidden from the home page)
    </label>
  );
  return (
    <>
      {needsSignIn ? <Tooltip content="Log in to change draft status" placement="bottom">{checkbox}</Tooltip> : checkbox}
      {signInModal}
    </>
  );
};

// The Tags section on a song page, above its comments. The draft toggle shows when the song's draft status is known.
export const SongTagsSection = ({songId, tags, draft, onDraftChange}: {songId: string; tags: string[]; draft?: boolean; onDraftChange?: () => void}) => (
  <div className="mt-16 space-y-3">
    <SongTags songId={songId} initialTags={tags} />
    {draft !== undefined && <SongDraftToggle songId={songId} draft={draft} onChange={onDraftChange} />}
  </div>
);

export default SongTags;
