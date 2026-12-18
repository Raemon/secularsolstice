import { promises as fs } from 'fs';
import { after } from 'next/server';
import path from 'path';
import { listSongsWithVersionsPaginated } from '@/lib/songsRepository';
import { listPrograms } from '@/lib/programsRepository';
import { getSolsticeEvents } from '@/lib/solsticeEvents';
import { orNull } from '@/lib/asyncUtils';
import HomePage from "./HomePage";

// Render per request so new songs and programs appear without a redeploy.
export const dynamic = 'force-dynamic';

const SOLSTICE_EVENTS_TIMEOUT_MS = 1000;

// A cold cache must not hold the page for LessWrong; the browser fetches instead.
const solsticeEventsIfReadyInTime = () => {
  const events = orNull(getSolsticeEvents(), 'solstice events');
  const timeout = new Promise<null>((resolve) => setTimeout(() => resolve(null), SOLSTICE_EVENTS_TIMEOUT_MS));
  // Without this a serverless function is frozen once the page is sent, before a slow fetch has filled the cache.
  after(() => events);
  return Promise.race([events, timeout]);
};

export default async function Home() {
  const [{ songs }, programs, homeContent, aboutContent, solsticeEvents] = await Promise.all([
    // Archived ones come along, hidden behind the lists' "Show Archived"
    listSongsWithVersionsPaginated({ limit: 12, includeArchived: true }),
    listPrograms({ includeArchived: true }),
    fs.readFile(path.join(process.cwd(), 'public', 'home.md'), 'utf-8').catch(() => ''),
    fs.readFile(path.join(process.cwd(), 'public', 'about.md'), 'utf-8').catch(() => ''),
    solsticeEventsIfReadyInTime(),
  ]);
  return <HomePage initialSongs={songs} initialPrograms={programs} initialSolsticeEvents={solsticeEvents} homeContent={homeContent} aboutContent={aboutContent} />;
}