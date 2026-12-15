'use client';

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Program, VersionOption } from './types';
import type { SongVersion } from '../songs/types';

// One client-side copy of program data, shared by every program view (Editor, Script, Slides, Print).
// It lives in app/programs/layout.tsx, so it survives navigation between views: switching views renders
// from memory, while data is revalidated in the background when the tab regains focus.

type ProgramStructure = Pick<Program, 'elementIds' | 'programIds'>;
export type FullVersion = SongVersion & { songTitle?: string; tags?: string[] };

const fetchJson = async <T,>(url: string, init?: RequestInit): Promise<T> => {
  const response = await fetch(url, { cache: 'no-store', ...init });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || `Request to ${url} failed`);
  return data as T;
};

const sameIds = (a: string[], b: string[]) => a.length === b.length && a.every((id, i) => id === b[i]);

const replaceProgram = (programs: Program[], program: Program) =>
  programs.some((p) => p.id === program.id) ? programs.map((p) => (p.id === program.id ? program : p)) : [...programs, program];

// Every version a program shows, including its subprograms'
export const collectVersionIds = (programId: string, programMap: Record<string, Program>): string[] => {
  const ids: string[] = [];
  const visit = (id: string, visited: Set<string>) => {
    const program = programMap[id];
    if (!program || visited.has(id)) return;
    visited.add(id);
    ids.push(...program.elementIds);
    program.programIds.forEach((childId) => visit(childId, visited));
  };
  visit(programId, new Set());
  return Array.from(new Set(ids));
};

type ProgramDataContextValue = {
  programs: Program[] | null;
  programMap: Record<string, Program>;
  versions: VersionOption[] | null;
  versionMap: Record<string, VersionOption>;
  fullVersions: Record<string, FullVersion>;
  error: string | null;
  refreshPrograms: () => Promise<void>;
  refreshVersions: () => Promise<void>;
  updateProgram: (program: Program) => void;
  addVersions: (versions: VersionOption[]) => void;
  saveProgramStructure: (programId: string, update: (saved: Program) => ProgramStructure) => Promise<Program>;
  loadFullVersions: (versionIds: string[]) => Promise<void>;
};

const ProgramDataContext = createContext<ProgramDataContextValue | null>(null);

export const ProgramDataProvider = ({ children }: { children: ReactNode }) => {
  const [programs, setPrograms] = useState<Program[] | null>(null);
  const [versions, setVersions] = useState<VersionOption[] | null>(null);
  const [fullVersions, setFullVersions] = useState<Record<string, FullVersion>>({});
  const [error, setError] = useState<string | null>(null);

  // Refs hold the latest values for async work: queued saves compute from the newest saved copy.
  const programsRef = useRef<Program[]>([]);
  const versionsLoaded = useRef(false);
  const localWrites = useRef(0);
  const saveQueue = useRef<Record<string, Promise<unknown>>>({});
  const fullVersionRequests = useRef<Record<string, Promise<void>>>({});

  const commitPrograms = useCallback((next: Program[]) => {
    programsRef.current = next;
    setPrograms(next);
  }, []);

  // A fetch that overlapped a local write could undo it, so it waits for queued saves and is retried.
  const refreshPrograms = useCallback(async () => {
    for (let attempt = 0; attempt < 3; attempt++) {
      await Promise.allSettled(Object.values(saveQueue.current));
      const writesBefore = localWrites.current;
      try {
        const data = await fetchJson<{ programs: Program[] }>('/api/programs');
        if (localWrites.current !== writesBefore) continue;
        commitPrograms(data.programs ?? []);
        setError(null);
      } catch (err) {
        console.error('Failed to load programs:', err);
        if (!programsRef.current.length) setError(err instanceof Error ? err.message : 'Failed to load programs');
      }
      return;
    }
  }, [commitPrograms]);

  const refreshVersions = useCallback(async () => {
    try {
      const data = await fetchJson<{ versions: VersionOption[] }>('/api/song-versions');
      versionsLoaded.current = true;
      setVersions(data.versions ?? []);
    } catch (err) {
      console.error('Failed to load song versions:', err);
      if (!versionsLoaded.current) setError(err instanceof Error ? err.message : 'Failed to load song versions');
    }
  }, []);

  useEffect(() => {
    const refreshAll = () => {
      void refreshPrograms();
      void refreshVersions();
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') refreshAll();
    };
    refreshAll();
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, [refreshPrograms, refreshVersions]);

  const updateProgram = useCallback((program: Program) => {
    localWrites.current += 1;
    commitPrograms(replaceProgram(programsRef.current, program));
  }, [commitPrograms]);

  const addVersions = useCallback((added: VersionOption[]) => {
    setVersions((prev) => [...(prev ?? []).filter((v) => !added.some((a) => a.id === v.id)), ...added]);
  }, []);

  // PATCHes for a program are queued and computed from the latest saved copy,
  // so rapid edits (e.g. two quick adds) don't overwrite each other.
  const saveProgramStructure = useCallback((programId: string, update: (saved: Program) => ProgramStructure): Promise<Program> => {
    localWrites.current += 1;
    const run = async (): Promise<Program> => {
      const saved = programsRef.current.find((p) => p.id === programId);
      if (!saved) throw new Error(`Program ${programId} not found`);
      const { elementIds, programIds } = update(saved);
      if (sameIds(elementIds, saved.elementIds) && sameIds(programIds, saved.programIds)) return saved;
      const data = await fetchJson<{ program: Program }>(`/api/programs/${programId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ elementIds, programIds }),
      });
      updateProgram(data.program);
      return data.program;
    };
    const queued = (saveQueue.current[programId] ?? Promise.resolve()).catch(() => undefined).then(run);
    saveQueue.current[programId] = queued;
    return queued;
  }, [updateProgram]);

  // A song version's content never changes (edits create a new version), so fetched versions are kept
  // for the session. Concurrent requests for the same ids share one fetch.
  const loadFullVersions = useCallback(async (versionIds: string[]) => {
    const missing = versionIds.filter((id) => !fullVersionRequests.current[id]);
    if (missing.length) {
      const request = fetchJson<{ versions: Record<string, FullVersion> }>('/api/songs/versions/batch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ versionIds: missing }),
      }).then((data) => setFullVersions((prev) => ({ ...prev, ...data.versions })));
      missing.forEach((id) => { fullVersionRequests.current[id] = request; });
      request.catch(() => missing.forEach((id) => { delete fullVersionRequests.current[id]; }));
    }
    await Promise.all(versionIds.map((id) => fullVersionRequests.current[id]));
  }, []);

  const programMap = useMemo(() => Object.fromEntries((programs ?? []).map((p) => [p.id, p])), [programs]);
  const versionMap = useMemo(() => Object.fromEntries((versions ?? []).map((v) => [v.id, v])), [versions]);

  const value = useMemo<ProgramDataContextValue>(() => ({
    programs, programMap, versions, versionMap, fullVersions, error,
    refreshPrograms, refreshVersions, updateProgram, addVersions, saveProgramStructure, loadFullVersions,
  }), [programs, programMap, versions, versionMap, fullVersions, error,
    refreshPrograms, refreshVersions, updateProgram, addVersions, saveProgramStructure, loadFullVersions]);

  return <ProgramDataContext.Provider value={value}>{children}</ProgramDataContext.Provider>;
};

export const useProgramData = () => {
  const context = useContext(ProgramDataContext);
  if (!context) throw new Error('useProgramData must be used inside ProgramDataProvider');
  return context;
};

// Starts loading the full content of every version in a program (archived ones never arrive).
export const useProgramFullVersions = (programId: string | null) => {
  const { programMap, loadFullVersions } = useProgramData();
  const versionIds = useMemo(() => (programId ? collectVersionIds(programId, programMap) : []), [programId, programMap]);
  const [settled, setSettled] = useState<{ ids: string[]; failed: boolean } | null>(null);
  useEffect(() => {
    let current = true;
    loadFullVersions(versionIds).then(
      () => current && setSettled({ ids: versionIds, failed: false }),
      (err) => {
        console.error('Failed to load song versions:', err);
        if (current) setSettled({ ids: versionIds, failed: true });
      },
    );
    return () => { current = false; };
  }, [versionIds, loadFullVersions]);
  const isLoaded = settled?.ids === versionIds && !settled.failed;
  return { versionIds, isLoaded, failed: settled?.failed ?? false };
};
