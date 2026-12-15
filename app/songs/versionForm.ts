import type { SongVersion } from './types';

export const emptyVersionForm = {
  label: '', content: '', audioUrl: '', slidesMovieUrl: '', slideMovieStart: 0,
  playMovieAudio: false, listArchived: false, bpm: 0, transpose: 0, previousVersionId: '',
  slideCredits: '', programCredits: '', blobUrl: '',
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
});
