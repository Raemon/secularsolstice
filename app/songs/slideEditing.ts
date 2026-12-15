import { detectFileType } from '../../lib/lyricsExtractor';
import type { SongVersion } from './types';

export type SlideEditorKind = 'chordmark' | 'plainText';

type FileType = ReturnType<typeof detectFileType>;
type EditableVersion = Pick<SongVersion, 'label' | 'content'>;

const PLAIN_TEXT_FILE_TYPES: FileType[] = ['text', 'markdown', 'ultimateguitar', 'chordpro'];

const FILE_TYPE_DESCRIPTIONS: Partial<Record<FileType, string>> = {
  lilypond: 'a LilyPond file',
  html: 'an HTML file',
  csv: 'a CSV file',
  musicxml: 'a MusicXML file',
};

const editorKindForFileType = (fileType: FileType): SlideEditorKind | null => {
  if (fileType === 'chordmark') return 'chordmark';
  return PLAIN_TEXT_FILE_TYPES.includes(fileType) ? 'plainText' : null;
};

export const getSlideEditorKind = (version: EditableVersion): SlideEditorKind | null =>
  version.content ? editorKindForFileType(detectFileType(version.label, version.content)) : null;

export const getSlideEditDisabledReason = (version: EditableVersion): string | undefined => {
  if (!version.content) return `${version.label} has no text, so it can't be edited here`;
  const fileType = detectFileType(version.label, version.content);
  if (editorKindForFileType(fileType)) return undefined;
  return `${version.label} is ${FILE_TYPE_DESCRIPTIONS[fileType] ?? `a ${fileType} file`}, so it can't be edited here`;
};
