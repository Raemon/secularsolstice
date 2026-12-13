import { NextRequest, NextResponse } from 'next/server';
import sql from '@/lib/db';
import { User } from '@/app/user/types';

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
    if (taken.length === 0) return candidate;
  }
  return `${cleaned} ${crypto.randomUUID().slice(0, 8)}`;
}

async function claimGuestAccount(guestId: string, profile: GoogleProfile, username: string) {
  const rows = await sql`
    UPDATE users
    SET google_sub = ${profile.sub}, email = ${profile.email}, username = ${username}, ever_set_username = true
    WHERE id = ${guestId} AND password_hash IS NULL AND google_sub IS NULL AND ever_set_username = false
    RETURNING id, username, created_at, performed_program_ids, is_admin, ever_set_username, true AS has_password
  `;
  return rows[0] as User | undefined;
}

export async function POST(request: NextRequest) {
  try {
    const { credential, currentUserId } = await request.json();
    if (!credential) return NextResponse.json({ error: 'Missing Google credential' }, { status: 400 });

    const profile = await verifyGoogleIdToken(credential);
    if (!profile) return NextResponse.json({ error: 'Google sign-in could not be verified' }, { status: 401 });

    const existing = await sql`SELECT id, username, created_at, performed_program_ids, is_admin, ever_set_username, true AS has_password FROM users WHERE google_sub = ${profile.sub}`;
    if (existing.length > 0) return NextResponse.json(existing[0]);

    const username = await findUnusedUsername(profile.name);
    if (currentUserId) {
      const claimed = await claimGuestAccount(currentUserId, profile, username);
      if (claimed) return NextResponse.json(claimed);
    }

    const created = await sql`
      INSERT INTO users (username, google_sub, email, ever_set_username)
      VALUES (${username}, ${profile.sub}, ${profile.email}, true)
      RETURNING id, username, created_at, performed_program_ids, is_admin, ever_set_username, true AS has_password
    `;
    return NextResponse.json(created[0]);
  } catch (error) {
    console.error('Error in Google auth:', error);
    return NextResponse.json({ error: 'Google sign-in failed' }, { status: 500 });
  }
}
