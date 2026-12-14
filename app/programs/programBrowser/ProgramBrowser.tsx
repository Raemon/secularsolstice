'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import VersionDetailPanel from '../../songs/VersionDetailPanel';
import { useUser } from '../../contexts/UserContext';
import type { Program, VersionOption } from '../types';
import type { SongVersion } from '../../songs/types';
import ProgramSelector from './components/ProgramSelector';
import ProgramStructurePanel from './ProgramStructurePanel';
import ProgramViews from './ProgramViews';
import useSignInPrompt from '../../components/useSignInPrompt';
import ProgramEditPanel from './ProgramEditPanel';
import useVersionPanelManager from '../../hooks/useVersionPanelManager';
import Link from 'next/link';
import AssistantPanel, { type AssistantSeed } from '../assistant/AssistantPanel';
import ImportProgramModal from '../assistant/ImportProgramModal';
import { takeSeed } from '../assistant/storage';

const ASSISTANT_WIDTH = 'min(440px, 42vw)';

type PendingElementChanges = Record<string, string[]>;

type ProgramStructure = Pick<Program, 'elementIds' | 'programIds'>;

const sameIds = (a: string[], b: string[]) => a.length === b.length && a.every((id, i) => id === b[i]);

type ProgramBrowserProps = {
  initialProgramId?: string;
  initialVersionId?: string;
  initialEditMode?: boolean;
};

const ProgramBrowser = ({ initialProgramId, initialVersionId, initialEditMode }: ProgramBrowserProps) => {
  const pathname = usePathname();
  const router = useRouter();
  const { userName, canEdit, canUseClaude, isAdmin, loading: isLoadingUser } = useUser();
  const { requireSignIn, signInModal, needsSignIn } = useSignInPrompt();
  const showsClaude = canUseClaude || needsSignIn;
  const [programs, setPrograms] = useState<Program[]>([]);
  const [versions, setVersions] = useState<VersionOption[]>([]);
  const [isLoadingPrograms, setIsLoadingPrograms] = useState(true);
  const [isLoadingVersions, setIsLoadingVersions] = useState(true);
  const [dataError, setDataError] = useState<string | null>(null);
  const [selectedProgramId, setSelectedProgramId] = useState<string | null>(initialProgramId ?? null);
  const [isEditingProgram, setIsEditingProgram] = useState(false);
  const [pendingElementChanges, setPendingElementChanges] = useState<PendingElementChanges>({});
  const [isSavingChanges, setIsSavingChanges] = useState(false);
  const hasHydratedInitialVersion = useRef(false);
  const hasAppliedInitialEditMode = useRef(false);
  const programsRef = useRef<Program[]>([]);
  const structureSaveQueue = useRef<Record<string, Promise<unknown>>>({});
  const getBasePath = useCallback(
    () => (selectedProgramId ? `/programs/${selectedProgramId}` : '/programs'),
    [selectedProgramId],
  );
  const resolveSongContext = useCallback(
    (selectedVersion: SongVersion | null) => ({
      songId: selectedVersion?.songId ?? null,
      previousVersionId: selectedVersion?.id ?? null,
    }),
    [],
  );
  const loadPrograms = useCallback(async () => {
    setIsLoadingPrograms(true);
    try {
      const response = await fetch('/api/programs');
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || 'Failed to load programs');
      }
      const data = await response.json();
      setPrograms(data.programs || []);
      setDataError(null);
    } catch (err) {
      console.error('Failed to load programs:', err);
      setDataError(err instanceof Error ? err.message : 'Failed to load programs');
    } finally {
      setIsLoadingPrograms(false);
    }
  }, []);

  const loadVersionOptions = useCallback(async (quiet = false) => {
    if (!quiet) setIsLoadingVersions(true);
    try {
      const response = await fetch('/api/song-versions', { cache: 'no-store' });
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || 'Failed to load song versions');
      }
      const data = await response.json();
      setVersions(data.versions || []);
      setDataError(null);
    } catch (err) {
      console.error('Failed to load song versions:', err);
      if (!quiet) setDataError(err instanceof Error ? err.message : 'Failed to load song versions');
    } finally {
      if (!quiet) setIsLoadingVersions(false);
    }
  }, []);

  const [isAssistantOpen, setIsAssistantOpen] = useState(false);
  const [assistantSeed, setAssistantSeed] = useState<AssistantSeed | null>(null);
  const [isImportOpen, setIsImportOpen] = useState(false);

  const openAssistant = useCallback((message?: string) => {
    if (message) setAssistantSeed({ message, at: Date.now() });
    setIsAssistantOpen(true);
  }, []);

  useEffect(() => {
    if (!selectedProgramId) return;
    const message = takeSeed(selectedProgramId);
    if (message) openAssistant(message);
  }, [selectedProgramId, openAssistant]);

  const savesStarted = useRef(0);

  // Claude has changed programs on the server. The user's own queued saves land first, a fetch that overlapped a save is
  // fetched again, and an unsaved reorder in the editor keeps its order while taking in what Claude added or removed.
  const refreshAfterAssistant = useCallback(async () => {
    void loadVersionOptions(true);
    for (let attempt = 0; attempt < 3; attempt++) {
      await Promise.allSettled(Object.values(structureSaveQueue.current));
      const before = savesStarted.current;
      const response = await fetch('/api/programs', { cache: 'no-store' }).catch(() => null);
      const data = response?.ok ? await response.json().catch(() => null) : null;
      if (!data?.programs) return;
      if (savesStarted.current !== before) continue;
      const fresh: Program[] = data.programs;
      setPrograms(fresh);
      setPendingElementChanges((prev) => {
        const next: PendingElementChanges = {};
        Object.entries(prev).forEach(([programId, pending]) => {
          const saved = fresh.find((p) => p.id === programId)?.elementIds;
          if (!saved) return;
          next[programId] = [...pending.filter((id) => saved.includes(id)), ...saved.filter((id) => !pending.includes(id))];
        });
        return next;
      });
      return;
    }
  }, [loadVersionOptions]);

  useEffect(() => {
    loadPrograms();
  }, [loadPrograms]);

  useEffect(() => {
    programsRef.current = programs;
  }, [programs]);

  // PATCHes for a program are queued and computed from the latest saved copy,
  // so rapid edits (e.g. two quick adds) don't overwrite each other.
  const saveProgramStructure = useCallback((programId: string, update: (saved: Program) => ProgramStructure): Promise<Program> => {
    savesStarted.current += 1;
    const run = async (): Promise<Program> => {
      const saved = programsRef.current.find((p) => p.id === programId);
      if (!saved) throw new Error(`Program ${programId} not found`);
      const { elementIds, programIds } = update(saved);
      if (sameIds(elementIds, saved.elementIds) && sameIds(programIds, saved.programIds)) {
        return saved;
      }
      const response = await fetch(`/api/programs/${programId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ elementIds, programIds }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.error || 'Failed to update program');
      }
      const updated: Program = data.program;
      programsRef.current = programsRef.current.map((p) => (p.id === programId ? updated : p));
      setPrograms((prev) => prev.map((p) => (p.id === programId ? updated : p)));
      return updated;
    };
    const queued = (structureSaveQueue.current[programId] ?? Promise.resolve()).catch(() => undefined).then(run);
    structureSaveQueue.current[programId] = queued;
    return queued;
  }, []);

  const saveElementIds = useCallback(async (programId: string, update: (savedElementIds: string[]) => string[]) => {
    try {
      await saveProgramStructure(programId, (saved) => ({ elementIds: update(saved.elementIds), programIds: saved.programIds }));
      setDataError(null);
    } catch (err) {
      console.error('Failed to update program:', err);
      setDataError(err instanceof Error ? err.message : 'Failed to update program');
    }
  }, [saveProgramStructure]);

  useEffect(() => {
    loadVersionOptions();
  }, [loadVersionOptions]);

  const collectProgramHierarchy = useCallback((programId: string | null, visited: Set<string> = new Set()): Set<string> => {
    if (!programId || visited.has(programId)) return visited;
    const program = programs.find((p) => p.id === programId);
    if (!program) return visited;
    visited.add(programId);
    program.programIds.forEach((subId) => collectProgramHierarchy(subId, visited));
    return visited;
  }, [programs]);

  const replaceVersionInProgramHierarchy = useCallback(async (oldVersionId: string, newVersionId: string) => {
    const hierarchyIds = collectProgramHierarchy(selectedProgramId);
    const programsToUpdate = programs.filter((p) => hierarchyIds.has(p.id) && p.elementIds.includes(oldVersionId));
    await Promise.all(programsToUpdate.map((program) =>
      saveProgramStructure(program.id, (saved) => ({
        elementIds: saved.elementIds.map((id) => id === oldVersionId ? newVersionId : id),
        programIds: saved.programIds,
      })).catch((err) => console.error(`Failed to update program ${program.id}:`, err))
    ));
  }, [programs, selectedProgramId, collectProgramHierarchy, saveProgramStructure]);

  const handleVersionCreated = useCallback(async (newVersion: SongVersion) => {
    const oldVersionId = newVersion.previousVersionId;
    if (oldVersionId) {
      await replaceVersionInProgramHierarchy(oldVersionId, newVersion.id);
    }
    await loadVersionOptions();
  }, [replaceVersionInProgramHierarchy, loadVersionOptions]);

  const {
    selectedVersion,
    previousVersions,
    isExpandedPreviousVersions,
    isCreatingVersion,
    newVersionForm,
    clearSelection,
    togglePreviousVersions,
    handleVersionClick,
    handleClosePanel,
    handleCreateVersionClick,
    handleCancelCreateVersion,
    handleFormChange,
    handleSubmitVersion,
    handleArchiveVersion,
    panelError,
    isSubmitting,
    isArchiving,
    resetPanelError,
  } = useVersionPanelManager({
    userName,
    getBasePath,
    resolveSongContext,
    onVersionCreated: handleVersionCreated,
    onVersionArchived: () => loadVersionOptions(),
  });

  const loading = isLoadingPrograms || isLoadingVersions;

  const programMap = useMemo(() => {
    const map: Record<string, Program> = {};
    programs.forEach((program) => {
      map[program.id] = program;
    });
    return map;
  }, [programs]);

  const effectiveProgramMap = useMemo(() => {
    if (!isEditingProgram || Object.keys(pendingElementChanges).length === 0) {
      return programMap;
    }
    const map: Record<string, Program> = { ...programMap };
    Object.entries(pendingElementChanges).forEach(([programId, elementIds]) => {
      if (map[programId]) {
        map[programId] = { ...map[programId], elementIds };
      }
    });
    return map;
  }, [programMap, pendingElementChanges, isEditingProgram]);

  const hasPendingChanges = Object.entries(pendingElementChanges).some(
    ([programId, elementIds]) => !programMap[programId] || !sameIds(elementIds, programMap[programId].elementIds),
  );

  const versionMap = useMemo(() => {
    const map: Record<string, VersionOption> = {};
    versions.forEach((version) => {
      map[version.id] = version;
    });
    return map;
  }, [versions]);

  const selectedProgram = selectedProgramId ? effectiveProgramMap[selectedProgramId] ?? null : null;

  const isProgramLocked = useCallback((programId: string): boolean => {
    const program = programMap[programId];
    return program?.locked ?? false;
  }, [programMap]);

  const parentProgram = useMemo(() => {
    if (!selectedProgramId) return null;
    return programs.find((p) => p.programIds.includes(selectedProgramId)) ?? null;
  }, [programs, selectedProgramId]);

  useEffect(() => {
    if (!selectedProgramId && programs.length > 0) {
      setSelectedProgramId(programs[0].id);
    }
  }, [programs, selectedProgramId]);

  const confirmDiscardPendingChanges = useCallback((): boolean => {
    if (hasPendingChanges && !window.confirm('You have unsaved changes. Discard them?')) {
      return false;
    }
    setPendingElementChanges({});
    return true;
  }, [hasPendingChanges]);

  const handleProgramSelect = (programId: string | null) => {
    if (selectedProgramId === programId) {
      return;
    }
    if (!confirmDiscardPendingChanges()) return;
    exitEditMode();
    setSelectedProgramId(programId);
    clearSelection();
    resetPanelError();
    window.history.pushState(null, '', programId ? `/programs/${programId}` : '/programs');
  };

  const enterEditMode = useCallback(() => {
    clearSelection();
    setIsEditingProgram(true);
    const editPath = `/programs/${selectedProgramId}/edit`;
    if (selectedProgramId && window.location.pathname !== editPath) {
      window.history.replaceState(null, '', editPath);
    }
  }, [clearSelection, selectedProgramId]);

  const exitEditMode = useCallback(() => {
    setIsEditingProgram(false);
    if (selectedProgramId && window.location.pathname === `/programs/${selectedProgramId}/edit`) {
      window.history.replaceState(null, '', `/programs/${selectedProgramId}`);
    }
  }, [selectedProgramId]);

  useEffect(() => {
    if (!initialEditMode || hasAppliedInitialEditMode.current) return;
    if (isLoadingUser || isLoadingPrograms || !selectedProgramId) return;
    hasAppliedInitialEditMode.current = true;
    if (canEdit && (!isProgramLocked(selectedProgramId) || isAdmin)) {
      enterEditMode();
    } else {
      exitEditMode();
    }
  }, [initialEditMode, isLoadingUser, isLoadingPrograms, selectedProgramId, canEdit, isAdmin, isProgramLocked, enterEditMode, exitEditMode]);

  const handleVersionClickWithEditClose = useCallback((versionId: string, options?: { skipUrlUpdate?: boolean }) => {
    if (!confirmDiscardPendingChanges()) return;
    exitEditMode();
    return handleVersionClick(versionId, options);
  }, [handleVersionClick, confirmDiscardPendingChanges, exitEditMode]);

  const handleCloseEditPanel = () => {
    if (!confirmDiscardPendingChanges()) return;
    exitEditMode();
  };

  const handleProgramUpdated = (updatedProgram: Program) => {
    setPrograms((prev) => prev.map((p) => (p.id === updatedProgram.id ? updatedProgram : p)));
  };

  const handleReorderElements = useCallback(async (programId: string, reorderedElementIds: string[]) => {
    if (isEditingProgram) {
      setPendingElementChanges((prev) => ({ ...prev, [programId]: reorderedElementIds }));
      return;
    }
    await saveElementIds(programId, () => reorderedElementIds);
  }, [isEditingProgram, saveElementIds]);

  const handleChangeVersion = useCallback(async (programId: string, oldId: string, newId: string) => {
    const swap = (ids: string[]) => ids.map((id) => id === oldId ? newId : id);
    if (isEditingProgram) {
      setPendingElementChanges((prev) => ({ ...prev, [programId]: swap(prev[programId] ?? programMap[programId]?.elementIds ?? []) }));
      return;
    }
    await saveElementIds(programId, swap);
  }, [isEditingProgram, programMap, saveElementIds]);

  // Adds and removals are saved immediately, even in edit mode, and also applied
  // to any pending (unsaved) reorder of the same program so Save doesn't undo them.
  const applyElementChange = useCallback(async (programId: string, change: (elementIds: string[]) => string[]) => {
    setPendingElementChanges((prev) => (prev[programId] ? { ...prev, [programId]: change(prev[programId]) } : prev));
    await saveElementIds(programId, change);
  }, [saveElementIds]);

  const handleAddElement = useCallback(async (programId: string, versionId: string) => {
    if (effectiveProgramMap[programId]?.elementIds.includes(versionId)) {
      return;
    }
    await applyElementChange(programId, (ids) => (ids.includes(versionId) ? ids : [...ids, versionId]));
  }, [effectiveProgramMap, applyElementChange]);

  const handleRemoveElement = useCallback(async (programId: string, elementId: string) => {
    await applyElementChange(programId, (ids) => ids.filter((id) => id !== elementId));
  }, [applyElementChange]);

  const handleSavePendingChanges = useCallback(async () => {
    const entries = Object.entries(pendingElementChanges);
    setIsSavingChanges(true);
    const results = await Promise.allSettled(
      entries.map(([programId, elementIds]) => saveProgramStructure(programId, (saved) => ({ elementIds, programIds: saved.programIds }))),
    );
    const failedIds = entries.filter((_, index) => results[index].status === 'rejected').map(([programId]) => programId);
    const errors = results.flatMap((result) => (result.status === 'rejected' ? [result.reason?.message || 'Unknown error'] : []));
    if (failedIds.length > 0) {
      setPendingElementChanges((prev) => {
        const next: PendingElementChanges = {};
        failedIds.forEach((id) => { if (prev[id]) next[id] = prev[id]; });
        return next;
      });
      console.error('Failed to save some changes:', errors);
      setDataError(`Failed to save: ${errors.join(', ')}`);
    } else {
      setPendingElementChanges({});
      exitEditMode();
      setDataError(null);
    }
    setIsSavingChanges(false);
  }, [pendingElementChanges, saveProgramStructure, exitEditMode]);

  // Leaving edit mode here would replaceState the URL, which makes Next.js discard this pending navigation.
  const handleCancelPendingChanges = useCallback(() => {
    router.push(`/programs/${selectedProgramId}/script`);
  }, [router, selectedProgramId]);

  const handleCreateSubprogram = useCallback(async (programId: string) => {
    if (!programId || !userName) {
      return;
    }
    const parentProgram = programMap[programId];
    if (!parentProgram) {
      return;
    }
    const title = typeof window !== 'undefined' ? window.prompt('Subprogram title') : null;
    const trimmedTitle = (title ?? '').trim();
    if (!trimmedTitle) {
      return;
    }
    try {
      const createResponse = await fetch('/api/programs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: trimmedTitle, createdBy: userName, isSubprogram: true }),
      });
      const createData = await createResponse.json().catch(() => ({}));
      if (!createResponse.ok) {
        throw new Error(createData.error || 'Failed to create subprogram');
      }
      const newProgram: Program = createData.program;
      setPrograms((prev) => prev.some((p) => p.id === newProgram.id) ? prev : [...prev, newProgram]);
      await saveProgramStructure(parentProgram.id, (saved) => ({
        elementIds: saved.elementIds,
        programIds: saved.programIds.includes(newProgram.id) ? saved.programIds : [...saved.programIds, newProgram.id],
      }));
      setDataError(null);
    } catch (err) {
      console.error('Failed to create subprogram:', err);
      setDataError(err instanceof Error ? err.message : 'Failed to create subprogram');
    }
  }, [programMap, userName, saveProgramStructure]);

  const containsVersion = useCallback(
    (program: Program | null, targetVersionId: string, visited: Set<string>): boolean => {
      if (!program || visited.has(program.id)) {
        return false;
      }
      if (program.elementIds.includes(targetVersionId)) {
        return true;
      }
      visited.add(program.id);
      const found = program.programIds.some((childId) =>
        containsVersion(programMap[childId] ?? null, targetVersionId, visited),
      );
      visited.delete(program.id);
      return found;
    },
    [programMap],
  );

  useEffect(() => {
    if (!initialVersionId || hasHydratedInitialVersion.current) return;
    if (!programs.length) return;

    hasHydratedInitialVersion.current = true;

    if (!selectedProgramId && initialProgramId && programMap[initialProgramId]) {
      setSelectedProgramId(initialProgramId);
    } else if (!selectedProgramId) {
      const programWithVersion = programs.find((program) =>
        containsVersion(program, initialVersionId, new Set()),
      );
      if (programWithVersion) {
        setSelectedProgramId(programWithVersion.id);
      }
    }

    handleVersionClick(initialVersionId, { skipUrlUpdate: true });
  }, [
    containsVersion,
    handleVersionClick,
    initialProgramId,
    initialVersionId,
    programMap,
    programs,
    selectedProgramId,
  ]);

  useEffect(() => {
    const segments = pathname.split('/').filter(Boolean);
    if (segments[0] === 'programs' && segments.length <= 2) {
      clearSelection();
    }
  }, [pathname, clearSelection]);

  if (loading) {
    return (
      <div className="min-h-screen p-4">
        <div className="max-w-5xl mx-auto">
          <p className="text-gray-400">Loading programs...</p>
        </div>
      </div>
    );
  }

  if (dataError) {
    return (
      <div className="min-h-screen p-4">
        <div className="max-w-5xl mx-auto">
          <p className="text-red-600">Error: {dataError}</p>
        </div>
      </div>
    );
  }

  if (!programs.length) {
    return (
      <div className="min-h-screen p-4">
        <div className="max-w-5xl mx-auto">
          <p className="text-gray-400">No programs yet.</p>
        </div>
      </div>
    );
  }

  const activeSongTitle =
    (selectedVersion && versionMap[selectedVersion.id]?.songTitle) || selectedVersion?.label || '';

  const assistantContext = { programId: selectedProgramId, programTitle: selectedProgram?.title ?? null };
  const layoutStyle: CSSProperties & { '--assistant-width': string } = { '--assistant-width': isAssistantOpen ? ASSISTANT_WIDTH : '0px' };

  return (
    <div style={layoutStyle}>
    <div className="px-4 pt-4 pb-16 sm:px-4 sm:pt-10 sm:mr-[var(--assistant-width)]">
      <div className="flex flex-col gap-4">
        <div className={`flex ${selectedVersion || isEditingProgram ? '' : 'mx-auto'} gap-4 overflow-x-scroll scrollbar-hide w-full sm:w-auto sm:overflow-x-visible`}>
          <div className={`overflow-x-scroll scrollbar-hide sm:overflow-x-visible ${selectedVersion || isEditingProgram ? 'hidden xl:block' : 'sm:min-w-[560px]'} w-full sm:w-auto`}>
            {parentProgram && (
              <div className="text-xs text-gray-400 mb-3">
                Part of <Link href={`/programs/${parentProgram.id}`} className="text-white hover:underline">{parentProgram.title}</Link>
              </div>
            )}
            <div className="flex items-center justify-between">
              <ProgramSelector
                programs={programs}
                selectedProgramId={selectedProgramId}
                onSelect={handleProgramSelect}
                onProgramCreated={(program) => {
                  programsRef.current = programsRef.current.some((p) => p.id === program.id) ? programsRef.current : [...programsRef.current, program];
                  setPrograms((prev) => prev.some((p) => p.id === program.id) ? prev : [...prev, program]);
                }}
              />
            </div>
            <div className="mt-3 mb-8">
              <ProgramViews programId={selectedProgramId ?? ''} currentView="overview" canEdit={canEdit} isLocked={isProgramLocked(selectedProgramId ?? '')} isEditing={isEditingProgram} hasPendingChanges={hasPendingChanges} isSaving={isSavingChanges} onEditClick={enterEditMode} onSaveClick={handleSavePendingChanges} onCancelClick={handleCancelPendingChanges} onAssistantClick={showsClaude ? () => setIsAssistantOpen((open) => !open) : undefined} onImportClick={showsClaude ? () => setIsImportOpen(true) : undefined} />
            </div>
            <ProgramStructurePanel
              program={selectedProgram}
              programMap={effectiveProgramMap}
              versions={versions}
              versionMap={versionMap}
              selectedVersionId={selectedVersion?.id}
              onVersionClick={handleVersionClickWithEditClose}
              onReorderElements={handleReorderElements}
              onChangeVersion={(programId, oldId, newId) => requireSignIn(() => void handleChangeVersion(programId, oldId, newId))}
              onAddElement={handleAddElement}
              onRemoveElement={handleRemoveElement}
              canEdit={canEdit || needsSignIn}
              isEditing={isEditingProgram}
              onSongCreated={() => loadVersionOptions()}
              onCreateSubprogram={handleCreateSubprogram}
              isProgramLocked={isProgramLocked}
            />
          </div>  
          {selectedVersion ? (
            <div className="flex-3 flex-grow min-w-0">
              <VersionDetailPanel
                songTitle={activeSongTitle.replace(/_/g, ' ')}
                version={selectedVersion}
                previousVersions={previousVersions}
                isExpandedPreviousVersions={isExpandedPreviousVersions}
                isCreatingVersion={isCreatingVersion}
                newVersionForm={newVersionForm}
                isSubmitting={isSubmitting}
                hidePastUsage={true}
                isArchiving={isArchiving}
                error={panelError}
                tags={versionMap[selectedVersion.id]?.tags || []}
                songId={selectedVersion.songId}
                onClose={handleClosePanel}
                onTogglePreviousVersions={togglePreviousVersions}
                onVersionClick={(version: SongVersion) => handleVersionClick(version.id)}
                onCreateVersionClick={handleCreateVersionClick}
                onCancelCreateVersion={handleCancelCreateVersion}
                onFormChange={handleFormChange}
                onSubmitVersion={handleSubmitVersion}
                onArchiveVersion={handleArchiveVersion}
              />
            </div>
          ) : isEditingProgram && selectedProgramId ? (
            <div className="flex-3 flex-grow min-w-0">
              <ProgramEditPanel
                programId={selectedProgramId}
                onClose={handleCloseEditPanel}
                onProgramUpdated={handleProgramUpdated}
              />
            </div>
          ) : null}
        </div>
      </div>
    </div>
      {signInModal}
      {isAssistantOpen && (
        <aside className="fixed bottom-0 right-0 top-0 lg:top-[45px] z-[110] lg:z-[90] w-full sm:w-[var(--assistant-width)]">
          <AssistantPanel context={assistantContext} seed={assistantSeed} onChanged={() => void refreshAfterAssistant()} onClose={() => setIsAssistantOpen(false)} />
        </aside>
      )}
      {isImportOpen && selectedProgram && (
        <ImportProgramModal
          onClose={() => setIsImportOpen(false)}
          into={{ id: selectedProgram.id, title: selectedProgram.title, onStart: openAssistant }}
        />
      )}
    </div>
  );
};

export default ProgramBrowser;
