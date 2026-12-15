'use client';

import { createContext, use, useContext, useLayoutEffect, useMemo, type ReactNode } from 'react';
import { ProgramDataContext, useProgramData, type FullVersionCache } from './ProgramDataProvider';
import { byId, collectVersionIds } from './programTree';
import type { VersionOption } from './types';

type ProgramSeedProps = {
  programId: string;
  versionOptions: Promise<VersionOption[] | null>;
  fullVersions: Promise<FullVersionCache | null>;
  children: ReactNode;
};

const ProgramSeedContext = createContext<{ programId: string; fullVersions: Promise<FullVersionCache | null> } | null>(null);

// Server-streamed data for one program, so its views paint without waiting on client requests.
export const ProgramSeed = ({ programId, versionOptions, fullVersions, children }: ProgramSeedProps) => {
  const store = useProgramData();
  const seededOptions = use(versionOptions);
  const { programMap, seedFullVersions } = store;

  // Layout effect: runs before the views' own (passive) fetch effects, so they reuse the seed.
  useLayoutEffect(() => {
    seedFullVersions(collectVersionIds(programId, programMap), fullVersions);
  }, [programId, programMap, fullVersions, seedFullVersions]);

  const versionMap = useMemo(() => ({ ...byId(seededOptions ?? []), ...store.versionMap }), [seededOptions, store.versionMap]);
  const value = useMemo(() => ({ ...store, versionMap }), [store, versionMap]);
  const seed = useMemo(() => ({ programId, fullVersions }), [programId, fullVersions]);

  return (
    <ProgramDataContext.Provider value={value}>
      <ProgramSeedContext.Provider value={seed}>
        {children}
      </ProgramSeedContext.Provider>
    </ProgramDataContext.Provider>
  );
};

// For views that show song content: during the first render, wait for the server's copy.
export const useSeededFullVersions = (programId: string, cache: FullVersionCache, isLoaded: boolean) => {
  const seed = useContext(ProgramSeedContext);
  const seeded = !isLoaded && seed?.programId === programId ? use(seed.fullVersions) : null;
  return seeded ? { ...seeded, ...cache } : cache;
};
