type ExtensionTable = Record<string, readonly string[]>;

// What can be uploaded and previewed, by kind.
export const SUPPORTED_EXTENSIONS = {
  image: ['jpg', 'jpeg', 'png', 'gif', 'webp', 'svg', 'bmp'],
  video: ['mp4', 'webm', 'mov', 'avi', 'mkv'],
  audio: ['mp3', 'wav', 'ogg', 'm4a', 'aac', 'flac', 'aiff', 'aif', 'wma', 'webm'],
  pdf: ['pdf'],
  musicxml: ['musicxml', 'xml', 'mxl', 'mxml'],
  musescore: ['mscz', 'mscx'],
  text: ['txt', 'md', 'json', 'csv'],
  midi: ['midi', 'mid'],
} satisfies Record<string, string[]>;

export const ALL_SUPPORTED_EXTENSIONS = Object.values(SUPPORTED_EXTENSIONS).flat();

// The file-type menu offers each format's first extension; the rest are aliases.
const MENU_FORMATS = {
  markdown: ['md', 'markdown'],
  ultimateguitar: ['ugc'],
  chordmark: ['chordmark'],
  lilypond: ['ly', 'lilypond'],
  csv: ['csv'],
  text: ['txt', 'text'],
  chordpro: ['cho'],
  html: ['html', 'htm'],
} as const satisfies ExtensionTable;

// MusicXML is imported or uploaded, never written here, so the menu leaves it out.
const OFF_MENU_FORMATS = { musicxml: SUPPORTED_EXTENSIONS.musicxml } satisfies ExtensionTable;

export type MenuExtension = typeof MENU_FORMATS[keyof typeof MENU_FORMATS][0];

const asAccept = (extensions: readonly string[]) => extensions.map(extension => `.${extension}`).join(',');

export const BLOB_UPLOAD_ACCEPT = asAccept(ALL_SUPPORTED_EXTENSIONS);

export const NEW_FILE_ACCEPT = asAccept([...ALL_SUPPORTED_EXTENSIONS, ...Object.values(MENU_FORMATS).flat()]);

export const formatFor = <Table extends ExtensionTable>(table: Table, extension: string) =>
  (Object.keys(table) as (keyof Table & string)[]).find(format => table[format].includes(extension.toLowerCase()));

export const extensionOf = (filename: string) => {
  const dot = filename.lastIndexOf('.');
  return dot < 0 ? '' : filename.slice(dot + 1);
};

export const fileTypeForExtension = (extension: string) =>
  formatFor(MENU_FORMATS, extension) ?? formatFor(OFF_MENU_FORMATS, extension);

export const menuExtensionFor = (extension: string): MenuExtension | undefined => {
  const format = formatFor(MENU_FORMATS, extension);
  return format && MENU_FORMATS[format][0];
};

export const joinFilename = (base: string, extension: string) => (extension ? `${base}.${extension}` : base);

const endsWithExtension = (label: string, extension: string) =>
  extension !== '' && label.toLowerCase().endsWith(`.${extension.toLowerCase()}`);

const menuExtensionIn = (label: string) => (menuExtensionFor(extensionOf(label)) ? extensionOf(label) : '');

// A written file splits only at a menu extension, so other dots stay in its name. An uploaded file's is fixed.
export const splitFilename = (label: string, fixedExtension?: string) => {
  const extension = fixedExtension ?? menuExtensionIn(label);
  const base = endsWithExtension(label, extension) ? label.slice(0, -extension.length - 1) : label;
  return { base, extension };
};

// A blank name takes the upload's whole name; a typed name takes only its extension.
export const nameAfterUpload = (base: string, uploadedName: string) => {
  const typedName = base.trim();
  if (!typedName) return uploadedName;
  const extension = extensionOf(uploadedName);
  return endsWithExtension(typedName, extension) ? typedName : joinFilename(typedName, extension);
};

export const defaultExtension = (kind: 'song' | 'speech'): MenuExtension => (kind === 'speech' ? 'md' : 'chordmark');
