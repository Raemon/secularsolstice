import { CombinedChangelogItem } from '@/app/hooks/useCombinedChangelogProgressiveLoad';
import SongChangelogItem from './SongChangelogItem';
import ProgramChangelogItem from './ProgramChangelogItem';
import InlineListError from '../components/InlineListError';

type Props = { items: CombinedChangelogItem[]; error: string | null; loadingMore: boolean; hasMore: boolean; loadMore: () => void };

const CombinedChangelogList = ({items, error, loadingMore, hasMore, loadMore}: Props) => (
  <div className="max-w-full">
    {items.map((item) => item.type === 'song'
      ? <SongChangelogItem key={`s-${item.data.id}`} version={item.data} showType />
      : <ProgramChangelogItem key={`p-${item.data.id}`} version={item.data} showType />)}
    {loadingMore && <span className="text-xs text-gray-400">loading...</span>}
    <InlineListError error={error} />
    {hasMore && !loadingMore && (
      <button onClick={loadMore} className="text-xs text-gray-400 hover:text-white mt-2 py-2">load more...</button>
    )}
  </div>
);

export default CombinedChangelogList;
