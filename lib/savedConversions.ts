// Slow conversions (LilyPond to SVG or MIDI, MuseScore or MIDI to MusicXML) are stored as blobs named by a hash of
// their source. A version imported again with an identical file reuses the blob; a changed file converts afresh.
import { createHash } from 'crypto';
import { BlobNotFoundError, head, put } from '@vercel/blob';
import { conversionFolder, conversionUrlKey, type ConversionKind } from './conversionKinds';
import { convertFileToMusicXml, convertLilypondToMidi, convertLilypondToSvgs } from './lilypondServerClient';
import { detectFileType } from './lyricsExtractor';
import { getVersionById, mergeVersionRenderedContent, type SongVersionRecord } from './songsRepository';

type Source = { bytes: Buffer; filename: string };

type Converter = {
  extension: string;
  contentType: string;
  readSource: (version: SongVersionRecord) => Promise<Source | null>;
  convert: (source: Source) => Promise<string>;
};

const MUSICXML_SOURCE_EXTENSIONS = ['.mscz', '.mid', '.midi'];

const filenameOf = (blobUrl: string) => new URL(blobUrl).pathname.split('/').pop() ?? '';

const fetchBytes = async (url: string): Promise<Buffer> => {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Failed to fetch ${url}: ${response.status}`);
  return Buffer.from(await response.arrayBuffer());
};

const lilypondSource = (text: string, filename: string): Source | null =>
  detectFileType(filename, text) === 'lilypond' ? { bytes: Buffer.from(text, 'utf-8'), filename } : null;

const readLilypondBlob = async (blobUrl: string): Promise<Source | null> => {
  const filename = filenameOf(blobUrl);
  if (!/\.(ly|lilypond)$/i.test(filename)) return null;
  return lilypondSource((await fetchBytes(blobUrl)).toString('utf-8'), filename);
};

const readLilypond = async (version: SongVersionRecord): Promise<Source | null> =>
  (version.content ? lilypondSource(version.content, version.label) : null)
  ?? (version.blobUrl ? readLilypondBlob(version.blobUrl) : null);

const readMusicXmlSource = async (version: SongVersionRecord): Promise<Source | null> => {
  const filename = version.blobUrl ? filenameOf(version.blobUrl) : '';
  if (!version.blobUrl || !MUSICXML_SOURCE_EXTENSIONS.some(extension => filename.toLowerCase().endsWith(extension))) return null;
  return { bytes: await fetchBytes(version.blobUrl), filename };
};

const jsonOfNonEmpty = (outputs: string[]) => {
  if (outputs.length === 0) throw new Error('LilyPond produced no output');
  return JSON.stringify(outputs);
};

const converters: Record<ConversionKind, Converter> = {
  lilypondSvg: {
    extension: 'json',
    contentType: 'application/json',
    readSource: readLilypond,
    convert: async ({ bytes }) => jsonOfNonEmpty(await convertLilypondToSvgs(bytes.toString('utf-8'))),
  },
  lilypondMidi: {
    extension: 'json',
    contentType: 'application/json',
    readSource: readLilypond,
    convert: async ({ bytes }) => jsonOfNonEmpty(await convertLilypondToMidi(bytes.toString('utf-8'))),
  },
  musicXml: {
    extension: 'musicxml',
    contentType: 'application/xml',
    readSource: readMusicXmlSource,
    convert: ({ bytes, filename }) => convertFileToMusicXml(new Blob([new Uint8Array(bytes)]), filename),
  },
};

const findBlob = async (pathname: string): Promise<string | null> => {
  try {
    return (await head(pathname)).url;
  } catch (error) {
    if (error instanceof BlobNotFoundError) return null;
    throw error;
  }
};

const convertToBlob = async (kind: ConversionKind, source: Source, pathname: string): Promise<string> => {
  const { convert, contentType } = converters[kind];
  const converted = await convert(source);
  const blob = await put(pathname, converted, { access: 'public', addRandomSuffix: false, allowOverwrite: true, contentType });
  return blob.url;
};

// The URL of the version's conversion, converting it now unless that was already done for this version or for
// another with the same source. Null if the version has nothing that converts to this kind.
export const getOrCreateConversion = async (versionId: string, kind: ConversionKind): Promise<string | null> => {
  const version = await getVersionById(versionId);
  if (!version) throw new Error(`Version ${versionId} not found`);

  const savedUrl = version.renderedContent?.[conversionUrlKey(kind)];
  if (savedUrl) return savedUrl;

  const source = await converters[kind].readSource(version);
  if (!source) return null;

  const sourceHash = createHash('sha256').update(source.bytes).digest('hex');
  const pathname = `${conversionFolder(kind)}/${sourceHash}.${converters[kind].extension}`;
  const url = await findBlob(pathname) ?? await convertToBlob(kind, source, pathname);

  await mergeVersionRenderedContent(versionId, { [conversionUrlKey(kind)]: url });
  return url;
};

// For running in the background after a version is created: never throws, and does nothing for other file types
export const processVersionLilypondIfNeeded = async (versionId: string): Promise<void> => {
  try {
    await getOrCreateConversion(versionId, 'lilypondSvg');
  } catch (err) {
    console.error('[savedConversions] Error rendering lilypond for version:', versionId, err);
  }
};
