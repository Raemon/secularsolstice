'use client';

import { createContext, use, useContext, useMemo, type ReactNode } from 'react';
import { ProgramDataContext, useProgramData, type FullVersionCache } from './ProgramDataProvider';
import { byId } from './programTree';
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
  const seededOptions = store.versions ? null : use(versionOptions);

  // Overrides the store's context: the only way to have titles in the server-rendered HTML.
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

export const useSeededFullVersions = (programId: string | null) => {
  const seed = useContext(ProgramSeedContext);
  return seed?.programId === programId ? seed.fullVersions : undefined;
};
