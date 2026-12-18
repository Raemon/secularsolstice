import { createHmac, timingSafeEqual } from 'crypto';
import { NextResponse } from 'next/server';
import { cookies } from 'next/headers';
import sql from '@/lib/db';
import { UUID } from '@/lib/uuid';

// Who is asking, proved by a token signed with SESSION_SECRET. User ids are not secret (they have appeared in public API
// responses), so a route must never take the acting user from a query parameter or a request body.
// The signature also covers the account's password hash and Google id, so changing either ends its earlier sessions.

export const SESSION_COOKIE = 'session';
const DAY_SECONDS = 24 * 60 * 60;
const LIFETIME_SECONDS = { session: 90 * DAY_SECONDS, mcp: 365 * DAY_SECONDS };
const MIN_SECRET_LENGTH = 32;

type TokenPurpose = keyof typeof LIFETIME_SECONDS;
export type Credentials = { password_hash: string | null; google_sub: string | null };
type Account = Credentials & { id: string; username: string | null; is_admin: boolean; is_ai: boolean; ever_set_username: boolean };

/** `credentials` are for issuing further tokens; never send them to the browser. */
export type SessionUser = { id: string; username: string | null; isAdmin: boolean; isAi: boolean; credentials: Credentials };

export const GUEST_CREDENTIALS: Credentials = { password_hash: null, google_sub: null };

const getSecret = () => {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < MIN_SECRET_LENGTH) {
    throw new Error(`SESSION_SECRET must be set to at least ${MIN_SECRET_LENGTH} characters (try: openssl rand -hex 32)`);
  }
  return secret;
};

const getAccount = async (userId: string): Promise<Account | undefined> => {
  // A guest account that was merged into a real one is kept for the record and can't be used again
  const rows = await sql`SELECT id, username, is_admin, is_ai, ever_set_username, password_hash, google_sub FROM users WHERE id = ${userId} AND merged_into IS NULL`;
  return rows[0] as Account | undefined;
};

const sign = (payload: string, credentials: Credentials) =>
  createHmac('sha256', getSecret()).update(JSON.stringify([payload, credentials.password_hash, credentials.google_sub])).digest();

/** Pass the credentials the caller was checked against, not freshly read ones: if a guest's account gains a password
 *  between that check and this call, the guest's token must not work for it. */
export const createToken = (userId: string, purpose: TokenPurpose, credentials: Credentials): string => {
  const expiresAt = Math.floor(Date.now() / 1000) + LIFETIME_SECONDS[purpose];
  const payload = `${purpose}.${userId}.${expiresAt}`;
  return `${payload}.${sign(payload, credentials).toString('base64url')}`;
};

/** The user a token was issued to, or null if it is forged, expired, revoked or was issued for something else. */
export const readToken = async (token: string, purpose: TokenPurpose): Promise<SessionUser | null> => {
  const [tokenPurpose, userId, expiresAt, signature] = token.split('.');
  if (tokenPurpose !== purpose || !UUID.test(userId) || !signature || !(Number(expiresAt) * 1000 > Date.now())) return null;
  const account = await getAccount(userId);
  if (!account) return null;
  const expected = sign(`${tokenPurpose}.${userId}.${expiresAt}`, account);
  const received = Buffer.from(signature, 'base64url');
  if (received.length !== expected.length || !timingSafeEqual(received, expected)) return null;
  // A guest's session can be had with just the guest's id, so it never carries admin rights.
  const canLogIn = account.password_hash !== null || account.google_sub !== null;
  // Accounts from when a visitor could pick a name without a password. Nothing proves who holds one, so they can't
  // be used until an admin sets a password on them (scripts/setUserPassword.ts). AI accounts are the server's own.
  if (!canLogIn && account.ever_set_username && !account.is_ai) return null;
  return { id: account.id, username: account.username, isAdmin: account.is_admin && canLogIn, isAi: account.is_ai, credentials: { password_hash: account.password_hash, google_sub: account.google_sub } };
};

/** The logged-in user, from the session cookie. */
export const getSessionUser = async (request: Request): Promise<SessionUser | null> => {
  const cookies = request.headers.get('cookie')?.split(';') ?? [];
  const prefix = `${SESSION_COOKIE}=`;
  const token = cookies.map(c => c.trim()).find(c => c.startsWith(prefix))?.slice(prefix.length);
  return token ? readToken(token, 'session') : null;
};

/** The logged-in user, for server components (which have no Request). */
export const getSessionUserFromCookies = async (): Promise<SessionUser | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return token ? readToken(token, 'session') : null;
};

export const getSessionUserId = async (request: Request): Promise<string | null> => (await getSessionUser(request))?.id ?? null;

const cookieOptions = { httpOnly: true, sameSite: 'lax' as const, secure: process.env.NODE_ENV === 'production', path: '/' };

export const startSession = (response: NextResponse, userId: string, credentials: Credentials): NextResponse => {
  response.cookies.set(SESSION_COOKIE, createToken(userId, 'session', credentials), { ...cookieOptions, maxAge: LIFETIME_SECONDS.session });
  return response;
};

export const endSession = (response: NextResponse): NextResponse => {
  response.cookies.set(SESSION_COOKIE, '', { ...cookieOptions, maxAge: 0 });
  return response;
};
