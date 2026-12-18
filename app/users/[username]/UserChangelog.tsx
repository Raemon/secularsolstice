'use client';

import useCombinedChangelogProgressiveLoad from '@/app/hooks/useCombinedChangelogProgressiveLoad';
import SongChangelogItem from '@/app/changelog/SongChangelogItem';
import ProgramChangelogItem from '@/app/changelog/ProgramChangelogItem';

const UserChangelog = ({username}: {username: string}) => {
  const { items, loading, loadingMore, error, hasMore, loadMore } = useCombinedChangelogProgressiveLoad({ username });

  if (loading) return <div className="p-4 text-gray-400">Loading changelog...</div>;
  if (error) return <div className="p-4 text-red-500">Error: {error}</div>;

  return (
    <div className="max-w-5xl mx-auto px-3 sm:px-4 py-4">
      <h1 className="text-3xl font-georgia mb-4 text-gray-100">{username}&apos;s Changes</h1>
      {items.length === 0 ? (
        <div className="text-gray-400">No changes found for this user.</div>
      ) : (
        <div className="max-w-full">
          {items.map((item) => item.type === 'song'
            ? <SongChangelogItem key={`s-${item.data.id}`} version={item.data} showType />
            : <ProgramChangelogItem key={`p-${item.data.id}`} version={item.data} showType />)}
          {loadingMore && <span className="text-xs text-gray-400">loading...</span>}
          {hasMore && !loadingMore && (
            <button onClick={loadMore} className="text-xs text-gray-400 hover:text-white mt-2 py-2">load more...</button>
          )}
        </div>
      )}
    </div>
  );
};

export default UserChangelog;
