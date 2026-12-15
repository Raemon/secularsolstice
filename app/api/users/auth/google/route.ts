import { NextRequest, NextResponse } from 'next/server';
import sql from '@/lib/db';
import { claimGuestWithGoogle, mergeGuestInto } from '@/lib/accountMerge';
import { getSessionUserId, startSession } from '@/lib/session';
import { isReservedUsername } from '@/lib/reservedUsernames';

type GoogleProfile = { sub: string; email: string; name: string };

async function verifyGoogleIdToken(credential: string): Promise<GoogleProfile | null> {
  const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;
  if (!clientId) throw new Error('NEXT_PUBLIC_GOOGLE_CLIENT_ID is not set');
  const response = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(credential)}`);
  if (!response.ok) return null;
  const claims = await response.json();
  const issuerIsGoogle = claims.iss === 'accounts.google.com' || claims.iss === 'https://accounts.google.com';
  if (claims.aud !== clientId || !issuerIsGoogle || claims.email_verified !== 'true') return null;
  return { sub: claims.sub, email: claims.email, name: claims.name || claims.email.split('@')[0] };
}

async function findUnusedUsername(base: string) {
  const cleaned = base.trim().slice(0, 40) || 'Google user';
  for (let suffix = 1; suffix < 100; suffix++) {
    const candidate = suffix === 1 ? cleaned : `${cleaned} ${suffix}`;
    const taken = await sql`SELECT 1 FROM users WHERE username = ${candidate}`;
    if (taken.length === 0 && !isReservedUsername(candidate)) return candidate;
  }
  return `${cleaned} ${crypto.randomUUID().slice(0, 8)}`;
}

// Emails given at registration are never verified, so a matching email alone doesn't prove the account is this
// person's: whoever registered the address first would receive their Google logins. Link by email only when the
// request is already logged in to that same account.
async function findLinkedAccount(profile: GoogleProfile, currentUserId: string | null) {
  const bySub = await sql`SELECT id FROM users WHERE google_sub = ${profile.sub}`;
  if (bySub.length > 0) return bySub[0].id as string;
  if (!currentUserId) return undefined;
  const byEmail = await sql`
    UPDATE users SET google_sub = ${profile.sub}
    WHERE id = ${currentUserId} AND lower(email) = lower(${profile.email}) AND google_sub IS NULL
    RETURNING id
  `;
  return byEmail[0]?.id as string | undefined;
}

async function createGoogleAccount(profile: { sub: string; email: string | null }, username: string) {
  const insert = (name: string) => sql`
    INSERT INTO users (username, google_sub, email, ever_set_username)
    VALUES (${name}, ${profile.sub}, ${profile.email}, true)
    RETURNING id
  `;
  try {
    return (await insert(username))[0].id as string;
  } catch (error: any) {
    if (error?.constraint !== 'users_username_key') throw error;
    return (await insert(`${username} ${crypto.randomUUID().slice(0, 4)}`))[0].id as string;
  }
}

async function resolveAccount(profile: GoogleProfile, currentUserId: string | null) {
  const linkedId = await findLinkedAccount(profile, currentUserId);
  if (linkedId) {
    await mergeGuestInto(currentUserId, linkedId);
    return linkedId;
  }
  const emailTaken = await sql`SELECT 1 FROM users WHERE lower(email) = lower(${profile.email})`;
  const unlinkedProfile = { ...profile, email: emailTaken.length > 0 ? null : profile.email };
  const username = await findUnusedUsername(profile.name);
  const claimedId = currentUserId && await claimGuestWithGoogle(currentUserId, unlinkedProfile, username);
  return claimedId || createGoogleAccount(unlinkedProfile, username);
}

export async function POST(request: NextRequest) {
  try {
    const { credential } = await request.json();
    if (!credential) return NextResponse.json({ error: 'Missing Google credential' }, { status: 400 });

    const profile = await verifyGoogleIdToken(credential);
    if (!profile) return NextResponse.json({ error: 'Google sign-in could not be verified' }, { status: 401 });

    const userId = await resolveAccount(profile, await getSessionUserId(request));
    const rows = await sql`
      SELECT id, username, created_at, performed_program_ids, is_admin, ever_set_username, true AS has_password, password_hash
      FROM users WHERE id = ${userId}
    `;
    const { password_hash, ...user } = rows[0];
    return startSession(NextResponse.json(user), userId, { password_hash, google_sub: profile.sub });
  } catch (error) {
    console.error('Error in Google auth:', error);
    return NextResponse.json({ error: 'Google sign-in failed' }, { status: 500 });
  }
}
