import { promises as fs } from 'fs';
import path from 'path';
import { listSongsWithVersionsPaginated } from '@/lib/songsRepository';
import { listPrograms } from '@/lib/programsRepository';
import HomePage from "./HomePage";

// Render per request so new songs and programs appear without a redeploy.
export const dynamic = 'force-dynamic';

export default async function Home() {
  const [{ songs }, programs, homeContent, aboutContent] = await Promise.all([
    listSongsWithVersionsPaginated({ limit: 6 }),
    listPrograms(),
    fs.readFile(path.join(process.cwd(), 'public', 'home.md'), 'utf-8').catch(() => ''),
    fs.readFile(path.join(process.cwd(), 'public', 'about.md'), 'utf-8').catch(() => ''),
  ]);
  return <HomePage initialSongs={songs} initialPrograms={programs} homeContent={homeContent} aboutContent={aboutContent} />;
}