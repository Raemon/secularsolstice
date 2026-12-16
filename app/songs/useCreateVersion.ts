import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { detectFileType } from '@/lib/lyricsExtractor';
import { generateChordmarkRenderedContent } from '../chordmark-converter/clientRenderUtils';
import { useUser } from '../contexts/UserContext';
import { useSongs } from './SongsContext';
import { emptyVersionForm, type VersionForm } from './versionForm';
import type { SongVersion } from './types';

export const postNewVersion = async ({ songId, form, previousVersionId, userName }: {
  songId: string;
  form: VersionForm;
  previousVersionId: string | null;
  userName: string | null;
}): Promise<SongVersion> => {
  const label = form.label.trim();
  const fileType = detectFileType(label, form.content);
  const renderedContent = fileType === 'chordmark' && form.content
    ? generateChordmarkRenderedContent(form.content) : undefined;
  const response = await fetch('/api/songs/versions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      songId, label, content: form.content || null,
      audioUrl: form.audioUrl || null, slidesMovieUrl: form.slidesMovieUrl || null,
      slideMovieStart: form.slideMovieStart ?? null, playMovieAudio: form.playMovieAudio ?? false,
      listArchived: form.listArchived ?? false,
      bpm: form.bpm || null,
      transpose: form.transpose ?? null, previousVersionId,
      createdBy: userName, renderedContent, slideCredits: form.slideCredits || null,
      programCredits: form.programCredits || null, blobUrl: form.blobUrl || null,
    }),
  });
  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error || 'Failed to create version');
  }
  const data = await response.json();
  return data.version;
};

export const validateNewVersion = (form: VersionForm, userName: string | null): string | null => {
  if (!form.label.trim()) return 'Label is required';
  if (!userName || userName.trim().length < 3) return 'Please set your username (at least 3 characters) before creating versions';
  return null;
};

export const useCreateVersion = (songId: string) => {
  const router = useRouter();
  const { userName } = useUser();
  const { refetch, setListDimmed } = useSongs();
  const [isCreating, setIsCreating] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState<VersionForm>(emptyVersionForm);

  // Undim the persistent list if we navigate away mid "create version".
  useEffect(() => () => setListDimmed(false), [setListDimmed]);

  const setCreating = (creating: boolean) => {
    setIsCreating(creating);
    setListDimmed(creating);
  };

  const start = (initialForm: VersionForm) => {
    setForm(initialForm);
    setError(null);
    setCreating(true);
  };

  const cancel = () => {
    setCreating(false);
    setError(null);
  };

  const updateForm = (updates: Partial<VersionForm>) => {
    setForm(prev => ({ ...prev, ...updates }));
    setError(null);
  };

  const submit = async (previousVersionId: string | null) => {
    const validationError = validateNewVersion(form, userName);
    if (validationError) { setError(validationError); return; }
    if (!songId) { setError('Could not determine song'); return; }
    setIsSubmitting(true);
    setError(null);
    try {
      const created = await postNewVersion({ songId, form, previousVersionId, userName });
      setCreating(false);
      await refetch();
      router.push(`/songs/${songId}/${created.id}`);
    } catch (err) {
      console.error('Error creating version:', err);
      setError(err instanceof Error ? err.message : 'Failed to create version');
    } finally {
      setIsSubmitting(false);
    }
  };

  return { isCreating, isSubmitting, error, setError, form, start, cancel, updateForm, submit };
};
