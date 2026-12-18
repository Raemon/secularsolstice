'use client';

import { useCallback, useState } from 'react';
import camelCase from 'lodash/camelCase';
import type { SongRecord, SongVersionRecord } from '@/lib/songsRepository';
import { defaultExtension } from '@/lib/fileExtensions';

type UseCreateSongOptions = {
  createdBy: string | null;
  onSongCreated?: (data?: { song?: SongRecord; version?: SongVersionRecord }) => Promise<void> | void;
  onError?: (error: string) => void;
  defaultTags?: string[];
  versionLabel?: string;
  initialTitle?: string;
};

export type NewVersionFields = {
  label: string;
  content: string;
  slideCredits: string;
  programCredits: string;
  readmeAuthor: string;
  readmeTagline: string;
  readmeNotes: string;
};

const emptyVersionFields = (label = ''): NewVersionFields => ({ label, content: '', slideCredits: '', programCredits: '', readmeAuthor: '', readmeTagline: '', readmeNotes: '' });

// Matches the existing README.md convention: "*By Author*", "## tagline", then notes.
export const buildReadmeContent = ({ readmeAuthor, readmeTagline, readmeNotes }: NewVersionFields): string => {
  const author = readmeAuthor.trim().replace(/^(originally\s+written\s+)?by\s+/i, '');
  const tagline = readmeTagline.trim();
  const notes = readmeNotes.trim();
  const header = [author && `*By ${author}*`, tagline && `## ${tagline}`].filter(Boolean).join('\n');
  return [header, notes].filter(Boolean).join('\n\n');
};

const fallbackVersionLabel = (title: string, defaultTags?: string[]) => {
  const extension = defaultExtension(defaultTags?.includes('speech') ? 'speech' : 'song');
  return `${camelCase(title) || 'untitled'}.${extension}`;
};

export const postNewSong = async (body: { title: string; createdBy: string | null; tags?: string[]; draft?: boolean; readme?: string | null; versionLabel?: string; content?: string | null; slideCredits?: string | null; programCredits?: string | null }): Promise<{ song: SongRecord; version?: SongVersionRecord }> => {
  const response = await fetch('/api/songs', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(data?.details || data?.error || `Failed to create song: ${response.status} ${response.statusText}`);
  return data;
};

const useCreateSong = ({ createdBy, onSongCreated, onError, defaultTags, versionLabel, initialTitle = '' }: UseCreateSongOptions) => {
  const [isCreatingSong, setIsCreatingSong] = useState(false);
  const [newSongTitle, setNewSongTitle] = useState(initialTitle);
  const [versionFields, setVersionFieldsState] = useState<NewVersionFields>(() => emptyVersionFields(versionLabel));
  const [isSubmittingSong, setIsSubmittingSong] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const setVersionFields = useCallback((updates: Partial<NewVersionFields>) => {
    setVersionFieldsState((prev) => ({ ...prev, ...updates }));
  }, []);

  const resetForm = useCallback(() => {
    setNewSongTitle('');
    setVersionFieldsState(emptyVersionFields(versionLabel));
  }, [versionLabel]);

  const labelPlaceholder = versionLabel || fallbackVersionLabel(newSongTitle, defaultTags);

  const handleCreateSong = useCallback(async () => {
    const title = newSongTitle.trim();
    if (!title) {
      const errorMessage = 'Song title is required';
      setError(errorMessage);
      onError?.(errorMessage);
      return;
    }

    const content = versionFields.content.trim();
    const slideCredits = versionFields.slideCredits.trim();
    const programCredits = versionFields.programCredits.trim();
    const readme = buildReadmeContent(versionFields);
    const typedLabel = versionFields.label.trim();
    const wantsVersion = Boolean(versionLabel || typedLabel || content || slideCredits || programCredits);
    const label = typedLabel || versionLabel || fallbackVersionLabel(title, defaultTags);

    setIsSubmittingSong(true);
    setError(null);

    try {
      const data = await postNewSong({
        title,
        createdBy,
        tags: defaultTags,
        readme: readme || null,
        ...(wantsVersion && {
          versionLabel: label,
          content: content || null,
          slideCredits: slideCredits || null,
          programCredits: programCredits || null,
        }),
      });
      setIsCreatingSong(false);
      resetForm();
      await onSongCreated?.(data);
    } catch (err) {
      console.error('Error creating song:', err);
      const errorMessage = err instanceof Error ? err.message : 'Failed to create song';
      setError(errorMessage);
      onError?.(errorMessage);
    } finally {
      setIsSubmittingSong(false);
    }
  }, [newSongTitle, versionFields, createdBy, onSongCreated, onError, defaultTags, versionLabel, resetForm]);

  const resetError = useCallback(() => setError(null), []);

  return {
    isCreatingSong,
    setIsCreatingSong,
    newSongTitle,
    setNewSongTitle,
    versionFields,
    setVersionFields,
    labelPlaceholder,
    resetForm,
    isSubmittingSong,
    error,
    handleCreateSong,
    resetError,
  };
};

export default useCreateSong;
