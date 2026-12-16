import type { VersionOption } from '@/app/programs/types';

/** The version fields the feedback views read. */
export type FeedbackVersion = Pick<VersionOption, 'id' | 'songId' | 'label' | 'songTitle' | 'createdAt' | 'tags'>;

/** A vote row as stored (snake_case). */
export type FeedbackVote = {
  version_id: string;
  weight: number;
  type: string;
  category: string;
  created_at: string;
};

/** A comment row as stored (snake_case). */
export type FeedbackComment = {
  id: string;
  version_id: string;
  content: string;
  user_id: string | null;
  created_at: string;
};

/** Public vote record (camelCase); user_id is never sent from the API, for privacy. */
export type VoteRecord = {
  id: string;
  weight: number;
  type: string;
  versionId: string;
  songId: string;
  createdAt: string;
  category: string;
};
