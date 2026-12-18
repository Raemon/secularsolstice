import { listSongsWithVersionsPaginated } from '@/lib/songsRepository';
import { getSessionUserFromCookies } from '@/lib/session';
import { SongsProvider } from '@/app/songs/SongsContext';
import SongsBrowserShell from '@/app/songs/SongsBrowserShell';

// SSR seed must be per-request, not baked at build time.
export const dynamic = 'force-dynamic';

// Persistent layout for the song browser: the list is seeded once into
// SongsProvider and stays mounted; only the detail slot re-renders on
// navigation. print/slides live outside (browse) to avoid this shell.
export default async function SongsBrowseLayout({ children }: { children: React.ReactNode }) {
  const { songs } = await listSongsWithVersionsPaginated({ limit: 50, includeArchived: true, viewer: await getSessionUserFromCookies() });
  return (
    <SongsProvider initialSongs={songs}>
      <SongsBrowserShell>{children}</SongsBrowserShell>
    </SongsProvider>
  );
}
