// Browser-side access to the LilyPond conversion server (lilypond-server/)

// Fetched from /api/config rather than only read from the env, which avoids Turbopack env var caching issues
export const getLilypondServerUrl = async (): Promise<string | undefined> => {
  if (process.env.NEXT_PUBLIC_LILYPOND_SERVER_URL) return process.env.NEXT_PUBLIC_LILYPOND_SERVER_URL;
  try {
    const configRes = await fetch('/api/config');
    if (configRes.ok) return (await configRes.json()).lilypondServerUrl;
  } catch (e) {
    console.warn('Failed to fetch config:', e);
  }
  return undefined;
};

const base64ToArrayBuffer = (base64: string): ArrayBuffer => {
  const bytes = Uint8Array.from(atob(base64), char => char.charCodeAt(0));
  return bytes.buffer;
};

// One MIDI file per score in the LilyPond source, in order
export const convertLilypondToMidi = async (content: string): Promise<ArrayBuffer[]> => {
  const serverUrl = await getLilypondServerUrl();
  if (!serverUrl) throw new Error('No LilyPond server configured');
  const response = await fetch(`${serverUrl}/convert-midi`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ content }),
  });
  const data = await response.json().catch(() => null);
  if (!response.ok) throw new Error(data?.error || `MIDI conversion failed (${response.status})`);
  return (data.midis as string[]).map(base64ToArrayBuffer);
};
