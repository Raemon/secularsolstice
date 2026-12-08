export const getLilypondServerUrl = async (): Promise<string | undefined> => {
  if (process.env.NEXT_PUBLIC_LILYPOND_SERVER_URL) return process.env.NEXT_PUBLIC_LILYPOND_SERVER_URL;
  try {
    const configRes = await fetch('/api/config');
    if (configRes.ok) return (await configRes.json()).lilypondServerUrl ?? undefined;
  } catch (e) {
    console.warn('Failed to fetch config:', e);
  }
  return undefined;
};
