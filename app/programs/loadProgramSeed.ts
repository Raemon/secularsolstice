import { cache } from 'react';
import { listProgramsForViewer } from '@/lib/programsRepository';
import { getSessionUserFromCookies } from '@/lib/session';
import { getVersionsByIds, listVersionOptionsByIds } from '@/lib/songsRepository';
import { orNull } from '@/lib/asyncUtils';
import { byId, collectVersionIds } from './programTree';
import type { Program, VersionOption } from './types';
import type { FullVersion } from './ProgramDataProvider';

// Server-only: data a program page needs for its first paint.

const listProgramsWith = async (openProgramId?: string) =>
  (await listProgramsForViewer({ includeArchived: true, viewer: await getSessionUserFromCookies(), openProgramId })) as Program[];

export const listProgramsForRequest = cache(() => listProgramsWith());

// The /programs layout that loads the list can't see which program is open, so a program missing from it
// (someone else's draft, opened by its link) is loaded here with its subprograms.
const listUnlistedOpenPrograms = async (programId: string) => {
  const listed = byId(await listProgramsForRequest());
  return listed[programId] ? [] : (await listProgramsWith(programId)).filter((p) => !listed[p.id]);
};

const loadFullVersions = async (ids: string[]) => {
  const found = byId(await getVersionsByIds(ids));
  return Object.fromEntries(ids.map((id) => [id, (found[id] as FullVersion | undefined) ?? null]));
};

// Promises, not awaited: the shell streams first and these follow in the same response.
export const startProgramSeed = (programId: string) => {
  const unlisted = listUnlistedOpenPrograms(programId);
  const versionIds = Promise.all([listProgramsForRequest(), unlisted]).then(([listed, extra]) => collectVersionIds(programId, byId([...listed, ...extra])));
  return {
    unlistedPrograms: orNull(unlisted, 'program seed'),
    versionOptions: orNull(versionIds.then((ids) => listVersionOptionsByIds(ids) as Promise<VersionOption[]>), 'program seed'),
    fullVersions: orNull(versionIds.then(loadFullVersions), 'program seed'),
  };
};

export type ProgramSeedData = ReturnType<typeof startProgramSeed>;
