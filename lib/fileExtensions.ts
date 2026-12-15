type ExtensionTable = Record<string, readonly string[]>;

// Formats written as text on the site. The file-type menu offers each one's first extension;
// the others are read the same way.
const TEXT_FORMAT_EXTENSIONS = {
  markdown: ['md', 'markdown'],
  ultimateguitar: ['ugc'],
  chordmark: ['chordmark'],
  lilypond: ['ly', 'lilypond'],
  csv: ['csv'],
  text: ['txt', 'text'],
  chordpro: ['cho'],
  html: ['html', 'htm'],
} as const satisfies ExtensionTable;

// Recognised when a file holds them as text, but only ever uploaded, so the menu leaves them out.
const UPLOADED_FORMAT_EXTENSIONS = {
  musicxml: ['musicxml', 'mxl', 'xml', 'mxml'],
} as const satisfies ExtensionTable;

export type MenuExtension = typeof TEXT_FORMAT_EXTENSIONS[keyof typeof TEXT_FORMAT_EXTENSIONS][0];

const formatWith = <Table extends ExtensionTable>(table: Table, extension: string) =>
  (Object.keys(table) as (keyof Table & string)[]).find(format => table[format].includes(extension.toLowerCase()));

export const extensionOf = (filename: string) => {
  const dot = filename.lastIndexOf('.');
  return dot < 0 ? '' : filename.slice(dot + 1);
};

export const fileTypeForExtension = (extension: string) =>
  formatWith(TEXT_FORMAT_EXTENSIONS, extension) ?? formatWith(UPLOADED_FORMAT_EXTENSIONS, extension);

export const menuExtensionFor = (extension: string): MenuExtension | undefined => {
  const format = formatWith(TEXT_FORMAT_EXTENSIONS, extension);
  return format && TEXT_FORMAT_EXTENSIONS[format][0];
};

export const joinFilename = (base: string, extension: string) => (extension ? `${base}.${extension}` : base);

const splitWhere = (label: string, isExtension: (extension: string) => boolean) => {
  const extension = extensionOf(label);
  if (!isExtension(extension)) return { base: label, extension: '' };
  return { base: label.slice(0, -extension.length - 1), extension };
};

// Only the menu's extensions are split off, so any other dot stays part of the name being typed.
export const splitFilename = (label: string) => splitWhere(label, extension => Boolean(menuExtensionFor(extension)));

// An uploaded file keeps whatever extension it came with.
export const splitUploadedFilename = (label: string) => splitWhere(label, extension => /^[a-z0-9]{1,8}$/i.test(extension));

export const defaultExtension = (kind: 'song' | 'speech'): MenuExtension => (kind === 'speech' ? 'md' : 'chordmark');

// A file uploaded into an unnamed entry names it; into a named one, it only brings its extension.
export const nameAfterUpload = (label: string, uploadedName: string) => {
  const base = splitFilename(label).base.trim();
  if (!base) return uploadedName;
  const extension = extensionOf(uploadedName);
  return extensionOf(base).toLowerCase() === extension.toLowerCase() ? base : joinFilename(base, extension);
};
