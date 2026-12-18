'use client';

import { createContext, use, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { usePathname } from 'next/navigation';
import { canFetchOwnApi, fetchList, sendJson } from '@/lib/fetchJson';
import type { Program, VersionOption } from './types';
import type { SongVersion } from '../songs/types';
import { byId, collectProgramIds } from './programTree';
import { parseProgramPath } from './programPaths';
import useRevalidateOnFocus from '../hooks/useRevalidateOnFocus';

// Program data shared by every /programs view; lives in the layout so it survives navigation.

export type FullVersion = SongVersion & { songTitle: string; tags?: string[] };
type ProgramStructure = Pick<Program, 'elementIds' | 'programIds'>;
export type FullVersionCache = Record<string, FullVersion | null>;

const sameIds = (a: string[], b: string[]) => a.length === b.length && a.every((id, i) => id === b[i]);

const withProgram = (programs: Program[], program: Program) =>
  programs.some((p) => p.id === program.id) ? programs.map((p) => (p.id === program.id ? program : p)) : [...programs, program];

// Unchanged items keep their identity, so a refresh that changed nothing re-renders nothing.
const keepUnchanged = <T extends { id: string }>(prev: T[], next: T[]): T[] => {
  const old = byId(prev);
  const merged = next.map((item) => (JSON.stringify(old[item.id]) === JSON.stringify(item) ? old[item.id] : item));
  return merged.length === prev.length && merged.every((item, i) => item === prev[i]) ? prev : merged;
};

// Program and view, but not which song is open: opening songs shouldn't refetch.
const useCurrentView = () => {
  const { programId, view } = parseProgramPath(usePathname());
  return `${programId}/${view}`;
};

// A response may only commit if no newer refresh or local write started after it.
const useNewestWins = () => {
  const newest = useRef(0);
  return useCallback(() => {
    const mine = ++newest.current;
    return () => mine === newest.current;
  }, []);
};

type PendingEdit = { programId: string; update: (saved: Program) => ProgramStructure };

const withPendingEdits = (saved: Program[], edits: PendingEdit[]) =>
  edits.reduce((programs, { programId, update }) => programs.map((p) => (p.id === programId ? { ...p, ...update(p) } : p)), saved);

const useProgramsState = (initialPrograms: Program[]) => {
  const [savedPrograms, setPrograms] = useState(initialPrograms);
  // Shown at once on top of the saved copy; removing an edit that failed to save rolls it back.
  const [pendingEdits, setPendingEdits] = useState<PendingEdit[]>([]);
  const programs = useMemo(() => withPendingEdits(savedPrograms, pendingEdits), [savedPrograms, pendingEdits]);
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
      // The open program is asked for by id, so a draft opened by its link is included.
      const { programId } = parseProgramPath(window.location.pathname);
      const query = new URLSearchParams({ includeArchived: '1', ...(programId && { programId }) });
      const data = await fetchList<Program>(`/api/programs?${query}`, 'programs').catch((err) => console.error('Failed to load programs:', err));
      if (data && isNewest()) return commit(keepUnchanged(programsRef.current, data));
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

  const saveProgramStructure = useCallback((programId: string, update: (saved: Program) => ProgramStructure) => {
    const edit = { programId, update };
    setPendingEdits((edits) => [...edits, edit]);
    return enqueueSave(programId, async () => {
      try {
        const saved = programsRef.current.find((p) => p.id === programId);
        if (!saved) throw new Error(`Program ${programId} not found`);
        const next = update(saved);
        const unchanged = sameIds(next.elementIds, saved.elementIds) && sameIds(next.programIds, saved.programIds);
        return unchanged ? saved : await sendPatch(programId, next);
      } finally {
        setPendingEdits((edits) => edits.filter((e) => e !== edit));
      }
    });
  }, [enqueueSave, sendPatch]);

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
      const data = await fetchList<VersionOption>('/api/song-versions', 'versions');
      if (!isNewest()) return;
      setVersions((prev) => keepUnchanged(prev ?? [], data));
      setVersionsError(null);
    } catch (err) {
      console.error('Failed to load song versions:', err);
      if (isNewest()) setVersionsError(err instanceof Error ? err.message : 'Failed to load song versions');
    }
  }, [startVersionsChange]);

  // Shows just-created versions at once; the refresh then brings the server's list (also if it hadn't loaded yet).
  const addVersions = useCallback((added: VersionOption[]) => {
    setVersions((prev) => prev && [...prev.filter((v) => !added.some((a) => a.id === v.id)), ...added]);
    void refreshVersions();
  }, [refreshVersions]);

  // Ids the batch doesn't return (archived) are cached as null, so they count as loaded.
  const fetchFullVersions = useCallback(async (ids: string[]) => {
    const { versions: found } = await sendJson<{ versions: Record<string, FullVersion> }>('/api/songs/versions/batch', 'POST', { versionIds: ids });
    setFullVersions((cache) => ({ ...cache, ...Object.fromEntries(ids.map((id) => [id, found[id] ?? null])) }));
  }, []);

  // Song versions are immutable (an edit creates a new id), so each is loaded once per session.
  // A server-streamed seed stands in for the request; ids it doesn't cover are fetched.
  const loadFullVersions = useCallback(async (ids: string[], seed?: Promise<FullVersionCache | null>) => {
    const missing = ids.filter((id) => !fullVersionRequests.current[id]);
    if (missing.length) {
      // Promise.resolve: promises streamed from the server are thenables whose then() returns nothing.
      const request = Promise.resolve(seed ?? null).then((found) => {
        if (found) setFullVersions((cache) => ({ ...found, ...cache }));
        const uncovered = missing.filter((id) => !found || !(id in found));
        return uncovered.length ? fetchFullVersions(uncovered) : undefined;
      });
      missing.forEach((id) => { fullVersionRequests.current[id] = request; });
      request.catch(() => missing.forEach((id) => { delete fullVersionRequests.current[id]; }));
    }
    await Promise.all(ids.map((id) => fullVersionRequests.current[id]));
  }, [fetchFullVersions]);

  const shownError = versions ? null : versionsError;
  return useMemo(
    () => ({ versions, versionsError: shownError, fullVersions, refreshVersions, addVersions, loadFullVersions }),
    [versions, shownError, fullVersions, refreshVersions, addVersions, loadFullVersions],
  );
};

const useProgramDataValue = (initialPrograms: Program[]) => {
  const programsState = useProgramsState(initialPrograms);
  const versionsState = useVersionsState();
  const { programs, refreshPrograms } = programsState;
  const { versions, refreshVersions } = versionsState;

  // The page is server-rendered, so a sandboxed embed still shows the program; a doomed fetch would only show "Failed to fetch".
  const refreshAll = useCallback(() => {
    if (!canFetchOwnApi()) return;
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
