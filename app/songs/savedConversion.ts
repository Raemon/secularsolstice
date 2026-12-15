import { useEffect, useRef, useState } from 'react';
import { sendJson } from '@/lib/fetchJson';
import { conversionUrlKey, type ConversionKind } from '@/lib/conversionKinds';
import type { RenderedContent } from './types';

const conversionsThisSession = new Map<string, Promise<unknown>>();

type SavedConversion<T> = {
  versionId: string | undefined;
  kind: ConversionKind;
  /** The version's, which holds the conversion's URL if it has been converted before. */
  renderedContent: RenderedContent | null | undefined;
  read: (response: Response) => Promise<T>;
  /** For versions that aren't saved yet, and for when the server can't convert. */
  convertInBrowser: () => Promise<T>;
};

const isSavedVersion = (versionId?: string): versionId is string => Boolean(versionId) && versionId !== 'new';

const requestConversionUrl = async (versionId: string, kind: ConversionKind) =>
  (await sendJson<{ url: string }>(`/api/songs/versions/${versionId}/conversions`, 'POST', { kind })).url;

const fetchSaved = async <T,>(versionId: string, { kind, renderedContent, read }: SavedConversion<T>): Promise<T> => {
  const response = await fetch(renderedContent?.[conversionUrlKey(kind)] ?? await requestConversionUrl(versionId, kind));
  if (!response.ok) throw new Error(`Failed to load saved ${kind} (${response.status})`);
  return read(response);
};

const convertInBrowserInstead = <T,>({ kind, convertInBrowser }: SavedConversion<T>) => (err: unknown) => {
  console.warn(`No saved ${kind}, converting in the browser:`, err);
  return convertInBrowser();
};

// A version's conversion, which the server makes once, keeps in blob storage and shares between identical sources
export const loadConversion = <T,>(conversion: SavedConversion<T>): Promise<T> => {
  const { versionId, kind, convertInBrowser } = conversion;
  if (!isSavedVersion(versionId)) return convertInBrowser();

  const sessionKey = `${versionId}:${kind}`;
  const loading = conversionsThisSession.get(sessionKey) ?? fetchSaved(versionId, conversion).catch(convertInBrowserInstead(conversion));
  conversionsThisSession.set(sessionKey, loading);
  loading.catch(() => conversionsThisSession.delete(sessionKey));
  return loading as Promise<T>;
};

export const readJson = <T,>(response: Response) => response.json() as Promise<T>;

export const readText = (response: Response) => response.text();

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
