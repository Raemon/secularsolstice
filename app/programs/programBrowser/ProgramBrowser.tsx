'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { usePathname } from 'next/navigation';
import VersionDetailPanel from '../../songs/VersionDetailPanel';
import BackToSongsButton from '../../songs/BackToSongsButton';
import { useUser } from '../../contexts/UserContext';
import type { Program } from '../types';
import type { SongVersion } from '../../songs/types';
import ProgramSelector from './components/ProgramSelector';
import ProgramStructurePanel from './ProgramStructurePanel';
import EditMetadataButton from './components/EditMetadataButton';
import ImportWithClaudeButton from './components/ImportWithClaudeButton';
import useSignInPrompt from '../../components/useSignInPrompt';
import ProgramEditPanel from './ProgramEditPanel';
import useVersionPanelManager from '../../hooks/useVersionPanelManager';
import Link from 'next/link';
import AssistantPanel, { type AssistantSeed } from '../assistant/AssistantPanel';
import { takeSeed } from '../assistant/storage';
import { useProgram, useProgramData } from '../ProgramDataProvider';
import useProgramFullVersions from '../../hooks/useProgramFullVersions';
import { sendJson } from '@/lib/fetchJson';
import { parseProgramPath } from '../programPaths';
import { collectProgramIds } from '../programTree';

const ASSISTANT_WIDTH = 'min(440px, 42vw)';

// Set on <html> so the layout's view links, outside this component, also make room.
const useReserveRoomForAssistant = (isOpen: boolean) => useEffect(() => {
  document.documentElement.style.setProperty('--assistant-width', isOpen ? ASSISTANT_WIDTH : '0px');
  return () => { document.documentElement.style.removeProperty('--assistant-width'); };
}, [isOpen]);

type ProgramBrowserProps = {
  initialProgramId: string;
};

const ProgramBrowser = ({ initialProgramId }: ProgramBrowserProps) => {
  const pathname = usePathname();
  // The URL is the source of truth, so Back/Forward and links switch programs too.
  const selectedProgramId = parseProgramPath(pathname).programId ?? initialProgramId;
  const { userName, canEdit, canUseClaude, isAdmin } = useUser();
  const { requireSignIn, signInModal, needsSignIn } = useSignInPrompt();
  const showsClaude = canUseClaude || needsSignIn;
  const {
    programs, versions, programMap, versionMap, versionsError,
    refreshAll, refreshVersions, cacheProgram, saveProgramStructure, replaceVersionInPrograms,
  } = useProgramData();
  const [actionError, setActionError] = useState<string | null>(null);
  const [isDetailsOpen, setIsDetailsOpen] = useState(false);
  const [loadingVersionId, setLoadingVersionId] = useState<string | null>(null);
  const [openError, setOpenError] = useState<string | null>(null);
  const openRequest = useRef(0);
  const knownPathname = useRef<string | null>(null);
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
  useReserveRoomForAssistant(isAssistantOpen);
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
      setActionError(null);
    } catch (err) {
      console.error('Failed to update program:', err);
      setActionError(err instanceof Error ? err.message : 'Failed to update program');
    }
  }, [saveProgramStructure]);

  const handleVersionCreated = useCallback(async (newVersion: SongVersion) => {
    const oldVersionId = newVersion.previousVersionId;
    if (oldVersionId && selectedProgramId) {
      await replaceVersionInPrograms(selectedProgramId, oldVersionId, newVersion.id).catch((err) => console.error('Failed to point program at new version:', err));
    }
    await refreshVersions();
  }, [selectedProgramId, replaceVersionInPrograms, refreshVersions]);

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

  // Prefetches every song, so opening one is instant; a song named in the URL arrives with the page.
  const isSongInUrl = !!parseProgramPath(pathname).versionId;
  const { fullVersions } = useProgramFullVersions(selectedProgramId, { waitForServer: isSongInUrl });
  const selectedProgram = useProgram(selectedProgramId);

  const isProgramLocked = useCallback((programId: string): boolean => {
    const program = programMap[programId];
    return program?.locked ?? false;
  }, [programMap]);

  const parentProgram = useMemo(() => {
    if (!selectedProgramId) return null;
    return programs.find((p) => p.programIds.includes(selectedProgramId)) ?? null;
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
    if (!programId || selectedProgramId === programId) return;
    showNothing();
    navigate(`/programs/${programId}`);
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
    const cached = fullVersions[versionId] ?? undefined;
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
      const { program: newProgram } = await sendJson<{ program: Program }>('/api/programs', 'POST', { title: trimmedTitle, createdBy: userName, isSubprogram: true });
      cacheProgram(newProgram);
      await saveProgramStructure(parentProgram.id, (saved) => ({
        elementIds: saved.elementIds,
        programIds: saved.programIds.includes(newProgram.id) ? saved.programIds : [...saved.programIds, newProgram.id],
      }));
      setActionError(null);
    } catch (err) {
      console.error('Failed to create subprogram:', err);
      setActionError(err instanceof Error ? err.message : 'Failed to create subprogram');
    }
  }, [programMap, userName, cacheProgram, saveProgramStructure]);

  const handleRemoveSubprogram = useCallback(async (programId: string, subprogramId: string) => {
    try {
      await saveProgramStructure(programId, (saved) => ({
        elementIds: saved.elementIds,
        programIds: saved.programIds.filter((id) => id !== subprogramId),
      }));
      setActionError(null);
    } catch (err) {
      console.error('Failed to remove section:', err);
      setActionError(err instanceof Error ? err.message : 'Failed to remove section');
    }
  }, [saveProgramStructure]);

  // The URL decides what's open, including on mount (Back can restore /programs/X/<song> into a fresh page).
  useEffect(() => {
    if (knownPathname.current === pathname) return;
    knownPathname.current = pathname;
    const { programId, isEdit, versionId } = parseProgramPath(pathname);
    if (!programId) return;
    if (versionId) void openVersion(versionId, { skipUrlUpdate: true });
    else if (isEdit) showProgramDetails();
    else showNothing();
  }, [pathname, showNothing, showProgramDetails, openVersion]);

  if (!programs.length) {
    return (
      <div className="min-h-screen p-4">
        <div className="max-w-5xl mx-auto">
          <p className="text-gray-400">No programs yet.</p>
        </div>
      </div>
    );
  }

  const elementCount = collectProgramIds(selectedProgramId, programMap).reduce((count, id) => count + programMap[id].elementIds.length, 0);
  const canEditProgram = canEdit && !!selectedProgramId && (!isProgramLocked(selectedProgramId) || isAdmin);
  const isPanelOpen = !!loadingVersionId || !!selectedVersion || (isDetailsOpen && canEditProgram);
  const loadingSongTitle = loadingVersionId ? versionMap[loadingVersionId]?.songTitle ?? '' : '';

  const activeSongTitle =
    (selectedVersion && versionMap[selectedVersion.id]?.songTitle) || selectedVersion?.label || '';

  const assistantContext = { programId: selectedProgramId, programTitle: selectedProgram?.title ?? null };

  return (
    <div>
    <div className="px-4 pt-2 pb-16 sm:pt-4 sm:mr-[var(--assistant-width)]">
      <div className="flex flex-col gap-4">
        <div className="flex gap-4 overflow-x-scroll scrollbar-hide w-full sm:overflow-x-visible">
          <div className={`overflow-x-scroll scrollbar-hide sm:overflow-x-visible ${isPanelOpen ? 'hidden xl:block' : ''} w-full xl:w-[640px] xl:shrink-0`}>
            {parentProgram && (
              <div className="text-xs text-gray-400 mb-3">
                Part of <Link href={`/programs/${parentProgram.id}`} className="text-white hover:underline">{parentProgram.title}</Link>
              </div>
            )}
            <div className="flex items-center justify-between mb-8">
              <ProgramSelector
                programs={programs}
                selectedProgramId={selectedProgramId}
                onSelect={handleProgramSelect}
                onProgramCreated={cacheProgram}
              />
            </div>
            {(actionError || openError || versionsError) && <p className="text-sm text-red-400 mb-4">{actionError || openError || versionsError}</p>}
            <ProgramStructurePanel
              program={selectedProgram}
              programMap={programMap}
              versions={versions ?? []}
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
              editMetadataButton={<EditMetadataButton canEdit={canEdit} isLocked={isProgramLocked(selectedProgramId ?? '')} isDetailsOpen={isDetailsOpen} onEditClick={openProgramDetails} />}
            />
            {showsClaude && selectedProgram && (
              <ImportWithClaudeButton program={selectedProgram} canEdit={canEdit} isLocked={isProgramLocked(selectedProgram.id)} compact={elementCount >= 2} onStart={openAssistant} />
            )}
          </div>  
          {loadingVersionId ? (
            <div className="flex-3 flex-grow min-w-0">
              <div className="md:pl-4 w-full min-w-0 lg:p-20 relative xl:max-w-4xl mx-auto overflow-x-hidden">
                <h2 className="font-georgia sm:-ml-8 text-[2.8125rem] sm:text-[3.375rem] leading-tight mt-2 mb-6 sm:my-8 sm:mt-0 flex items-center gap-1 sm:gap-3 text-balance break-words">
                  <BackToSongsButton onClick={handleCloseSong} disabled />
                  <span className="text-gray-400 animate-pulse">{loadingSongTitle.replace(/_/g, ' ') || 'Loading…'}</span>
                </h2>
              </div>
            </div>
          ) : selectedVersion ? (
            <div className="flex-3 flex-grow min-w-0">
              <VersionDetailPanel
                songTitle={activeSongTitle.replace(/_/g, ' ')}
                songCreatedBy={versionMap[selectedVersion.id]?.songCreatedBy ?? null}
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
                      <>, or <button type="button" onClick={openProgramDetails} className="underline hover:text-white">edit the program&apos;s metadata</button></>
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
          <AssistantPanel context={assistantContext} seed={assistantSeed} onChanged={refreshAll} onClose={() => setIsAssistantOpen(false)} />
        </aside>
      )}
    </div>
  );
};

export default ProgramBrowser;
