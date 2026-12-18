'use client';

import useCombinedChangelogProgressiveLoad from '@/app/hooks/useCombinedChangelogProgressiveLoad';
import CombinedChangelogList from '@/app/changelog/CombinedChangelogList';
import PageTitle from '../../components/PageTitle';

const UserChangelog = ({username}: {username: string}) => {
  const { items, loading, loadingMore, error, hasMore, loadMore } = useCombinedChangelogProgressiveLoad({ username });

  if (loading) return <div className="p-4 text-gray-400">Loading changelog...</div>;
  if (error && items.length === 0) return <div className="p-4 text-red-400">Error: {error}</div>;

  return (
    <div className="max-w-5xl mx-auto px-3 sm:px-4 pb-4">
      <PageTitle>{username}&apos;s Changes</PageTitle>
      {items.length === 0
        ? <div className="text-gray-400">No changes found for this user.</div>
        : <CombinedChangelogList items={items} loadingMore={loadingMore} hasMore={hasMore} loadMore={loadMore} error={error} />}
    </div>
  );
};

export default UserChangelog;
