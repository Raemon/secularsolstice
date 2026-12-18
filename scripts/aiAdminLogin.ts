#!/usr/bin/env npx tsx
/**
 * AI Admin Login Script
 * 
 * Creates the AI test admin user with a new random password, logs in, and returns the user info.
 * Refuses to create it in the production database; deleting works anywhere.
 * Usage: 
 *   npx tsx scripts/aiAdminLogin.ts [port]        - Create user & login
 *   npx tsx scripts/aiAdminLogin.ts delete        - Delete the user
 * 
 * Default port is 3000. Pass a port number as argument if your server is on a different port.
 * 
 * Returns JSON with user info and the session cookie needed for admin API calls.
 */

import path from 'path';
import { randomBytes } from 'crypto';
import dotenv from 'dotenv';
import { assertNotProduction } from './assertNotProduction';

const AI_TEST_ADMIN_USERNAME = 'ai-test-admin';

dotenv.config({ path: path.resolve(process.cwd(), '.env') });

const query = async <T>(strings: TemplateStringsArray, ...values: unknown[]): Promise<T[]> => {
  const { default: sql } = await import('../lib/db');
  const result = await sql(strings, ...values);
  return result as T[];
};

const createUser = async (password: string) => {
  await assertNotProduction();
  const { hashPassword } = await import('../lib/authUtils');
  
  // Check if user already exists
  const existing = await query<{ id: string }>`
    SELECT id FROM users WHERE username = ${AI_TEST_ADMIN_USERNAME}
  `;
  
  if (existing.length > 0) {
    const passwordHash = await hashPassword(password);
    await query`UPDATE users SET is_admin = true, password_hash = ${passwordHash} WHERE id = ${existing[0].id}`;
    return existing[0].id;
  }
  
  // Create new user
  const passwordHash = await hashPassword(password);
  const result = await query<{ id: string }>`
    INSERT INTO users (username, password_hash, is_admin, ever_set_username)
    VALUES (${AI_TEST_ADMIN_USERNAME}, ${passwordHash}, true, true)
    RETURNING id
  `;
  return result[0].id;
};

const deleteUser = async () => {
  const result = await query<{ id: string }>`
    DELETE FROM users WHERE username = ${AI_TEST_ADMIN_USERNAME} RETURNING id
  `;
  if (result.length > 0) {
    console.log(`Deleted AI test admin user: ${AI_TEST_ADMIN_USERNAME} (${result[0].id})`);
  } else {
    console.log(`AI test admin user not found: ${AI_TEST_ADMIN_USERNAME}`);
  }
};

const login = async (port: string) => {
  const baseUrl = `http://localhost:${port}`;
  
  try {
    const password = randomBytes(18).toString('base64url');
    await createUser(password);
    
    const response = await fetch(`${baseUrl}/api/admin/ai-login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        username: AI_TEST_ADMIN_USERNAME,
        password,
      }),
    });

    if (!response.ok) {
      const error = await response.json();
      console.error('Login failed:', error);
      process.exit(1);
    }

    const user = await response.json();
    console.log(JSON.stringify(user, null, 2));
    console.log('\n---');
    console.log(`User ID: ${user.id}`);
    console.log(`Username: ${user.username}`);
    console.log(`Password: ${password} (for signing in on ${baseUrl}; changes every run)`);
    console.log(`Is Admin: ${user.is_admin}`);
    const sessionCookie = response.headers.getSetCookie()[0]?.split(';')[0];
    console.log('\nUse this session cookie for admin API calls, e.g.:');
    console.log(`curl -H "Cookie: ${sessionCookie}" "${baseUrl}/api/admin/users"`);
    console.log('\nTo delete this user when done:');
    console.log(`npx tsx scripts/aiAdminLogin.ts delete`);
  } catch (error: any) {
    if (error.cause?.code === 'ECONNREFUSED') {
      console.error(`Could not connect to server at ${baseUrl}`);
      console.error('Make sure the server is running (yarn dev)');
      console.error(`If it's on a different port, pass it as argument: npx tsx scripts/aiAdminLogin.ts 3002`);
    } else {
      console.error('Login error:', error.message);
    }
    process.exit(1);
  }
};

const run = async () => {
  const args = process.argv.slice(2);
  
  if (args[0] === 'delete') {
    await deleteUser();
    return;
  }
  
  const port = args[0] || '3000';
  await login(port);
};

run().catch((error) => {
  console.error('Error:', error);
  process.exit(1);
});