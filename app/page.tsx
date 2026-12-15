import { promises as fs } from 'fs';
import path from 'path';
import { listSongsWithVersionsPaginated } from '@/lib/songsRepository';
import { listPrograms } from '@/lib/programsRepository';
import { getSolsticeEvents } from '@/lib/solsticeEvents';
import HomePage from "./HomePage";

// Render per request so new songs and programs appear without a redeploy.
export const dynamic = 'force-dynamic';

const SOLSTICE_EVENTS_TIMEOUT_MS = 1000;

// The cached list resolves at once. Only a cold cache has to ask LessWrong; if that is slow or fails,
// the page renders without the events and the browser fetches them instead.
const solsticeEventsForRender = () => Promise.race([
  getSolsticeEvents().catch((error) => {
    console.error('Failed to load solstice events for the home page:', error);
    return null;
  }),
  new Promise<null>((resolve) => setTimeout(() => resolve(null), SOLSTICE_EVENTS_TIMEOUT_MS)),
]);

export default async function Home() {
  const [{ songs }, programs, homeContent, aboutContent, solsticeEvents] = await Promise.all([
    listSongsWithVersionsPaginated({ limit: 6 }),
    listPrograms(),
    fs.readFile(path.join(process.cwd(), 'public', 'home.md'), 'utf-8').catch(() => ''),
    fs.readFile(path.join(process.cwd(), 'public', 'about.md'), 'utf-8').catch(() => ''),
    solsticeEventsForRender(),
  ]);
  return <HomePage initialSongs={songs} initialPrograms={programs} initialSolsticeEvents={solsticeEvents} homeContent={homeContent} aboutContent={aboutContent} />;
}