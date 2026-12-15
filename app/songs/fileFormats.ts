export type FileFormat = {
  extension: string;
  name: string;
  // When this format is the right one to pick.
  description: string;
  // Other extensions detectFileType reads as this format.
  aliases?: string[];
};

export const FILE_FORMATS: FileFormat[] = [
  { extension: 'md', aliases: ['markdown'], name: 'Markdown', description: 'Rich text, for speeches' },
  { extension: 'ugc', name: 'Ultimate Guitar Chords', description: 'A simple format for showing chords above lyrics' },
  { extension: 'chordmark', name: 'Chordmark', description: 'A simple-ish format for showing chords & lyrics that includes timing info' },
  { extension: 'ly', aliases: ['lilypond'], name: 'Lilypond', description: 'A lightweight code for programming sheet music' },
  { extension: 'mscx', name: 'MuseScore', description: 'A heavy-duty sheet music format used by a program called MuseScore' },
  { extension: 'musicxml', aliases: ['xml', 'mxl', 'mxml'], name: 'MusicXML', description: 'A standard sheet music format that most notation programs can export' },
];

export const LEGACY_FILE_FORMATS: FileFormat[] = [
  { extension: 'csv', name: 'CSV', description: 'A spreadsheet format, for people who make music charts in spreadsheets. Probably better to have an AI convert it to Chordmark' },
  { extension: 'txt', aliases: ['text'], name: 'Text File', description: 'A plain text format. It probably makes more sense to use Markdown (for speeches) or UGC or Chordmark (for music)' },
  { extension: 'cho', name: 'Chordmark (old extension)', description: 'An older extension for Chordmark files. It works the same, but .chordmark says what it is' },
  { extension: 'html', aliases: ['htm'], name: 'HTML', description: 'Raw web page code. Markdown is probably easier (for speeches)' },
];

export const LEGACY_FILE_FORMATS_NOTE = 'Formats that made more sense back in ye old days but probably you should use one of the above now';

const matchesExtension = (format: FileFormat, extension: string) =>
  format.extension === extension || Boolean(format.aliases?.includes(extension));

export const findFileFormat = (extension: string) => {
  const lower = extension.toLowerCase();
  return [...FILE_FORMATS, ...LEGACY_FILE_FORMATS].find(format => matchesExtension(format, lower));
};
