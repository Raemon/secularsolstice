'use client';

import { useState } from 'react';
import useCombinedChangelogProgressiveLoad from '@/app/hooks/useCombinedChangelogProgressiveLoad';
import SongChangelogItem from './SongChangelogItem';
import ProgramChangelogItem from './ProgramChangelogItem';
import PageTitle from '../components/PageTitle';
import InlineListError from '../components/InlineListError';

const ChangelogPage = () => {
  const [hideImport, setHideImport] = useState(true);
  const { items, loading, loadingMore, error, hasMore, loadMore } = useCombinedChangelogProgressiveLoad(
    hideImport ? 'secularsolstice-import' : undefined
  );

  if (loading) return <div className="p-4 text-gray-400">Loading changelog...</div>;
  if (error && items.length === 0) return <div className="p-4 text-red-400">Error: {error}</div>;

  return (
    <div className="max-w-5xl mx-auto px-3 sm:px-4">
      <PageTitle>Changelog</PageTitle>
      <label className="flex justify-center items-center gap-2 text-xs text-gray-400 mb-6 cursor-pointer">
        <input type="checkbox" checked={hideImport} onChange={(e) => setHideImport(e.target.checked)} className="accent-gray-500" />
        Hide secularsolstice-import
      </label>
      <div className="max-w-full">
        {items.map((item) => {
          if (item.type === 'song') {
            return <SongChangelogItem key={`s-${item.data.id}`} version={item.data} showType />;
          } else {
            return <ProgramChangelogItem key={`p-${item.data.id}`} version={item.data} showType />;
          }
        })}
        {loadingMore && <span className="text-xs text-gray-400">loading...</span>}
        <InlineListError error={error} />
        {hasMore && !loadingMore && (
          <button onClick={loadMore} className="text-xs text-gray-400 hover:text-white mt-2 py-2">load more...</button>
        )}
      </div>
    </div>
  );
};

export default ChangelogPage;
