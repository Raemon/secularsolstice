export const MENU_EXTENSIONS = ['md', 'ugc', 'chordmark', 'ly', 'mscx', 'musicxml', 'csv', 'txt', 'cho', 'html'] as const;

export type MenuExtension = typeof MENU_EXTENSIONS[number];

// Other spellings detectFileType reads as the same format.
const ALIASES = new Map<string, MenuExtension>([
  ['markdown', 'md'], ['lilypond', 'ly'], ['xml', 'musicxml'], ['mxl', 'musicxml'], ['mxml', 'musicxml'], ['text', 'txt'], ['htm', 'html'],
]);

export const canonicalExtension = (extension: string): MenuExtension | undefined => {
  const lower = extension.toLowerCase();
  return MENU_EXTENSIONS.find(known => known === lower) ?? ALIASES.get(lower);
};

// Only known extensions are split off, so any other dot stays part of the name being typed.
export const splitFilename = (label: string) => {
  const dot = label.lastIndexOf('.');
  const extension = dot < 0 ? '' : label.slice(dot + 1);
  if (!canonicalExtension(extension)) return { base: label, extension: '' };
  return { base: label.slice(0, dot), extension };
};

export const defaultExtension = (kind: 'song' | 'speech'): MenuExtension => (kind === 'speech' ? 'md' : 'chordmark');
