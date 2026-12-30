import sql from './db';
import { isReservedUsername } from './reservedUsernames';

type AccountRow = { id: string; username: string | null; is_guest: boolean };

const getAccount = async (userId: string) => {
  const rows = await sql`
    SELECT id, username, (password_hash IS NULL AND google_sub IS NULL AND ever_set_username = false AND is_admin = false AND is_ai = false) AS is_guest
    FROM users WHERE id = ${userId} AND merged_into IS NULL
  `;
  return rows[0] as AccountRow | undefined;
};

/** Moves everything signed `fromUsername` to `toUsername`, for an account that is being renamed or merged. */
export const renameAuthorshipQueries = (fromUsername: string, toUsername: string) => isReservedUsername(fromUsername) ? [] : [
  sql`UPDATE comments SET created_by = ${toUsername} WHERE created_by = ${fromUsername}`,
  sql`UPDATE songs SET created_by = ${toUsername} WHERE created_by = ${fromUsername}`,
  sql`UPDATE song_versions SET created_by = ${toUsername} WHERE created_by = ${fromUsername}`,
  sql`UPDATE programs SET created_by = ${toUsername} WHERE created_by = ${fromUsername}`,
  sql`UPDATE program_versions SET created_by = ${toUsername} WHERE created_by = ${fromUsername}`,
  sql`UPDATE song_changes SET created_by = ${toUsername} WHERE created_by = ${fromUsername}`,
];

/** Moves everything a guest did on this browser into the account they just signed in to. Nothing is deleted: the guest's
 *  row stays, marked as merged into that account (which ends its sessions), and where both had voted on the same
 *  thing the guest's vote stays with the guest, retracted. */
export const mergeGuestInto = async (guestId: string | null | undefined, targetId: string) => {
  if (!guestId || guestId === targetId) return;
  const [guest, target] = await Promise.all([getAccount(guestId), getAccount(targetId)]);
  if (!guest?.is_guest || !target) return;

  await sql.transaction([
    // Where the account took its vote back and the guest's still stands, the guest's is the one that counts
    sql`
      UPDATE votes t SET weight = g.weight, type = g.type, created_at = g.created_at, retracted_at = NULL
      FROM votes g
      WHERE g.user_id = ${guestId} AND t.user_id = ${targetId}
        AND g.version_id = t.version_id AND g.category = t.category
        AND g.retracted_at IS NULL AND t.retracted_at IS NOT NULL
    `,
    sql`
      UPDATE votes g SET retracted_at = now()
      FROM votes t
      WHERE g.user_id = ${guestId} AND t.user_id = ${targetId}
        AND g.version_id = t.version_id AND g.category = t.category
        AND g.retracted_at IS NULL
    `,
    sql`
      UPDATE votes g SET user_id = ${targetId}
      WHERE g.user_id = ${guestId} AND NOT EXISTS (
        SELECT 1 FROM votes t WHERE t.user_id = ${targetId} AND t.version_id = g.version_id AND t.category = g.category
      )
    `,
    sql`UPDATE comments SET user_id = ${targetId} WHERE user_id = ${guestId}`,
    ...(guest.username && target.username ? renameAuthorshipQueries(guest.username, target.username) : []),
    // The account recorded behind each of the guest's edits, which is what ownership goes by
    sql`UPDATE songs SET created_by_user_id = ${targetId} WHERE created_by_user_id = ${guestId}`,
    sql`UPDATE song_versions SET created_by_user_id = ${targetId} WHERE created_by_user_id = ${guestId}`,
    sql`UPDATE song_changes SET created_by_user_id = ${targetId} WHERE created_by_user_id = ${guestId}`,
    sql`UPDATE programs SET created_by_user_id = ${targetId} WHERE created_by_user_id = ${guestId}`,
    sql`UPDATE program_versions SET created_by_user_id = ${targetId} WHERE created_by_user_id = ${guestId}`,
    sql`
      UPDATE users SET performed_program_ids = ARRAY(
        SELECT DISTINCT unnest(performed_program_ids || (SELECT performed_program_ids FROM users WHERE id = ${guestId}))
      ) WHERE id = ${targetId}
    `,
    sql`UPDATE users SET merged_into = ${targetId} WHERE id = ${guestId}`,
  ]);
};

/** Turns the browser's guest account into a Google account in place, keeping its history under the new name. */
export const claimGuestWithGoogle = async (guestId: string, google: { sub: string; email: string | null }, username: string) => {
  const guest = await getAccount(guestId);
  if (!guest?.is_guest) return undefined;
  const results = await sql.transaction([
    ...(guest.username ? renameAuthorshipQueries(guest.username, username) : []),
    sql`
      UPDATE users
      SET google_sub = ${google.sub}, email = ${google.email}, username = ${username}, ever_set_username = true
      WHERE id = ${guestId} AND password_hash IS NULL AND google_sub IS NULL AND is_admin = false AND is_ai = false AND merged_into IS NULL
      RETURNING id
    `,
  ]);
  return (results[results.length - 1] as { id: string }[])[0]?.id;
};
