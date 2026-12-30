import sumBy from 'lodash/sumBy';
import sql from './db';

export type VoteRecord = {
  id: string;
  weight: number;
  type: string;
  versionId: string;
  songId: string;
  createdAt: string;
  category: string;
  userId?: string;
};

export type PublicVoteRecord = {
  id: string;
  weight: number;
  type: string;
  versionId: string;
  songId: string;
  createdAt: string;
  category: string;
};

// Returns votes WITHOUT user_id for privacy - use for public API responses
export const listVotesForVersion = async (versionId: string, category?: string): Promise<PublicVoteRecord[]> => {
  const rows = await sql`
    select
      id,
      weight,
      type,
      version_id as "versionId",
      song_id as "songId",
      created_at as "createdAt",
      category
    from votes
    where version_id = ${versionId} and retracted_at is null
      ${category ? sql`and category = ${category}` : sql``}
    order by created_at asc
  `;
  return rows as PublicVoteRecord[];
};

export const upsertVote = async (params: { versionId: string; songId: string; userId: string; weight: number; type: string; category: string }): Promise<VoteRecord> => {
  const rows = await sql`
    insert into votes (user_id, weight, type, version_id, song_id, category)
    values (${params.userId}, ${params.weight}, ${params.type}, ${params.versionId}, ${params.songId}, ${params.category})
    on conflict (version_id, user_id, category) where user_id is not null do update
      set weight = excluded.weight,
          type = excluded.type,
          song_id = excluded.song_id,
          created_at = now(),
          retracted_at = null
    returning id, weight, type, version_id as "versionId", song_id as "songId", created_at as "createdAt", category
  `;
  return (rows as VoteRecord[])[0];
};

/** Takes a vote back. Its row stays, marked retracted and left out of every count; voting again brings it back. */
export const retractVote = async (versionId: string, userId: string, category: string): Promise<void> => {
  await sql`
    update votes set retracted_at = now()
    where version_id = ${versionId}
      and user_id = ${userId}
      and category = ${category}
      and retracted_at is null
  `;
};

export const getVotesSummary = async (versionId: string, category?: string, currentUserId?: string): Promise<{ votes: PublicVoteRecord[]; total: number; hasVoted: boolean; currentUserVote?: PublicVoteRecord; }> => {
  const votes = await listVotesForVersion(versionId, category);
  const total = sumBy(votes, 'weight');
  
  // Check if current user has voted (if userId provided)
  let hasVoted = false;
  let currentUserVote: PublicVoteRecord | undefined;
  if (currentUserId) {
    // Query excludes user_id for privacy
    const userVoteById = await sql`
      select id, weight, type, version_id as "versionId", song_id as "songId", created_at as "createdAt", category
      from votes
      where version_id = ${versionId}
        and user_id = ${currentUserId}
        and retracted_at is null
        ${category ? sql`and category = ${category}` : sql``}
      limit 1
    `;
    if (userVoteById.length > 0) {
      hasVoted = true;
      currentUserVote = userVoteById[0] as PublicVoteRecord;
    }
  }
  
  return { votes, total, hasVoted, currentUserVote };
};
