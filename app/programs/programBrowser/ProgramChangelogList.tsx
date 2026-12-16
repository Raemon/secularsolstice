'use client';

import { useEffect } from 'react';
import useProgramChangelogProgressiveLoad from '../../hooks/useProgramChangelogProgressiveLoad';
import ProgramChangelogItem from '../../changelog/ProgramChangelogItem';
import InlineListError from '../../components/InlineListError';

type ProgramChangelogListProps = {
  programId: string;
};

const ProgramChangelogList = ({ programId }: ProgramChangelogListProps) => {
  const { versions, loading: changelogLoading, loadingMore, error: changelogError, hasMore, loadMore } = useProgramChangelogProgressiveLoad({ programId });

  return (
    <div className="mt-8 pt-8 border-t border-gray-700">
      <h3 className="text-xl font-georgia mb-4 text-gray-100">Changelog</h3>
      {changelogLoading ? (
        <div className="text-gray-400 text-sm">Loading changelog...</div>
      ) : changelogError && versions.length === 0 ? (
        <div className="text-red-400 text-sm">Error: {changelogError}</div>
      ) : versions.length === 0 ? (
        <div className="text-gray-400 text-sm">No changelog entries</div>
      ) : (
        <div className="max-w-full">
          {versions.map((version) => <ProgramChangelogItem key={version.id} version={version} compact={true} />)}
          {loadingMore && <span className="text-xs text-gray-400">loading...</span>}
          <InlineListError error={changelogError} />
          {hasMore && !loadingMore && (
            <button onClick={loadMore} className="text-xs text-gray-400 hover:text-white mt-2">load more...</button>
          )}
        </div>
      )}
    </div>
  );
};

export default ProgramChangelogList;
