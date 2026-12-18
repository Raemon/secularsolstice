'use client';

import { createContext, use, useContext, useMemo, type ReactNode } from 'react';
import { ProgramDataContext, useProgramData, type FullVersionCache } from './ProgramDataProvider';
import { usePathname } from 'next/navigation';
import { byId } from './programTree';
import { parseProgramPath } from './programPaths';
import type { Program, VersionOption } from './types';

type ProgramSeedProps = {
  programId: string;
  unlistedPrograms: Promise<Program[] | null>;
  versionOptions: Promise<VersionOption[] | null>;
  fullVersions: Promise<FullVersionCache | null>;
  children: ReactNode;
};

const ProgramSeedContext = createContext<{ programId: string; fullVersions: Promise<FullVersionCache | null> } | null>(null);

// Server-streamed data for one program, so its views paint without waiting on client requests.
export const ProgramSeed = ({ programId, unlistedPrograms, versionOptions, fullVersions, children }: ProgramSeedProps) => {
  const store = useProgramData();
  const seededOptions = store.versions ? null : use(versionOptions);

  // Overrides the store's context: the only way to have titles in the server-rendered HTML.
  const versionMap = useMemo(() => ({ ...byId(seededOptions ?? []), ...store.versionMap }), [seededOptions, store.versionMap]);

  // A program missing from the layout's list (someone else's draft, opened by its link) shows from the seed
  // until the store's refresh brings it. Only while it is the open program, so it isn't kept listed afterwards.
  const isOpen = parseProgramPath(usePathname() ?? '').programId === programId;
  const seededPrograms = isOpen && !store.programMap[programId] ? use(unlistedPrograms) : null;
  const programs = useMemo(() => (seededPrograms?.length ? [...store.programs, ...seededPrograms] : store.programs), [seededPrograms, store.programs]);
  const programMap = useMemo(() => (programs === store.programs ? store.programMap : byId(programs)), [programs, store.programs, store.programMap]);

  const value = useMemo(() => ({ ...store, versionMap, programs, programMap }), [store, versionMap, programs, programMap]);
  const seed = useMemo(() => ({ programId, fullVersions }), [programId, fullVersions]);

  return (
    <ProgramDataContext.Provider value={value}>
      <ProgramSeedContext.Provider value={seed}>
        {children}
      </ProgramSeedContext.Provider>
    </ProgramDataContext.Provider>
  );
};

export const useSeededFullVersions = (programId: string | null) => {
  const seed = useContext(ProgramSeedContext);
  return seed?.programId === programId ? seed.fullVersions : undefined;
};
