// Client for the LilyPond conversion server (lilypond-server/), usable in the browser and on our own server
import { fetchJson, sendJson } from './fetchJson';

let serverUrlLookup: Promise<string | undefined> | null = null;

// The browser falls back to /api/config because Turbopack can serve a stale NEXT_PUBLIC_ env var
const lookUpServerUrl = async (): Promise<string | undefined> => {
  const configured = process.env.LILYPOND_SERVER_URL || process.env.NEXT_PUBLIC_LILYPOND_SERVER_URL;
  if (configured || typeof window === 'undefined') return configured;
  const config = await fetchJson<{ lilypondServerUrl?: string }>('/api/config');
  return config.lilypondServerUrl || undefined;
};

const retryLookupNextTime = () => {
  serverUrlLookup = null;
  return undefined;
};

export const getLilypondServerUrl = () => (serverUrlLookup ??= lookUpServerUrl().catch(retryLookupNextTime));

const convertLilypond = async <T,>(path: '/convert' | '/convert-midi', content: string): Promise<T> => {
  const url = await getLilypondServerUrl();
  if (!url) throw new Error('No LilyPond server configured');
  return sendJson<T>(`${url}${path}`, 'POST', { content });
};

export const base64ToArrayBuffer = (base64: string) => Uint8Array.from(atob(base64), char => char.charCodeAt(0)).buffer;

// One SVG per page
export const convertLilypondToSvgs = async (content: string): Promise<string[]> =>
  (await convertLilypond<{ svgs?: string[] }>('/convert', content)).svgs ?? [];

// One base64 MIDI file per score, in score order
export const convertLilypondToMidi = async (content: string): Promise<string[]> =>
  (await convertLilypond<{ midis: string[] }>('/convert-midi', content)).midis;

const conversionError = async (response: Response) => {
  const text = await response.text();
  try {
    const { error, details } = JSON.parse(text) ?? {};
    return new Error(error || details || `Conversion failed: ${response.status}`);
  } catch {
    return new Error(text || `Conversion failed: ${response.status}`);
  }
};

// The server's MuseScore converts .mscz and MIDI files; without a server, the browser has /api/convert for .mscz
export const convertFileToMusicXml = async (file: Blob, filename: string): Promise<string> => {
  const serverUrl = await getLilypondServerUrl();
  if (!serverUrl && typeof window === 'undefined') throw new Error('No LilyPond server configured');
  const formData = new FormData();
  formData.append('file', file, filename);

  const response = await fetch(serverUrl ? `${serverUrl}/convert-mscz` : '/api/convert', { method: 'POST', body: formData });
  if (!response.ok) throw await conversionError(response);
  return response.text();
};

export const convertUrlToMusicXml = async (fileUrl: string, filename: string): Promise<string> =>
  convertFileToMusicXml(await (await fetch(fileUrl)).blob(), filename);
