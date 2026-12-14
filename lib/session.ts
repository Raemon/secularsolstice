import { createHmac, timingSafeEqual } from 'crypto';
import { NextResponse } from 'next/server';
import sql from '@/lib/db';

// Who is asking, proved by a token signed with SESSION_SECRET. User ids are not secret (they have appeared in public API
// responses), so a route must never take the acting user from a query parameter or a request body.
// The signature also covers the account's password hash and Google id, so changing either ends its earlier sessions.

export const SESSION_COOKIE = 'session';
const DAY_SECONDS = 24 * 60 * 60;
const LIFETIME_SECONDS = { session: 90 * DAY_SECONDS, mcp: 365 * DAY_SECONDS };
const MIN_SECRET_LENGTH = 32;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type TokenPurpose = keyof typeof LIFETIME_SECONDS;
type Account = { id: string; username: string | null; is_admin: boolean; password_hash: string | null; google_sub: string | null };

export type SessionUser = { id: string; username: string | null; isAdmin: boolean };

const getSecret = () => {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < MIN_SECRET_LENGTH) {
    throw new Error(`SESSION_SECRET must be set to at least ${MIN_SECRET_LENGTH} characters (try: openssl rand -hex 32)`);
  }
  return secret;
};

const getAccount = async (userId: string): Promise<Account | undefined> => {
  const rows = await sql`SELECT id, username, is_admin, password_hash, google_sub FROM users WHERE id = ${userId}`;
  return rows[0] as Account | undefined;
};

const sign = (payload: string, account: Account) =>
  createHmac('sha256', getSecret()).update(JSON.stringify([payload, account.password_hash, account.google_sub])).digest();

export const createToken = async (userId: string, purpose: TokenPurpose): Promise<string> => {
  const account = await getAccount(userId);
  if (!account) throw new Error('Cannot create a token for a user that does not exist');
  const expiresAt = Math.floor(Date.now() / 1000) + LIFETIME_SECONDS[purpose];
  const payload = `${purpose}.${account.id}.${expiresAt}`;
  return `${payload}.${sign(payload, account).toString('base64url')}`;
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
  return { id: account.id, username: account.username, isAdmin: account.is_admin && canLogIn };
};

/** The logged-in user, from the session cookie. */
export const getSessionUser = async (request: Request): Promise<SessionUser | null> => {
  const cookies = request.headers.get('cookie')?.split(';') ?? [];
  const prefix = `${SESSION_COOKIE}=`;
  const token = cookies.map(c => c.trim()).find(c => c.startsWith(prefix))?.slice(prefix.length);
  return token ? readToken(token, 'session') : null;
};

export const getSessionUserId = async (request: Request): Promise<string | null> => (await getSessionUser(request))?.id ?? null;

const cookieOptions = { httpOnly: true, sameSite: 'lax' as const, secure: process.env.NODE_ENV === 'production', path: '/' };

export const startSession = async (response: NextResponse, userId: string): Promise<NextResponse> => {
  response.cookies.set(SESSION_COOKIE, await createToken(userId, 'session'), { ...cookieOptions, maxAge: LIFETIME_SECONDS.session });
  return response;
};

export const endSession = (response: NextResponse): NextResponse => {
  response.cookies.set(SESSION_COOKIE, '', { ...cookieOptions, maxAge: 0 });
  return response;
};
