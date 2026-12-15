import type { SongVersion } from './types';
import { extensionOf, nameAfterUpload, splitFilename } from '@/lib/fileExtensions';
import { originalFilename } from '@/lib/storedFilename';

export const emptyVersionForm = {
  label: '', content: '', audioUrl: '', slidesMovieUrl: '', slideMovieStart: 0,
  playMovieAudio: false, listArchived: false, bpm: 0, transpose: 0, previousVersionId: '',
  slideCredits: '', programCredits: '', blobUrl: '',
  // Held for the edit, not read off the text: emptying a text entry must not turn it into a file.
  isUploadedFile: false,
};

export type VersionForm = typeof emptyVersionForm;

export const PREFILLED_BPM = 100;

const isPrefilledBpm = (form: VersionForm, option: keyof VersionForm) => option === 'bpm' && form.bpm === PREFILLED_BPM;

export const isOptionSet = (form: VersionForm, option: keyof VersionForm) =>
  form[option] !== emptyVersionForm[option] && !isPrefilledBpm(form, option);

export const versionToForm = (version: SongVersion, content: string): VersionForm => ({
  label: version.label, content,
  audioUrl: version.audioUrl || '', slidesMovieUrl: version.slidesMovieUrl || '',
  slideMovieStart: version.slideMovieStart || 0, playMovieAudio: version.playMovieAudio ?? false,
  listArchived: version.listArchived ?? false,
  bpm: version.bpm || 0, transpose: version.transpose || 0,
  previousVersionId: version.id,
  slideCredits: version.slideCredits || '', programCredits: version.programCredits || '',
  blobUrl: version.blobUrl || '',
  isUploadedFile: Boolean(version.blobUrl) && !content,
});

export const isFileEntry = (form: VersionForm) => form.isUploadedFile && Boolean(form.blobUrl);

export const fixedExtensionOf = (form: VersionForm) =>
  isFileEntry(form) ? extensionOf(originalFilename(form.blobUrl)) : undefined;

export const baseNameOf = (form: VersionForm) => splitFilename(form.label, fixedExtensionOf(form)).base;

// An upload into an entry with no text makes it a file entry named after the file; otherwise it is an attachment.
export const withUpload = (form: VersionForm, blobUrl: string, uploadedName: string): Partial<VersionForm> =>
  form.content ? { blobUrl } : { blobUrl, isUploadedFile: true, label: nameAfterUpload(baseNameOf(form), uploadedName) };

// Emptying a file entry's attachment leaves a written entry of the same name.
export const withAttachmentUrl = (form: VersionForm, blobUrl: string): Partial<VersionForm> =>
  blobUrl || !isFileEntry(form) ? { blobUrl } : { blobUrl, isUploadedFile: false, label: baseNameOf(form) };
