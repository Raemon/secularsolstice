'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react';
import { usePathname } from 'next/navigation';
import VersionDetailPanel from '../../songs/VersionDetailPanel';
import { useUser } from '../../contexts/UserContext';
import type { Program } from '../types';
import type { SongVersion } from '../../songs/types';
import ProgramSelector from './components/ProgramSelector';
import ProgramStructurePanel from './ProgramStructurePanel';
import ProgramViews from './ProgramViews';
import ProgramEditActions from './components/ProgramEditActions';
import useSignInPrompt from '../../components/useSignInPrompt';
import ProgramEditPanel from './ProgramEditPanel';
import useVersionPanelManager from '../../hooks/useVersionPanelManager';
import Link from 'next/link';
import AssistantPanel, { type AssistantSeed } from '../assistant/AssistantPanel';
import { takeSeed } from '../assistant/storage';
import { useProgramData, useProgramFullVersions } from '../ProgramDataProvider';

const ASSISTANT_WIDTH = 'min(440px, 42vw)';

type ProgramBrowserProps = {
  initialProgramId?: string;
  initialVersionId?: string;
  initialEditMode?: boolean;
};

const ProgramBrowser = ({ initialProgramId, initialVersionId, initialEditMode }: ProgramBrowserProps) => {
  const pathname = usePathname();
  const { userName, canEdit, canUseClaude, isAdmin } = useUser();
  const { requireSignIn, signInModal, needsSignIn } = useSignInPrompt();
  const showsClaude = canUseClaude || needsSignIn;
  const {
    programs: loadedPrograms, versions: loadedVersions, programMap, versionMap, fullVersions, error: loadError,
    refreshPrograms, refreshVersions, updateProgram, saveProgramStructure,
  } = useProgramData();
  const programs = useMemo(() => loadedPrograms ?? [], [loadedPrograms]);
  const versions = useMemo(() => loadedVersions ?? [], [loadedVersions]);
  const [dataError, setDataError] = useState<string | null>(null);
  const [selectedProgramId, setSelectedProgramId] = useState<string | null>(initialProgramId ?? null);
  const [isDetailsOpen, setIsDetailsOpen] = useState(!!initialEditMode);
  const [loadingVersionId, setLoadingVersionId] = useState<string | null>(null);
  const [openError, setOpenError] = useState<string | null>(null);
  const openRequest = useRef(0);
  const knownPathname = useRef<string | null>(null);
  const hasHydratedInitialVersion = useRef(false);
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
  const [isAssistantOpen, setIsAssistantOpen] = useState(false);
  const [assistantSeed, setAssistantSeed] = useState<AssistantSeed | null>(null);

  const openAssistant = useCallback((message?: string) => {
    if (message) setAssistantSeed({ message, at: Date.now() });
    setIsAssistantOpen(true);
  }, []);

  useEffect(() => {
    if (!selectedProgramId) return;
    const message = takeSeed(selectedProgramId);
    if (message) openAssistant(message);
  }, [selectedProgramId, openAssistant]);

  const saveElementIds = useCallback(async (programId: string, update: (savedElementIds: string[]) => string[]) => {
    try {
      await saveProgramStructure(programId, (saved) => ({ elementIds: update(saved.elementIds), programIds: saved.programIds }));
      setDataError(null);
    } catch (err) {
      console.error('Failed to update program:', err);
      setDataError(err instanceof Error ? err.message : 'Failed to update program');
    }
  }, [saveProgramStructure]);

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
    await refreshVersions();
  }, [replaceVersionInProgramHierarchy, refreshVersions]);

  const {
    selectedVersion,
    previousVersions,
    isExpandedPreviousVersions,
    isCreatingVersion,
    newVersionForm,
    clearSelection,
    selectVersionById,
    togglePreviousVersions,
    handleVersionClick,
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
    onVersionArchived: () => refreshVersions(),
  });

  const error = dataError ?? loadError;
  const loading = !error && (!loadedPrograms || !loadedVersions);
  useProgramFullVersions(selectedProgramId);

  const selectedProgram = selectedProgramId ? programMap[selectedProgramId] ?? null : null;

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

  // Paths pushed here are recorded so the pathname effect below only reacts to Back/Forward.
  const navigate = useCallback((path: string) => {
    knownPathname.current = path;
    if (window.location.pathname !== path) window.history.pushState(null, '', path);
  }, []);

  const showNothing = useCallback(() => {
    openRequest.current++;
    clearSelection();
    resetPanelError();
    setOpenError(null);
    setLoadingVersionId(null);
    setIsDetailsOpen(false);
  }, [clearSelection, resetPanelError]);

  const handleProgramSelect = (programId: string | null) => {
    if (selectedProgramId === programId) {
      return;
    }
    showNothing();
    setSelectedProgramId(programId);
    navigate(programId ? `/programs/${programId}` : '/programs');
  };

  const showProgramDetails = useCallback(() => {
    showNothing();
    setIsDetailsOpen(true);
  }, [showNothing]);

  const openProgramDetails = useCallback(() => {
    if (!selectedProgramId) return;
    showProgramDetails();
    navigate(`/programs/${selectedProgramId}/edit`);
  }, [showProgramDetails, navigate, selectedProgramId]);

  const closeProgramDetails = useCallback(() => {
    showNothing();
    if (selectedProgramId) navigate(`/programs/${selectedProgramId}`);
  }, [showNothing, navigate, selectedProgramId]);

  const handleCloseSong = useCallback(() => {
    showNothing();
    if (selectedProgramId) navigate(`/programs/${selectedProgramId}`);
  }, [showNothing, navigate, selectedProgramId]);

  const openVersion = useCallback(async (versionId: string, options?: { skipUrlUpdate?: boolean }) => {
    if (versionId === (loadingVersionId ?? selectedVersion?.id) && !isDetailsOpen) return;
    const request = ++openRequest.current;
    const programId = selectedProgramId;
    // Versions already prefetched for this program show at once; the fetch below only adds their history.
    const cached = fullVersions[versionId];
    const updateUrl = () => {
      if (programId && !options?.skipUrlUpdate) navigate(`/programs/${programId}/${versionId}`);
    };
    setIsDetailsOpen(false);
    setLoadingVersionId(cached ? null : versionId);
    setOpenError(null);
    resetPanelError();
    if (cached) updateUrl();
    const version = await selectVersionById(versionId, { initialVersion: cached, onError: (message) => setOpenError(message) });
    if (request !== openRequest.current) return;
    setLoadingVersionId(null);
    if (version && !cached) updateUrl();
  }, [loadingVersionId, selectedVersion?.id, isDetailsOpen, selectedProgramId, fullVersions, resetPanelError, selectVersionById, navigate]);

  const handleReorderElements = useCallback(async (programId: string, reorderedElementIds: string[]) => {
    await saveElementIds(programId, () => reorderedElementIds);
  }, [saveElementIds]);

  const handleChangeVersion = useCallback(async (programId: string, oldId: string, newId: string) => {
    await saveElementIds(programId, (ids) => ids.map((id) => id === oldId ? newId : id));
  }, [saveElementIds]);

  const handleAddElement = useCallback(async (programId: string, versionId: string) => {
    await saveElementIds(programId, (ids) => (ids.includes(versionId) ? ids : [...ids, versionId]));
  }, [saveElementIds]);

  const handleRemoveElement = useCallback(async (programId: string, elementId: string) => {
    await saveElementIds(programId, (ids) => ids.filter((id) => id !== elementId));
  }, [saveElementIds]);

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
      updateProgram(newProgram);
      await saveProgramStructure(parentProgram.id, (saved) => ({
        elementIds: saved.elementIds,
        programIds: saved.programIds.includes(newProgram.id) ? saved.programIds : [...saved.programIds, newProgram.id],
      }));
      setDataError(null);
    } catch (err) {
      console.error('Failed to create subprogram:', err);
      setDataError(err instanceof Error ? err.message : 'Failed to create subprogram');
    }
  }, [programMap, userName, updateProgram, saveProgramStructure]);

  const handleRemoveSubprogram = useCallback(async (programId: string, subprogramId: string) => {
    try {
      await saveProgramStructure(programId, (saved) => ({
        elementIds: saved.elementIds,
        programIds: saved.programIds.filter((id) => id !== subprogramId),
      }));
      setDataError(null);
    } catch (err) {
      console.error('Failed to remove section:', err);
      setDataError(err instanceof Error ? err.message : 'Failed to remove section');
    }
  }, [saveProgramStructure]);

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

    void openVersion(initialVersionId, { skipUrlUpdate: true });
  }, [
    containsVersion,
    openVersion,
    initialProgramId,
    initialVersionId,
    programMap,
    programs,
    selectedProgramId,
  ]);

  useEffect(() => {
    if (knownPathname.current === pathname) return;
    const isFirstRender = knownPathname.current === null;
    knownPathname.current = pathname;
    if (isFirstRender) return;
    const [section, , subpage] = pathname.split('/').filter(Boolean);
    if (section !== 'programs') return;
    if (!subpage) showNothing();
    else if (subpage === 'edit') showProgramDetails();
    else void openVersion(subpage, { skipUrlUpdate: true });
  }, [pathname, showNothing, showProgramDetails, openVersion]);

  if (loading) {
    return (
      <div className="min-h-screen p-4">
        <div className="max-w-5xl mx-auto">
          <p className="text-gray-400">Loading programs...</p>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen p-4">
        <div className="max-w-5xl mx-auto">
          <p className="text-red-600">Error: {error}</p>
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

  const canEditProgram = canEdit && !!selectedProgramId && (!isProgramLocked(selectedProgramId) || isAdmin);
  const isPanelOpen = !!loadingVersionId || !!selectedVersion || (isDetailsOpen && canEditProgram);
  const loadingSongTitle = loadingVersionId ? versionMap[loadingVersionId]?.songTitle ?? '' : '';

  const activeSongTitle =
    (selectedVersion && versionMap[selectedVersion.id]?.songTitle) || selectedVersion?.label || '';

  const assistantContext = { programId: selectedProgramId, programTitle: selectedProgram?.title ?? null };
  const layoutStyle: CSSProperties & { '--assistant-width': string } = { '--assistant-width': isAssistantOpen ? ASSISTANT_WIDTH : '0px' };

  return (
    <div style={layoutStyle}>
    <div className="px-4 pt-4 pb-16 sm:px-4 sm:pt-10 sm:mr-[var(--assistant-width)]">
      <div className="flex flex-col gap-4">
        <div className="flex gap-4 overflow-x-scroll scrollbar-hide w-full sm:overflow-x-visible">
          <div className={`overflow-x-scroll scrollbar-hide sm:overflow-x-visible ${isPanelOpen ? 'hidden xl:block' : ''} w-full xl:w-[640px] xl:shrink-0`}>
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
                onProgramCreated={updateProgram}
              />
            </div>
            <div className="mt-3 mb-8">
              <ProgramViews programId={selectedProgramId ?? ''} currentView="overview" isLocked={isProgramLocked(selectedProgramId ?? '')} />
            </div>
            <div className="mb-2">
              <ProgramEditActions canEdit={canEdit} isLocked={isProgramLocked(selectedProgramId ?? '')} isEditing={isDetailsOpen} onEditClick={openProgramDetails} onAssistantClick={showsClaude ? () => setIsAssistantOpen((open) => !open) : undefined} />
            </div>
            {openError && <p className="text-sm text-red-500 mb-4">{openError}</p>}
            <ProgramStructurePanel
              program={selectedProgram}
              programMap={programMap}
              versions={versions}
              versionMap={versionMap}
              selectedVersionId={loadingVersionId ?? selectedVersion?.id}
              onVersionClick={(versionId) => openVersion(versionId)}
              onReorderElements={handleReorderElements}
              onChangeVersion={(programId, oldId, newId) => requireSignIn(() => void handleChangeVersion(programId, oldId, newId))}
              onAddElement={handleAddElement}
              onRemoveElement={handleRemoveElement}
              canEdit={canEdit || needsSignIn}
              isEditing={canEdit}
              onSongCreated={() => refreshVersions()}
              onCreateSubprogram={handleCreateSubprogram}
              onRemoveSubprogram={handleRemoveSubprogram}
              isProgramLocked={isProgramLocked}
            />
          </div>  
          {loadingVersionId ? (
            <div className="flex-3 flex-grow min-w-0">
              <div className="md:pl-4 w-full lg:p-20 xl:max-w-4xl mx-auto">
                <h2 className="font-georgia text-4xl my-8 sm:mt-0 text-gray-400 animate-pulse">{loadingSongTitle.replace(/_/g, ' ') || 'Loading…'}</h2>
              </div>
            </div>
          ) : selectedVersion ? (
            <div className="flex-3 flex-grow min-w-0">
              <VersionDetailPanel
                songTitle={activeSongTitle.replace(/_/g, ' ')}
                version={selectedVersion}
                previousVersions={previousVersions}
                isExpandedPreviousVersions={isExpandedPreviousVersions}
                isCreatingVersion={isCreatingVersion}
                newVersionForm={newVersionForm}
                isSubmitting={isSubmitting}
                isArchiving={isArchiving}
                error={panelError}
                tags={versionMap[selectedVersion.id]?.tags || []}
                songId={selectedVersion.songId}
                onClose={handleCloseSong}
                onTogglePreviousVersions={togglePreviousVersions}
                onVersionClick={(version: SongVersion) => handleVersionClick(version.id)}
                onCreateVersionClick={handleCreateVersionClick}
                onCancelCreateVersion={handleCancelCreateVersion}
                onFormChange={handleFormChange}
                onSubmitVersion={handleSubmitVersion}
                onArchiveVersion={handleArchiveVersion}
              />
            </div>
          ) : isDetailsOpen && canEditProgram ? (
            <div className="flex-3 flex-grow min-w-0">
              <ProgramEditPanel programId={selectedProgramId} onClose={closeProgramDetails} />
            </div>
          ) : (
            <div className="hidden xl:block flex-3 flex-grow min-w-0">
              <div className="md:pl-4 w-full lg:p-20 xl:max-w-4xl mx-auto text-gray-400">
                {!openError && (
                  <p>
                    Select a song or speech{canEditProgram && (
                      <>, or <button type="button" onClick={openProgramDetails} className="underline hover:text-white">edit the program&apos;s details</button></>
                    )}.
                  </p>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
      {signInModal}
      {isAssistantOpen && (
        <aside className="fixed bottom-0 right-0 top-0 lg:top-[45px] z-[110] lg:z-[90] w-full sm:w-[var(--assistant-width)]">
          <AssistantPanel context={assistantContext} seed={assistantSeed} onChanged={() => { void refreshPrograms(); void refreshVersions(); }} onClose={() => setIsAssistantOpen(false)} />
        </aside>
      )}
    </div>
  );
};

export default ProgramBrowser;
