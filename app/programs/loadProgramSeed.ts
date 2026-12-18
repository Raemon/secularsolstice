import { cache } from 'react';
import { listProgramsForViewer } from '@/lib/programsRepository';
import { getSessionUserFromCookies } from '@/lib/session';
import { getVersionsByIds, listVersionOptionsByIds } from '@/lib/songsRepository';
import { orNull } from '@/lib/asyncUtils';
import { byId, collectVersionIds } from './programTree';
import type { Program, VersionOption } from './types';
import type { FullVersion } from './ProgramDataProvider';

// Server-only: data a program page needs for its first paint.

export const listProgramsForRequest = cache(async () => (await listProgramsForViewer({ includeArchived: true, viewer: await getSessionUserFromCookies() })) as Program[]);

const loadFullVersions = async (ids: string[]) => {
  const found = byId(await getVersionsByIds(ids));
  return Object.fromEntries(ids.map((id) => [id, (found[id] as FullVersion | undefined) ?? null]));
};

// Promises, not awaited: the shell streams first and these follow in the same response.
export const startProgramSeed = (programId: string) => {
  const versionIds = listProgramsForRequest().then((programs) => collectVersionIds(programId, byId(programs)));
  return {
    versionOptions: orNull(versionIds.then((ids) => listVersionOptionsByIds(ids) as Promise<VersionOption[]>), 'program seed'),
    fullVersions: orNull(versionIds.then(loadFullVersions), 'program seed'),
  };
};

export type ProgramSeedData = ReturnType<typeof startProgramSeed>;
