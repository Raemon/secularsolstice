// Browser-side client for the LilyPond conversion server (lilypond-server/)
import { fetchJson, sendJson } from './fetchJson';

let serverUrlLookup: Promise<string | undefined> | null = null;

// Falls back to /api/config because Turbopack can serve a stale NEXT_PUBLIC_ env var
const lookUpServerUrl = async (): Promise<string | undefined> => {
  if (process.env.NEXT_PUBLIC_LILYPOND_SERVER_URL) return process.env.NEXT_PUBLIC_LILYPOND_SERVER_URL;
  const config = await fetchJson<{ lilypondServerUrl?: string }>('/api/config').catch(() => null);
  return config?.lilypondServerUrl;
};

const forgetFailedLookup = (url: string | undefined) => {
  if (!url) serverUrlLookup = null;
  return url;
};

export const getLilypondServerUrl = () => (serverUrlLookup ??= lookUpServerUrl().then(forgetFailedLookup));

const convertLilypond = async <T,>(path: '/convert' | '/convert-midi', content: string): Promise<T> => {
  const url = await getLilypondServerUrl();
  if (!url) throw new Error('No LilyPond server configured');
  return sendJson<T>(`${url}${path}`, 'POST', { content });
};

const base64ToArrayBuffer = (base64: string) => Uint8Array.from(atob(base64), char => char.charCodeAt(0)).buffer;

// One SVG per page
export const convertLilypondToSvgs = async (content: string): Promise<string[]> =>
  (await convertLilypond<{ svgs?: string[] }>('/convert', content)).svgs ?? [];

// One MIDI file per score, in score order
export const convertLilypondToMidi = async (content: string): Promise<ArrayBuffer[]> =>
  (await convertLilypond<{ midis: string[] }>('/convert-midi', content)).midis.map(base64ToArrayBuffer);
