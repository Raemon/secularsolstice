'use client';

import { createContext, use, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { fetchJson, sendJson } from '@/lib/fetchJson';
import type { Program, VersionOption } from './types';
import type { SongVersion } from '../songs/types';
import { byId, collectProgramIds } from './programTree';

// Program data shared by every /programs view; lives in the layout so it survives navigation.

export type FullVersion = SongVersion & { songTitle: string; tags?: string[] };
type ProgramStructure = Pick<Program, 'elementIds' | 'programIds'>;
export type FullVersionCache = Record<string, FullVersion | null>;

const FOCUS_REVALIDATE_MIN_MS = 10_000;
const VIEWS = new Set(['script', 'slides', 'program', 'feedback', 'results']);

const sameIds = (a: string[], b: string[]) => a.length === b.length && a.every((id, i) => id === b[i]);

const withProgram = (programs: Program[], program: Program) =>
  programs.some((p) => p.id === program.id) ? programs.map((p) => (p.id === program.id ? program : p)) : [...programs, program];

const songInfoChanged = (version: FullVersion | null, option?: VersionOption): option is VersionOption =>
  !!version && !!option && (version.songTitle !== option.songTitle || version.tags?.join() !== option.tags.join());

// Song titles and tags can change after a version was cached. Unchanged caches keep their identity.
const withFreshSongInfo = (cache: FullVersionCache, options: VersionOption[]): FullVersionCache => {
  const optionMap = byId(options);
  const stale = Object.entries(cache).filter(([id, version]) => songInfoChanged(version, optionMap[id]));
  if (!stale.length) return cache;
  return { ...cache, ...Object.fromEntries(stale.map(([id, version]) => [id, { ...version!, songTitle: optionMap[id].songTitle, tags: optionMap[id].tags }])) };
};

// A response may only commit if no newer refresh or local write started after it.
const useNewestWins = () => {
  const newest = useRef(0);
  return useCallback(() => {
    const mine = ++newest.current;
    return () => mine === newest.current;
  }, []);
};

// Program and view, but not which song is open: opening songs shouldn't refetch.
const useCurrentView = () => {
  const [, , programId, subpage] = usePathname().split('/');
  return VIEWS.has(subpage) ? `${programId}/${subpage}` : programId;
};

const useRevalidateOnFocus = (revalidate: () => void) => {
  useEffect(() => {
    let last = Date.now();
    const onFocus = () => {
      if (document.visibilityState !== 'visible' || Date.now() - last < FOCUS_REVALIDATE_MIN_MS) return;
      last = Date.now();
      revalidate();
    };
    document.addEventListener('visibilitychange', onFocus);
    window.addEventListener('focus', onFocus);
    return () => {
      document.removeEventListener('visibilitychange', onFocus);
      window.removeEventListener('focus', onFocus);
    };
  }, [revalidate]);
};

const useProgramsState = (initialPrograms: Program[]) => {
  const [programs, setPrograms] = useState(initialPrograms);
  const programsRef = useRef(initialPrograms);
  const saveQueue = useRef<Record<string, Promise<unknown>>>({});
  const localWriteCount = useRef(0);
  const startProgramsChange = useNewestWins();

  const commit = useCallback((next: Program[]) => {
    programsRef.current = next;
    setPrograms(next);
  }, []);

  const cacheProgram = useCallback((program: Program) => {
    localWriteCount.current++;
    startProgramsChange();
    commit(withProgram(programsRef.current, program));
  }, [startProgramsChange, commit]);

  // A response overtaken by a local save is retried, so server-side changes (e.g. the assistant's) still land.
  const refreshPrograms = useCallback(async () => {
    for (let attempt = 0; attempt < 3; attempt++) {
      await Promise.allSettled(Object.values(saveQueue.current));
      const isNewest = startProgramsChange();
      const writesBefore = localWriteCount.current;
      const data = await fetchJson<{ programs: Program[] }>('/api/programs').catch((err) => console.error('Failed to load programs:', err));
      if (data && isNewest()) return commit(data.programs);
      if (!data || localWriteCount.current === writesBefore) return;
    }
  }, [startProgramsChange, commit]);

  // Saves to one program run one at a time, each computed from the previous save's result.
  const enqueueSave = useCallback(<T,>(programId: string, save: () => Promise<T>): Promise<T> => {
    localWriteCount.current++;
    startProgramsChange();
    const queued = (saveQueue.current[programId] ?? Promise.resolve()).catch(() => undefined).then(save);
    saveQueue.current[programId] = queued;
    return queued;
  }, [startProgramsChange]);

  const sendPatch = useCallback(async (programId: string, body: Partial<Program>) => {
    const { program } = await sendJson<{ program: Program }>(`/api/programs/${programId}`, 'PATCH', body);
    cacheProgram(program);
    return program;
  }, [cacheProgram]);

  const patchProgram = useCallback((programId: string, body: Partial<Program>) =>
    enqueueSave(programId, () => sendPatch(programId, body)), [enqueueSave, sendPatch]);

  const saveProgramStructure = useCallback((programId: string, update: (saved: Program) => ProgramStructure) =>
    enqueueSave(programId, async () => {
      const saved = programsRef.current.find((p) => p.id === programId);
      if (!saved) throw new Error(`Program ${programId} not found`);
      const next = update(saved);
      const unchanged = sameIds(next.elementIds, saved.elementIds) && sameIds(next.programIds, saved.programIds);
      return unchanged ? saved : sendPatch(programId, next);
    }), [enqueueSave, sendPatch]);

  const replaceVersionInPrograms = useCallback((rootProgramId: string, oldId: string, newId: string) =>
    Promise.all(collectProgramIds(rootProgramId, byId(programsRef.current)).map((id) =>
      saveProgramStructure(id, (saved) => ({ programIds: saved.programIds, elementIds: saved.elementIds.map((v) => (v === oldId ? newId : v)) })),
    )), [saveProgramStructure]);

  return useMemo(
    () => ({ programs, cacheProgram, refreshPrograms, patchProgram, saveProgramStructure, replaceVersionInPrograms }),
    [programs, cacheProgram, refreshPrograms, patchProgram, saveProgramStructure, replaceVersionInPrograms],
  );
};

const useVersionsState = () => {
  const [versions, setVersions] = useState<VersionOption[] | null>(null);
  const [versionsError, setVersionsError] = useState<string | null>(null);
  const [fullVersions, setFullVersions] = useState<FullVersionCache>({});
  const fullVersionRequests = useRef<Record<string, Promise<void>>>({});
  const startVersionsChange = useNewestWins();

  const refreshVersions = useCallback(async () => {
    const isNewest = startVersionsChange();
    try {
      const data = await fetchJson<{ versions: VersionOption[] }>('/api/song-versions');
      if (!isNewest()) return;
      setVersions(data.versions);
      setVersionsError(null);
      setFullVersions((cache) => withFreshSongInfo(cache, data.versions));
    } catch (err) {
      console.error('Failed to load song versions:', err);
      if (isNewest()) setVersionsError(err instanceof Error ? err.message : 'Failed to load song versions');
    }
  }, [startVersionsChange]);

  const addVersions = useCallback((added: VersionOption[]) => {
    startVersionsChange();
    setVersions((prev) => [...(prev ?? []).filter((v) => !added.some((a) => a.id === v.id)), ...added]);
  }, [startVersionsChange]);

  // Ids the batch doesn't return (archived) are cached as null, so they count as loaded.
  const fetchFullVersions = useCallback(async (ids: string[]) => {
    const { versions: found } = await sendJson<{ versions: Record<string, FullVersion> }>('/api/songs/versions/batch', 'POST', { versionIds: ids });
    setFullVersions((cache) => ({ ...cache, ...Object.fromEntries(ids.map((id) => [id, found[id] ?? null])) }));
  }, []);

  // A server-streamed seed stands in for the batch request; if the seed failed, fetch after all.
  const seedFullVersions = useCallback((ids: string[], seed: Promise<FullVersionCache | null>) => {
    const missing = ids.filter((id) => !fullVersionRequests.current[id]);
    // Promise.resolve: promises streamed from the server are thenables whose then() returns nothing.
    const request = Promise.resolve(seed).then((found) => (found ? setFullVersions((cache) => ({ ...found, ...cache })) : fetchFullVersions(missing)));
    missing.forEach((id) => { fullVersionRequests.current[id] = request; });
  }, [fetchFullVersions]);

  const loadFullVersions = useCallback(async (ids: string[]) => {
    const missing = ids.filter((id) => !fullVersionRequests.current[id]);
    if (missing.length) {
      const request = fetchFullVersions(missing);
      missing.forEach((id) => { fullVersionRequests.current[id] = request; });
      request.catch(() => missing.forEach((id) => { delete fullVersionRequests.current[id]; }));
    }
    await Promise.all(ids.map((id) => fullVersionRequests.current[id]));
  }, [fetchFullVersions]);

  const shownError = versions ? null : versionsError;
  return useMemo(
    () => ({ versions, versionsError: shownError, fullVersions, refreshVersions, addVersions, loadFullVersions, seedFullVersions }),
    [versions, shownError, fullVersions, refreshVersions, addVersions, loadFullVersions, seedFullVersions],
  );
};

const useProgramDataValue = (initialPrograms: Program[]) => {
  const programsState = useProgramsState(initialPrograms);
  const versionsState = useVersionsState();
  const { programs, refreshPrograms } = programsState;
  const { versions, refreshVersions } = versionsState;

  const refreshAll = useCallback(() => {
    void refreshPrograms();
    void refreshVersions();
  }, [refreshPrograms, refreshVersions]);

  const view = useCurrentView();
  useEffect(refreshAll, [view, refreshAll]);
  useRevalidateOnFocus(refreshAll);

  const programMap = useMemo(() => byId(programs), [programs]);
  const versionMap = useMemo(() => byId(versions ?? []), [versions]);

  return useMemo(
    () => ({ ...programsState, ...versionsState, programMap, versionMap, refreshAll }),
    [programsState, versionsState, programMap, versionMap, refreshAll],
  );
};

type ProgramDataContextValue = ReturnType<typeof useProgramDataValue>;

export const ProgramDataContext = createContext<ProgramDataContextValue | null>(null);

export const ProgramDataProvider = ({ initialPrograms, children }: { initialPrograms: Promise<Program[]>; children: ReactNode }) => {
  const value = useProgramDataValue(use(initialPrograms));
  return <ProgramDataContext.Provider value={value}>{children}</ProgramDataContext.Provider>;
};

export const useProgramData = () => {
  const context = useContext(ProgramDataContext);
  if (!context) throw new Error('useProgramData must be used inside ProgramDataProvider');
  return context;
};

// A program created since the page loaded (e.g. via New Program) triggers one refresh.
export const useProgram = (programId: string | null) => {
  const { programMap, refreshPrograms } = useProgramData();
  const program = programId ? programMap[programId] ?? null : null;
  const isMissing = !!programId && !program;
  useEffect(() => {
    if (isMissing) void refreshPrograms();
  }, [isMissing, refreshPrograms]);
  return program;
};
