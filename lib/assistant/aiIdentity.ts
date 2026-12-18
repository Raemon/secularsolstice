import { NextRequest } from 'next/server';
import sql from '@/lib/db';
import type { Actor } from './actor';
import { AI_SUFFIX } from '@/lib/reservedUsernames';

// An AI that connects to the MCP server without a token gets its own non-admin, passwordless account: "Claude Code (for Ray) [AI]"
// when it names the person it works for, else "Claude Code (203.0.113.7) [AI]" after its IP address. The " [AI]" ending is on
// every such account, and people's usernames can't contain brackets, so nobody can pass for one or as one. Every edit it makes is signed
// with that name, as created_by and on the changelogs. The AI's half of the name comes from the connection (its settings, or
// the client program's own name), never from the AI, so the model can't sign its edits as something else.

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_NAME = 40;

export type AiIdentity = { aiName: string | null; ownerName: string | null; ip: string };
export type AiSession = { id: string; clientName: string | null; ownerName: string | null };

const KNOWN_CLIENTS = new Map([['claude-code', 'Claude Code'], ['claude-ai', 'Claude']]);

const displayClientName = (clientName: string | null) => (clientName && KNOWN_CLIENTS.get(clientName.toLowerCase())) || clientName;

/** One line of plain text, without the brackets a label uses, so no one can pass "Bob (for Alice)" as a name. */
export const cleanName = (value: unknown): string | null => {
  if (typeof value !== 'string') return null;
  const cleaned = value.replace(/[\p{C}()[\]{}<>]+/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, MAX_NAME).trim();
  return cleaned || null;
};

const IP = /^[0-9a-f:.]{2,45}$/i;

export const clientIp = (request: NextRequest): string => {
  const candidates = [request.headers.get('x-forwarded-for')?.split(',')[0], request.headers.get('x-real-ip')];
  return candidates.map(c => c?.trim()).find((c): c is string => !!c && IP.test(c)) ?? 'unknown IP';
};

/** What the person who set up the connection put in it: headers for Claude Code and the like, the URL's query for clients
 *  that only take a URL (claude.ai connectors). */
export const configuredIdentity = (request: NextRequest) => ({
  aiName: cleanName(request.headers.get('x-ai-name') ?? request.nextUrl.searchParams.get('ai')),
  ownerName: cleanName(request.headers.get('x-ai-owner') ?? request.nextUrl.searchParams.get('owner')),
});

/** Settings first, as the person configured them. The AI name then falls back to the client's name from initialize; the owner
 *  to what the AI said with identify. */
export const resolveIdentity = (request: NextRequest, session: AiSession | null): AiIdentity => {
  const configured = configuredIdentity(request);
  return {
    aiName: configured.aiName ?? displayClientName(session?.clientName ?? null),
    ownerName: configured.ownerName ?? session?.ownerName ?? null,
    ip: clientIp(request),
  };
};

export const labelFor = (identity: AiIdentity) =>
  `${identity.aiName ?? 'Unnamed AI'} (${identity.ownerName ? `for ${identity.ownerName}` : identity.ip})${AI_SUFFIX}`;

export const sessionIdOf = (request: NextRequest) => request.headers.get('mcp-session-id')?.trim() || null;

export const startSession = async (clientName: string | null): Promise<string> => {
  const rows = await sql`INSERT INTO ai_mcp_sessions (client_name) VALUES (${clientName}) RETURNING id`;
  return (rows[0] as { id: string }).id;
};

/** null for an id this server never gave out or has forgotten: the client should start over with initialize. */
export const findSession = async (id: string): Promise<AiSession | null> => {
  if (!UUID.test(id)) return null;
  const rows = await sql`
    UPDATE ai_mcp_sessions SET last_seen_at = now() WHERE id = ${id}
    RETURNING id, client_name, owner_name
  ` as { id: string; client_name: string | null; owner_name: string | null }[];
  if (rows.length === 0) return null;
  const row = rows[0];
  return { id: row.id, clientName: row.client_name, ownerName: row.owner_name };
};

export const saveSessionOwner = async (id: string, ownerName: string) => {
  await sql`UPDATE ai_mcp_sessions SET owner_name = ${ownerName} WHERE id = ${id}`;
};

export const endSession = async (id: string) => {
  if (UUID.test(id)) await sql`DELETE FROM ai_mcp_sessions WHERE id = ${id}`;
};

/** The account the AI's edits are signed with, made the first time that name writes anything. */
export const ensureAiActor = async (identity: AiIdentity): Promise<Actor> => {
  const username = labelFor(identity);
  await sql`INSERT INTO users (username, is_ai, ever_set_username) VALUES (${username}, true, true) ON CONFLICT (username) WHERE username IS NOT NULL DO NOTHING`;
  const rows = await sql`SELECT id, username, is_ai FROM users WHERE username = ${username}` as { id: string; username: string; is_ai: boolean }[];
  if (rows[0]?.is_ai) return { userId: rows[0].id, username: rows[0].username, isAdmin: false, isAi: true };
  // Can't happen for accounts made since brackets were reserved; kept so an AI never signs with a person's account
  throw new Error(`The name "${username}" belongs to a person's account. Call identify with another person's name, or set X-AI-Name on the connection.`);
};

/** The account a caller with no login (a script, an AI using the REST API directly, or a browser's guest session) is
 *  credited with: an AI account named from its headers, like the MCP server's: X-AI-Name, else its User-Agent's
 *  product; for whom, X-AI-Owner, else `claimedName` (the createdBy it sent, or the guest's generated name), else its
 *  IP. So "Ray" sent by an agent becomes "Claude-User (for Ray) [AI]", flagged as an AI. */
export const anonymousCallerActor = async (request: Request, claimedName?: unknown): Promise<Actor> => {
  // Built from the URL and headers: `new NextRequest(request)` throws when the Request comes from another copy of the
  // class, as a route handler's does under the dev server.
  const identity = resolveIdentity(request instanceof NextRequest ? request : new NextRequest(request.url, { headers: request.headers }), null);
  identity.aiName ??= cleanName(request.headers.get('user-agent')?.split(/[\s/]/)[0]);
  identity.ownerName ??= cleanName(claimedName);
  return ensureAiActor(identity);
};
