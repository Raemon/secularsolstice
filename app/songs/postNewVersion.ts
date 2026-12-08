import { detectFileType } from '@/lib/lyricsExtractor';
import { generateChordmarkRenderedContent } from '../chordmark-converter/clientRenderUtils';
import type { VersionForm } from './versionForm';

export const postNewVersion = async ({ songId, form, previousVersionId, userName }: {
  songId: string;
  form: VersionForm;
  previousVersionId: string | null;
  userName: string;
}): Promise<{ id: string }> => {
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

export const validateNewVersion = (form: VersionForm, userName: string | null | undefined): string | null => {
  if (!form.label.trim()) return 'Label is required';
  if (!userName || userName.trim().length < 3) return 'Please set your username (at least 3 characters) before creating versions';
  return null;
};
