'use client';

import SongActivityFeed, { SongActivityItem } from '../components/SongActivityFeed';

interface Comment extends SongActivityItem {
  content: string;
}

const AllCommentsPage = () => (
  <SongActivityFeed<Comment>
    endpoint="/api/comments"
    noun="comments"
    title="All Comments"
    renderBody={(comment) => <div className="text-sm text-gray-300 mb-2">{comment.content}</div>}
  />
);

export default AllCommentsPage;
