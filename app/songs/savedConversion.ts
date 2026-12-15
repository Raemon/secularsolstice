import { sendJson } from '@/lib/fetchJson';
import type { RenderedContent } from './types';

// Keep in step with the keys updateVersion clears when a version's content or blob changes
type ConversionKey = 'lilypond' | 'lilypondMidi' | 'musicXml';

type ConvertedVersion = { id?: string; renderedContent?: RenderedContent | null };

const conversionsThisSession = new Map<string, Promise<unknown>>();

const readSaved = <T,>(version: ConvertedVersion, key: ConversionKey): T | null => {
  try {
    return JSON.parse(version.renderedContent?.[key] ?? 'null');
  } catch {
    return null;
  }
};

const isEmpty = (value: unknown) => Array.isArray(value) && value.length === 0;

const save = <T,>(versionId: string, key: ConversionKey, value: T): T => {
  if (isEmpty(value)) return value;
  sendJson(`/api/songs/versions/${versionId}/rendered-content`, 'PATCH', { renderedContent: { [key]: JSON.stringify(value) } })
    .catch(err => console.error(`Failed to save ${key} conversion:`, err));
  return value;
};

// Converts a version's source (its content or blob URL) at most once: the result is saved on the version for next time
export const convertOnce = <T,>(version: ConvertedVersion, key: ConversionKey, source: string, convert: () => Promise<T>): Promise<T> => {
  const saved = readSaved<T>(version, key);
  if (saved !== null) return Promise.resolve(saved);

  const versionId = version.id;
  if (!versionId || versionId === 'new') return convert();

  const sessionKey = `${versionId}:${key}:${source}`;
  const conversion = conversionsThisSession.get(sessionKey) ?? convert().then(value => save(versionId, key, value));
  conversionsThisSession.set(sessionKey, conversion);
  conversion.catch(() => conversionsThisSession.delete(sessionKey));
  return conversion as Promise<T>;
};
