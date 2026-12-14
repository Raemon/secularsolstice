'use client';

import useChangelogProgressiveLoad from '@/app/hooks/useChangelogProgressiveLoad';
import SongChangelogItem from './SongChangelogItem';

const SongChangelogList = ({songId, filename, compact = false, viewingVersionId}: {songId?: string; filename?: string; compact?: boolean; viewingVersionId?: string} = {}) => {
  const { versions, loading, loadingMore, error, hasMore, loadMore } = useChangelogProgressiveLoad({ songId, filename });

  if (loading) return <div className={compact ? "text-gray-400 text-xs" : "p-4 text-gray-400"}>Loading changelog...</div>;
  if (error) return <div className={compact ? "text-red-500 text-xs" : "p-4 text-red-500"}>Error: {error}</div>;
  if (compact && versions.length === 0) return null;

  return (
    <div className={compact ? "max-w-full" : "p-4 max-w-5xl mx-auto"}>
      {!compact && <h1 className="text-3xl font-georgia mb-4 text-gray-100">Changelog</h1>}
      <div className="max-w-full">
        {versions.map((version, index) => (
          <SongChangelogItem
            key={version.id}
            version={version}
            compact={compact}
            isCurrent={!!filename && index === 0}
            isViewing={version.id === viewingVersionId}
          />
        ))}
        {loadingMore && <span className="text-xs text-gray-400">loading...</span>}
        {!compact && hasMore && !loadingMore && (
          <button onClick={loadMore} className="text-xs text-gray-400 hover:text-white mt-2">load more...</button>
        )}
      </div>
    </div>
  );
};

export default SongChangelogList;
