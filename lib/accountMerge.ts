import sql from './db';
import { isReservedUsername } from './reservedUsernames';

type AccountRow = { id: string; username: string | null; is_guest: boolean };

const getAccount = async (userId: string) => {
  const rows = await sql`
    SELECT id, username, (password_hash IS NULL AND google_sub IS NULL AND ever_set_username = false AND is_admin = false AND is_ai = false) AS is_guest
    FROM users WHERE id = ${userId}
  `;
  return rows[0] as AccountRow | undefined;
};

const renameAuthorshipQueries = (fromUsername: string, toUsername: string) => isReservedUsername(fromUsername) ? [] : [
  sql`UPDATE comments SET created_by = ${toUsername} WHERE created_by = ${fromUsername}`,
  sql`UPDATE songs SET created_by = ${toUsername} WHERE created_by = ${fromUsername}`,
  sql`UPDATE song_versions SET created_by = ${toUsername} WHERE created_by = ${fromUsername}`,
  sql`UPDATE programs SET created_by = ${toUsername} WHERE created_by = ${fromUsername}`,
  sql`UPDATE program_versions SET created_by = ${toUsername} WHERE created_by = ${fromUsername}`,
];

/** Moves everything a guest did on this browser into the account they just signed in to, then deletes the guest. */
export const mergeGuestInto = async (guestId: string | null | undefined, targetId: string) => {
  if (!guestId || guestId === targetId) return;
  const [guest, target] = await Promise.all([getAccount(guestId), getAccount(targetId)]);
  if (!guest?.is_guest || !target) return;

  await sql.transaction([
    sql`
      DELETE FROM votes g USING votes t
      WHERE g.user_id = ${guestId} AND t.user_id = ${targetId}
        AND g.version_id = t.version_id AND g.category = t.category
    `,
    sql`UPDATE votes SET user_id = ${targetId} WHERE user_id = ${guestId}`,
    sql`UPDATE comments SET user_id = ${targetId} WHERE user_id = ${guestId}`,
    ...(guest.username && target.username ? renameAuthorshipQueries(guest.username, target.username) : []),
    sql`
      UPDATE users SET performed_program_ids = ARRAY(
        SELECT DISTINCT unnest(performed_program_ids || (SELECT performed_program_ids FROM users WHERE id = ${guestId}))
      ) WHERE id = ${targetId}
    `,
    sql`DELETE FROM users WHERE id = ${guestId}`,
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
      WHERE id = ${guestId} AND password_hash IS NULL AND google_sub IS NULL AND is_admin = false AND is_ai = false
      RETURNING id
    `,
  ]);
  return (results[results.length - 1] as { id: string }[])[0]?.id;
};
