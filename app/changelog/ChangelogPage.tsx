'use client';

import { useState } from 'react';
import useCombinedChangelogProgressiveLoad from '@/app/hooks/useCombinedChangelogProgressiveLoad';
import CombinedChangelogList from './CombinedChangelogList';
import PageTitle from '../components/PageTitle';

const ChangelogPage = () => {
  const [hideImport, setHideImport] = useState(true);
  const { items, loading, loadingMore, error, hasMore, loadMore } = useCombinedChangelogProgressiveLoad(
    { excludeUsername: hideImport ? 'secularsolstice-import' : undefined }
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
      <CombinedChangelogList items={items} loadingMore={loadingMore} hasMore={hasMore} loadMore={loadMore} error={error} />
    </div>
  );
};

export default ChangelogPage;
