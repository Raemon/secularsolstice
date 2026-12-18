import { getSessionUserFromCookies } from '@/lib/session';
import { listSongsTouchedBy } from '@/lib/songsRepository';
import { listPrograms } from '@/lib/programsRepository';
import { ALL_DRAFTS } from '@/lib/drafts';
import ProgramItem from '@/app/programs/ProgramItem';
import SongItem from '@/app/songs/SongItem';
import type { Program } from '@/app/programs/types';
import type { Song } from '@/app/songs/types';

// Depends on who is signed in.
export const dynamic = 'force-dynamic';

const headingClass = 'font-georgia text-white text-3xl mb-3 px-3 sm:px-4';

// The songs and programs the signed-in account created or edited, drafts included.
export default async function MyContentPage() {
  const user = await getSessionUserFromCookies();
  if (!user?.username) {
    return <div className="max-w-3xl mx-auto px-4 pt-8 text-gray-400">Sign in to see the songs and programs you&apos;ve worked on.</div>;
  }
  const [programs, songs] = await Promise.all([listPrograms({ viewer: ALL_DRAFTS, touchedBy: user.username }), listSongsTouchedBy(user.username)]);
  return (
    <div className="max-w-4xl mx-auto pb-16 pt-4 lg:pt-20 flex flex-col gap-12">
      <h1 className="font-georgia text-4xl px-3 sm:px-4">My content</h1>
      <section>
        <h2 className={headingClass}>Programs</h2>
        {programs.length === 0
          ? <p className="px-3 sm:px-4 text-sm text-gray-400">You haven&apos;t created or edited any programs yet.</p>
          : programs.map((program) => <ProgramItem key={program.id} program={program as Program} />)}
      </section>
      <section>
        <h2 className={headingClass}>Songs</h2>
        {songs.length === 0
          ? <p className="px-3 sm:px-4 text-sm text-gray-400">You haven&apos;t created or edited any songs yet.</p>
          : songs.map((song) => <SongItem key={song.id} song={song as Song} maxVersions={3} />)}
      </section>
    </div>
  );
}
