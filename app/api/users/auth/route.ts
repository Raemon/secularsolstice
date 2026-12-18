import { NextRequest, NextResponse } from 'next/server';
import sql from '@/lib/db';
import { hashPassword, verifyPassword } from '@/lib/authUtils';
import { AuthBody, DbUser } from '@/app/user/types';
import { mergeGuestInto } from '@/lib/accountMerge';
import { getSessionUserId, startSession } from '@/lib/session';
import { hasReservedMarker, isReservedUsername } from '@/lib/reservedUsernames';

function validateInput(body: AuthBody) {
  if (!body.username || !body.password) {
    return { error: 'Username and password are required', status: 400 };
  }
  if (body.password.length < 8) {
    return { error: 'Password must be at least 8 characters', status: 400 };
  }
  if (body.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email)) {
    return { error: 'That email address doesn\'t look right', status: 400 };
  }
  return null;
}

function stripPrivateFields(user: DbUser) {
  const { password_hash: _, email: __, google_sub: ___, ...safeUser } = user;
  return safeUser;
}

async function saveEmailIfMissing(user: DbUser, email?: string) {
  if (!email || user.email) return;
  await sql`
    UPDATE users SET email = ${email}
    WHERE id = ${user.id} AND email IS NULL
      AND NOT EXISTS (SELECT 1 FROM users WHERE lower(email) = lower(${email}))
  `;
}

async function handleLogin(existingUser: DbUser[], password: string, email: string | undefined, currentUserId: string | null) {
  if (existingUser.length === 0) {
    return NextResponse.json({ error: 'User not found' }, { status: 404 });
  }
  if (!existingUser[0].password_hash) {
    return NextResponse.json({ error: 'This account has no password set. Try signing in with Google, or contact admin.' }, { status: 401 });
  }
  const passwordMatches = await verifyPassword(password, existingUser[0].password_hash);
  if (passwordMatches) {
    await saveEmailIfMissing(existingUser[0], email);
    await mergeGuestInto(currentUserId, existingUser[0].id);
    return startSession(NextResponse.json(stripPrivateFields(existingUser[0])), existingUser[0].id, existingUser[0]);
  }
  return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 });
}

async function handleRegister(existingUser: DbUser[], username: string, password: string, email: string | undefined, currentUserId: string | null) {
  if (hasReservedMarker(username)) {
    return NextResponse.json({ error: 'Usernames can\u2019t contain [ or ]' }, { status: 400 });
  }
  if (existingUser.length > 0 || isReservedUsername(username)) {
    return NextResponse.json({ error: 'Username already taken' }, { status: 409 });
  }
  const passwordHash = await hashPassword(password);
  if (currentUserId) {
    const result = await sql`
      UPDATE users 
      SET username = ${username}, password_hash = ${passwordHash}, email = ${email ?? null}, ever_set_username = true 
      WHERE id = ${currentUserId} AND password_hash IS NULL AND google_sub IS NULL AND is_admin = false AND is_ai = false AND merged_into IS NULL
      RETURNING id, username, created_at, performed_program_ids, is_admin, ever_set_username
    `;
    if (result.length > 0) {
      return startSession(NextResponse.json(result[0]), result[0].id, { password_hash: passwordHash, google_sub: null });
    }
  }
  const result = await sql`
    INSERT INTO users (username, password_hash, email, ever_set_username) 
    VALUES (${username}, ${passwordHash}, ${email ?? null}, true) 
    RETURNING id, username, created_at, performed_program_ids, is_admin, ever_set_username
  `;
  return startSession(NextResponse.json(result[0]), result[0].id, { password_hash: passwordHash, google_sub: null });
}

export async function POST(request: NextRequest) {
  try {
    const body: AuthBody = await request.json();
    const { username, password, mode } = body;
    const currentUserId = await getSessionUserId(request);
    const email = body.email?.trim() || undefined;

    const validationError = validateInput(body);
    if (validationError) {
      return NextResponse.json({ error: validationError.error }, { status: validationError.status });
    }

    const existingUser = await sql`SELECT id, username, password_hash, google_sub, email, created_at, performed_program_ids, is_admin, ever_set_username FROM users WHERE username = ${username}` as DbUser[];

    if (mode === 'login') {
      return await handleLogin(existingUser, password, email, currentUserId);
    }
    if (mode === 'register') {
      if (!email) return NextResponse.json({ error: 'Email is required' }, { status: 400 });
      return await handleRegister(existingUser, username, password, email, currentUserId);
    }
  } catch (error: any) {
    console.error('Error in auth:', error);
    if (error?.code === '23505' && error?.constraint === 'users_username_key') {
      return NextResponse.json({ error: 'Username already taken' }, { status: 409 });
    }
    if (error?.code === '23505' && error?.constraint === 'users_email_key') {
      return NextResponse.json({ error: 'That email is already used by another account' }, { status: 409 });
    }
    return NextResponse.json({ error: 'Authentication failed' }, { status: 500 });
  }
}