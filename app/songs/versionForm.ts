export const emptyVersionForm = {
  label: '', content: '', audioUrl: '', slidesMovieUrl: '', slideMovieStart: 0,
  playMovieAudio: false, bpm: 0, transpose: 0, previousVersionId: '', nextVersionId: '',
  slideCredits: '', programCredits: '', blobUrl: '',
};

export type VersionForm = typeof emptyVersionForm;
