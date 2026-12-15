import { useEffect, useRef, useState } from 'react';
import { fetchJson, sendJson } from '@/lib/fetchJson';
import type { SavedConversionKey } from '@/lib/songsRepository';

const conversionsThisSession = new Map<string, Promise<unknown>>();

const savedConversionUrl = (versionId: string) => `/api/songs/versions/${versionId}/rendered-content`;

const loadSaved = async <T,>(versionId: string, key: SavedConversionKey): Promise<T | null> => {
  try {
    const { value } = await fetchJson<{ value: string | null }>(`${savedConversionUrl(versionId)}?key=${key}`);
    return JSON.parse(value ?? 'null');
  } catch {
    return null;
  }
};

const save = (versionId: string, key: SavedConversionKey, value: unknown) =>
  sendJson(savedConversionUrl(versionId), 'PATCH', { renderedContent: { [key]: JSON.stringify(value) } })
    .catch(err => console.error(`Failed to save ${key} conversion:`, err));

const isEmpty = (value: unknown) => Array.isArray(value) && value.length === 0;

const convertAndSave = async <T,>(versionId: string, key: SavedConversionKey, convert: () => Promise<T>): Promise<T> => {
  const saved = await loadSaved<T>(versionId, key);
  if (saved !== null) return saved;
  const converted = await convert();
  if (!isEmpty(converted)) void save(versionId, key, converted);
  return converted;
};

const isSavedVersion = (versionId?: string): versionId is string => Boolean(versionId) && versionId !== 'new';

// Converts a version's source (its content or blob URL) at most once: the result is saved on the version for next time
export const convertOnce = <T,>(versionId: string | undefined, key: SavedConversionKey, source: string, convert: () => Promise<T>): Promise<T> => {
  if (!isSavedVersion(versionId)) return convert();

  const sessionKey = `${versionId}:${key}:${source}`;
  const conversion = conversionsThisSession.get(sessionKey) ?? convertAndSave(versionId, key, convert);
  conversionsThisSession.set(sessionKey, conversion);
  const forget = () => conversionsThisSession.delete(sessionKey);
  conversion.then(value => isEmpty(value) && forget(), forget);
  return conversion as Promise<T>;
};

type Conversion<T> = { value: T | null; error: string | null; isConverting: boolean };

// Runs convert whenever source changes (and not at all while it is null), dropping results that arrive too late
export const useConversion = <T,>(source: string | null, convert: () => Promise<T>): Conversion<T> => {
  const [conversion, setConversion] = useState<Conversion<T>>({ value: null, error: null, isConverting: false });
  const convertRef = useRef(convert);

  useEffect(() => {
    convertRef.current = convert;
  });

  useEffect(() => {
    if (source === null) return;
    let cancelled = false;
    const finish = (result: Pick<Conversion<T>, 'value' | 'error'>) => {
      if (!cancelled) setConversion({ ...result, isConverting: false });
    };

    setConversion({ value: null, error: null, isConverting: true });
    convertRef.current()
      .then(value => finish({ value, error: null }))
      .catch(err => finish({ value: null, error: err instanceof Error ? err.message : 'Conversion failed' }));

    return () => { cancelled = true; };
  }, [source]);

  return conversion;
};
