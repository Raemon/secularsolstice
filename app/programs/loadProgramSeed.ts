import { cache } from 'react';
import { listPrograms } from '@/lib/programsRepository';
import { getVersionsByIds, listVersionOptionsByIds } from '@/lib/songsRepository';
import { byId, collectVersionIds } from './programTree';
import type { Program, VersionOption } from './types';
import type { FullVersion } from './ProgramDataProvider';

// Server-only: data a program page needs for its first paint.

export const listProgramsForRequest = cache(async () => (await listPrograms()) as Program[]);

// Failures resolve to null so the client falls back to fetching the data itself.
const orNull = <T,>(promise: Promise<T>) => promise.catch((err) => {
  console.error('Failed to load program seed:', err);
  return null;
});

const loadFullVersions = async (ids: string[]) => {
  const found = byId(await getVersionsByIds(ids));
  return Object.fromEntries(ids.map((id) => [id, (found[id] as FullVersion | undefined) ?? null]));
};

// Promises, not awaited: the shell streams first and these follow in the same response.
export const startProgramSeed = (programId: string) => {
  const versionIds = listProgramsForRequest().then((programs) => collectVersionIds(programId, byId(programs)));
  return {
    versionOptions: orNull(versionIds.then((ids) => listVersionOptionsByIds(ids) as Promise<VersionOption[]>)),
    fullVersions: orNull(versionIds.then(loadFullVersions)),
  };
};

export type ProgramSeedData = ReturnType<typeof startProgramSeed>;
