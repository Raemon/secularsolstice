'use client';

import { useState } from 'react';
import useProgramChangelogProgressiveLoad, { type ProgramChangelogVersion } from '../../hooks/useProgramChangelogProgressiveLoad';
import ProgramChangelogItem from '../../changelog/ProgramChangelogItem';
import Tooltip from '../../components/Tooltip';
import ConfirmModal from '../../components/ConfirmModal';
import useSignInPrompt from '../../components/useSignInPrompt';
import type { Program } from '../types';

type ProgramChangelogListProps = {
  programId: string;
  canRestore?: boolean;
  onRestored?: (program: Program) => void;
};

const describeVersion = (version: ProgramChangelogVersion) =>
  `"${version.title || 'Untitled'}" from ${new Date(version.createdAt).toLocaleString()}${version.createdBy ? ` by ${version.createdBy}` : ''}`;

const RestoreButton = ({disabled, isRestoring, needsSignIn, onClick}: {disabled: boolean; isRestoring: boolean; needsSignIn: boolean; onClick: () => void}) => (
  <Tooltip
    content={needsSignIn ? 'Log in to restore' : 'Make this the current version. Nothing is deleted: today’s version stays in the changelog and can be restored too.'}
    placement="left"
  >
    <button type="button" onClick={onClick} disabled={disabled} className="text-gray-400 hover:text-white hover:underline disabled:opacity-50">
      {isRestoring ? 'restoring…' : 'restore'}
    </button>
  </Tooltip>
);

const ProgramChangelogList = ({ programId, canRestore = false, onRestored }: ProgramChangelogListProps) => {
  const { versions, loading: changelogLoading, loadingMore, error: changelogError, hasMore, loadMore, refetch } = useProgramChangelogProgressiveLoad({ programId });
  const { requireSignIn, signInModal, needsSignIn } = useSignInPrompt();
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [pendingRestore, setPendingRestore] = useState<ProgramChangelogVersion | null>(null);
  const [restoreError, setRestoreError] = useState<string | null>(null);

  const restore = async (version: ProgramChangelogVersion) => {
    setPendingRestore(null);
    setRestoringId(version.id);
    setRestoreError(null);
    try {
      const response = await fetch(`/api/programs/${programId}/restore`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ programVersionId: version.id }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || 'Failed to restore version');
      onRestored?.(data.program);
      await refetch();
    } catch (err) {
      setRestoreError(err instanceof Error ? err.message : 'Failed to restore version');
    } finally {
      setRestoringId(null);
    }
  };

  return (
    <div className="mt-8 pt-8 border-t border-gray-700">
      <h3 className="text-xl font-georgia mb-1 text-gray-100">Changelog</h3>
      {canRestore && versions.length > 1 && (
        <p className="text-xs text-gray-400 mb-4">Restoring an older version adds it as a new version, so nothing is lost.</p>
      )}
      {restoreError && <div className="text-red-500 text-sm mb-2">{restoreError}</div>}
      {changelogLoading ? (
        <div className="text-gray-400 text-sm">Loading changelog...</div>
      ) : changelogError ? (
        <div className="text-red-500 text-sm">Error: {changelogError}</div>
      ) : versions.length === 0 ? (
        <div className="text-gray-400 text-sm">No changelog entries</div>
      ) : (
        <div className="max-w-full">
          {versions.map((version, index) => (
            <ProgramChangelogItem
              key={version.id}
              version={version}
              compact={true}
              isCurrent={index === 0}
              restoreControl={canRestore && index > 0 && (
                <RestoreButton
                  disabled={restoringId !== null}
                  isRestoring={restoringId === version.id}
                  needsSignIn={needsSignIn}
                  onClick={() => requireSignIn(() => setPendingRestore(version))}
                />
              )}
            />
          ))}
          {loadingMore && <span className="text-xs text-gray-400">loading...</span>}
          {hasMore && !loadingMore && (
            <button onClick={loadMore} className="text-xs text-gray-400 hover:text-white mt-2">load more...</button>
          )}
        </div>
      )}
      {pendingRestore && (
        <ConfirmModal
          message={<>Restore {describeVersion(pendingRestore)}?<p className="mt-2 text-sm text-gray-400">This adds a new version with that title, songs and details. The current version stays in the changelog, so you can undo this by restoring it.</p></>}
          confirmLabel="Restore"
          onConfirm={() => restore(pendingRestore)}
          onCancel={() => setPendingRestore(null)}
        />
      )}
      {signInModal}
    </div>
  );
};

export default ProgramChangelogList;
