export type RenderedContent = {
  htmlFull?: string;
  htmlChordsOnly?: string;
  htmlLyricsOnly?: string;
  htmlChordsFirstLyricLine?: string;
  plainText?: string;
  slides?: string;
  legacy?: string;
  [key: string]: string | undefined;
};

export type SongVersion = {
  id: string;
  songId: string;
  label: string;
  content: string | null;
  audioUrl: string | null;
  slidesMovieUrl: string | null;
  slideMovieStart: number | null;
  playMovieAudio: boolean;
  previousVersionId: string | null;
  nextVersionId: string | null;
  originalVersionId: string | null;
  renderedContent: RenderedContent | null;
  bpm: number | null;
  transpose: number | null;
  archived: boolean;
  listArchived: boolean;
  createdAt: string;
  dbCreatedAt: string;
  createdBy: string | null;
  slideCredits: string | null;
  programCredits: string | null;
  blobUrl: string | null;
};

export type CurrentVersionSummary = { id: string; label: string; createdAt: string; createdBy: string | null; listArchived: boolean };

export type Song = {
  id: string;
  title: string;
  createdAt: string;
  archived: boolean;
  draft: boolean;
  versions: SongVersion[];
  createdBy: string | null;
  tags: string[];
};

export const createFallbackSongVersion = (partial: Pick<SongVersion, 'id' | 'songId' | 'label' | 'createdAt'> & Partial<Pick<SongVersion, 'nextVersionId' | 'dbCreatedAt'>>): SongVersion => ({
  id: partial.id,
  songId: partial.songId,
  label: partial.label,
  createdAt: partial.createdAt,
  dbCreatedAt: partial.dbCreatedAt ?? partial.createdAt,
  content: '',
  audioUrl: '',
  slidesMovieUrl: null,
  slideMovieStart: null,
  playMovieAudio: false,
  previousVersionId: null,
  nextVersionId: partial.nextVersionId ?? null,
  originalVersionId: null,
  renderedContent: null,
  bpm: null,
  transpose: null,
  archived: false,
  listArchived: false,
  slideCredits: null,
  programCredits: null,
  createdBy: null,
  blobUrl: null,
});
