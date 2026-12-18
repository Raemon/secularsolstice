'use client';

import { useCallback, useState } from 'react';
import { postNewVersion, validateNewVersion } from '../songs/useCreateVersion';
import type { SongVersion } from '../songs/types';
import useSongVersionPanel from './useSongVersionPanel';

type ResolveSongContext = (selectedVersion: SongVersion | null) => {
  songId: string | null;
  previousVersionId?: string | null;
};

type VersionSelectionOptions = {
  initialVersion?: SongVersion;
  skipUrlUpdate?: boolean;
};

type UseVersionPanelManagerOptions = {
  userName: string | null;
  getBasePath: () => string;
  resolveSongContext: ResolveSongContext;
  // replacedVersionId is the version that was open in the editor. The new version's own previousVersionId can
  // differ from it, since a save continues the file's newest version.
  onVersionCreated?: (version: SongVersion, replacedVersionId: string | null) => Promise<void> | void;
  onVersionArchived?: (version: SongVersion) => Promise<void> | void;
};

const useVersionPanelManager = ({
  userName,
  getBasePath,
  resolveSongContext,
  onVersionCreated,
  onVersionArchived,
}: UseVersionPanelManagerOptions) => {
  const panelState = useSongVersionPanel();
  const {
    selectedVersion,
    newVersionForm,
    selectVersionById,
    clearSelection,
    startEditingVersion,
    cancelEditing,
    updateForm,
  } = panelState;

  const [panelError, setPanelError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isArchiving, setIsArchiving] = useState(false);
  const resetPanelError = useCallback(() => setPanelError(null), []);

  const pushHistory = useCallback(
    (path: string) => {
      if (typeof window !== 'undefined') {
        window.history.pushState(null, '', path);
      }
    },
    [],
  );

  const handleVersionClick = useCallback(
    async (versionId: string, options?: VersionSelectionOptions) => {
      if (!versionId) {
        return;
      }

      if (selectedVersion?.id === versionId) {
        clearSelection();
        setPanelError(null);
        if (!options?.skipUrlUpdate) {
          pushHistory(getBasePath());
        }
        return;
      }

      setPanelError(null);
      const version = await selectVersionById(versionId, {
        initialVersion: options?.initialVersion,
        onError: (message) => setPanelError(message),
      });

      if (version && !options?.skipUrlUpdate) {
        pushHistory(`${getBasePath()}/${versionId}`);
      }
    },
    [selectedVersion?.id, clearSelection, selectVersionById, getBasePath, pushHistory],
  );

  const handleClosePanel = useCallback(() => {
    clearSelection();
    resetPanelError();
    pushHistory(getBasePath());
  }, [clearSelection, getBasePath, pushHistory, resetPanelError]);

  const handleCreateVersionClick = useCallback(() => {
    if (!selectedVersion) {
      return;
    }
    startEditingVersion(selectedVersion);
    setPanelError(null);
  }, [selectedVersion, startEditingVersion]);

  const handleCancelCreateVersion = useCallback(() => {
    cancelEditing();
    resetPanelError();
  }, [cancelEditing, resetPanelError]);

  const handleFormChange = useCallback(
    (updates: Partial<typeof newVersionForm>) => {
      resetPanelError();
      updateForm(updates);
    },
    [resetPanelError, updateForm],
  );

  const handleSubmitVersion = useCallback(async () => {
    const validationError = validateNewVersion(newVersionForm, userName);
    if (validationError) {
      setPanelError(validationError);
      return;
    }

    const { songId, previousVersionId } = resolveSongContext(selectedVersion);
    if (!songId) {
      setPanelError('Could not determine song ID for this version');
      return;
    }

    setIsSubmitting(true);
    resetPanelError();

    try {
      const version = await postNewVersion({ songId, form: newVersionForm, previousVersionId: previousVersionId || null, userName });

      cancelEditing();
      await onVersionCreated?.(version, previousVersionId || null);
      await selectVersionById(version.id, { initialVersion: version });
      pushHistory(`${getBasePath()}/${version.id}`);
    } catch (err) {
      console.error('Error creating version:', err);
      setPanelError(err instanceof Error ? err.message : 'Failed to create version');
    } finally {
      setIsSubmitting(false);
    }
  }, [
    newVersionForm,
    userName,
    resolveSongContext,
    selectedVersion,
    cancelEditing,
    onVersionCreated,
    selectVersionById,
    pushHistory,
    getBasePath,
    resetPanelError,
  ]);

  const handleArchiveVersion = useCallback(async () => {
    if (!selectedVersion) {
      return;
    }

    // Archiving saves a new version with the flag flipped, so it needs no confirmation: the same button undoes it.
    const archived = !selectedVersion.archived;
    setIsArchiving(true);
    resetPanelError();

    try {
      const response = await fetch(`/api/songs/versions/${selectedVersion.id}/archive`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ archived }),
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error || 'Failed to archive version');
      }

      await onVersionArchived?.(selectedVersion);
      clearSelection();
      pushHistory(getBasePath());
    } catch (err) {
      console.error('Error archiving version:', err);
      setPanelError(err instanceof Error ? err.message : 'Failed to archive version');
    } finally {
      setIsArchiving(false);
    }
  }, [selectedVersion, onVersionArchived, clearSelection, pushHistory, getBasePath, resetPanelError]);

  return {
    ...panelState,
    panelError,
    isSubmitting,
    isArchiving,
    resetPanelError,
    handleVersionClick,
    handleClosePanel,
    handleCreateVersionClick,
    handleCancelCreateVersion,
    handleFormChange,
    handleSubmitVersion,
    handleArchiveVersion,
  };
};

export type { VersionSelectionOptions };
export default useVersionPanelManager;

