'use client';

import { useCallback, useRef, useState } from 'react';
import type { SongVersion } from '../songs/types';
import { PREFILLED_BPM, emptyVersionForm, versionToForm, type VersionForm } from '../songs/versionForm';

type SelectVersionOptions = {
  initialVersion?: SongVersion;
  onError?: (message: string) => void;
};

const useSongVersionPanel = () => {
  const [selectedVersion, setSelectedVersion] = useState<SongVersion | null>(null);
  const [previousVersions, setPreviousVersions] = useState<SongVersion[]>([]);
  const [isExpandedPreviousVersions, setIsExpandedPreviousVersions] = useState(false);
  const [isCreatingVersion, setIsCreatingVersion] = useState(false);
  const [newVersionForm, setNewVersionForm] = useState<VersionForm>(emptyVersionForm);
  const latestSelectRequest = useRef(0);

  // Resolves to null, changing nothing, when a later selection or clearSelection superseded this one.
  const selectVersionById = useCallback(async (versionId: string, options?: SelectVersionOptions) => {
    const request = ++latestSelectRequest.current;
    const isStale = () => request !== latestSelectRequest.current;
    if (options?.initialVersion) {
      setSelectedVersion(options.initialVersion);
      setPreviousVersions([]);
    }
    setIsExpandedPreviousVersions(false);
    setIsCreatingVersion(false);
    try {
      const response = await fetch(`/api/songs/versions/${versionId}?includeContent=true`);
      if (!response.ok) {
        throw new Error('Failed to load version details');
      }
      const data = await response.json();
      if (isStale()) return null;
      setPreviousVersions(data.previousVersions || []);
      if (data.version) {
        setSelectedVersion(data.version as SongVersion);
        return data.version as SongVersion;
      }
    } catch (err) {
      if (isStale()) return null;
      console.error('Error loading version details:', err);
      setPreviousVersions([]);
      if (options?.onError) {
        options.onError(err instanceof Error ? err.message : 'Failed to load version');
      }
    }
    return null;
  }, []);

  const clearSelection = useCallback(() => {
    latestSelectRequest.current++;
    setSelectedVersion(null);
    setPreviousVersions([]);
    setIsExpandedPreviousVersions(false);
    setIsCreatingVersion(false);
  }, []);

  const togglePreviousVersions = useCallback(() => {
    setIsExpandedPreviousVersions((prev) => !prev);
  }, []);

  const startEditingVersion = useCallback((version: SongVersion) => {
    setNewVersionForm({ ...versionToForm(version, version.content || ''), bpm: version.bpm || PREFILLED_BPM });
    setIsCreatingVersion(true);
  }, []);

  const cancelEditing = useCallback(() => {
    setIsCreatingVersion(false);
    setNewVersionForm(emptyVersionForm);
  }, []);

  const updateForm = useCallback((updates: Partial<VersionForm>) => {
    setNewVersionForm((prev) => ({ ...prev, ...updates }));
  }, []);

  return {
    selectedVersion,
    previousVersions,
    isExpandedPreviousVersions,
    isCreatingVersion,
    newVersionForm,
    selectVersionById,
    clearSelection,
    togglePreviousVersions,
    startEditingVersion,
    cancelEditing,
    updateForm,
    setSelectedVersion,
    setPreviousVersions,
    setIsCreatingVersion,
  };
};

export default useSongVersionPanel;
