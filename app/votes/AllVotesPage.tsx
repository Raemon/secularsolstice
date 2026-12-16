'use client';

import SongActivityFeed, { SongActivityItem } from '../components/SongActivityFeed';

interface Vote extends SongActivityItem {
  weight: number;
  type: string;
  category: string;
}

const AllVotesPage = () => (
  <SongActivityFeed<Vote>
    endpoint="/api/votes"
    noun="votes"
    title="All Votes"
    renderBody={(vote) => (
      <>
        <div className="text-sm text-gray-300 mb-2">{`${vote.type} (${vote.weight > 0 ? '+' : ''}${vote.weight})`}</div>
        <div className="text-xs text-gray-400">{vote.category}</div>
      </>
    )}
  />
);

export default AllVotesPage;
