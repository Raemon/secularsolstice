import { NextRequest } from 'next/server';
import { resolveActor, type Actor } from '@/lib/assistant/actor';
import { readToken } from '@/lib/session';
import {
  cleanName, endSession, ensureAiActor, findSession, labelFor, resolveIdentity, saveSessionIdentity, sessionIdOf, startSession,
  type AiSession,
} from '@/lib/assistant/aiIdentity';
import { ACCOUNT_ONLY_TOOLS, REFERENCE, TOOL_DEFINITIONS, WRITE_TOOLS, runTool, type ToolDefinition } from '@/lib/assistant/tools';
import { DEFAULT_INSTRUCTIONS } from '@/app/programs/assistant/protocol';

// The program assistant's tools as an MCP server (Streamable HTTP, JSON responses), for Claude Code, Claude Desktop or any
// MCP client. With "Authorization: Bearer <token>" (from the chat panel's "Connect over MCP") it acts
// as that user. Without one, any AI may connect: it gets its own account, named for the AI and the person it works for, or
// its IP address (see lib/assistant/aiIdentity), and every change it makes is signed with that name.

export const maxDuration = 300;
const TOOL_DEADLINE_MS = 280_000;

const PROTOCOL_VERSIONS = ['2025-06-18', '2025-03-26', '2024-11-05'];

type JsonRpcId = string | number | null;
type JsonRpcRequest = { jsonrpc: '2.0'; id?: JsonRpcId; method: string; params?: Record<string, unknown> };

/** A user with a token, or an AI without one; `session` is null for clients that don't keep MCP sessions. */
type Caller = { kind: 'user'; actor: Actor } | { kind: 'ai'; request: NextRequest; session: AiSession | null };

const isRecord = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const isRequest = (x: unknown): x is JsonRpcRequest => isRecord(x) && x.jsonrpc === '2.0' && typeof x.method === 'string';

const result = (id: JsonRpcId, value: unknown) => ({ jsonrpc: '2.0', id, result: value });
const failure = (id: JsonRpcId, code: number, message: string) => ({ jsonrpc: '2.0', id, error: { code, message } });
const toolText = (id: JsonRpcId, output: Record<string, unknown>) =>
  result(id, { content: [{ type: 'text', text: JSON.stringify(output, null, 2) }], isError: 'error' in output });

const tokenOf = (request: NextRequest) => {
  const header = request.headers.get('authorization');
  return header?.toLowerCase().startsWith('bearer ') ? header.slice(7).trim() : null;
};

const IDENTIFY: ToolDefinition = {
  name: 'identify',
  description: 'Say who you are, so that what you change on the site is signed with your name: your own name (e.g. "Claude") and the name of the person you are working for. Without a person\'s name your changes are signed with your IP address. With no arguments, tells you the name your changes are signed with now.',
  input_schema: { type: 'object', properties: { aiName: { type: 'string' }, ownerName: { type: 'string' } } },
};

const toolsFor = (caller: Caller): ToolDefinition[] =>
  caller.kind === 'user' ? TOOL_DEFINITIONS : [IDENTIFY, ...TOOL_DEFINITIONS.filter(t => !ACCOUNT_ONLY_TOOLS.has(t.name))];

const signedAs = (caller: Extract<Caller, { kind: 'ai' }>) => labelFor(resolveIdentity(caller.request, caller.session));

const aiInstructions = (caller: Extract<Caller, { kind: 'ai' }>) => `You are connected as an AI, without an account on the site. Everything you change is signed "${signedAs(caller)}", publicly. Before changing anything, call identify with your own name and the name of the person you are working for, unless that name is already right. Where the notes below speak of the logged-in user, they mean this account. web_search and fetch_url are not available here: read documents and search the web with your own tools.`;

const identify = async (caller: Extract<Caller, { kind: 'ai' }>, input: Record<string, unknown>) => {
  const session = caller.session;
  const given = { aiName: cleanName(input.aiName), ownerName: cleanName(input.ownerName) };
  if ((given.aiName || given.ownerName) && session) {
    session.aiName = given.aiName ?? session.aiName;
    session.ownerName = given.ownerName ?? session.ownerName;
    await saveSessionIdentity(session.id, session.aiName, session.ownerName);
  }
  const label = signedAs(caller);
  if ((given.aiName || given.ownerName) && !session) {
    return { signedAs: label, error: 'This client keeps no MCP session, so the name can\'t be remembered between calls. Ask the person who set up the connection to add ?ai=<your name>&owner=<their name> to the server URL, or the X-AI-Name and X-AI-Owner headers.' };
  }
  const identity = resolveIdentity(caller.request, session);
  const overridden = (given.aiName && given.aiName !== identity.aiName) || (given.ownerName && given.ownerName !== identity.ownerName);
  return { signedAs: label, ...(overridden ? { note: 'The connection\'s settings name you differently, and they come first.' } : {}) };
};

const callTool = async (caller: Caller, name: string, input: unknown): Promise<Record<string, unknown>> => {
  const options = { signal: AbortSignal.timeout(TOOL_DEADLINE_MS) };
  if (caller.kind === 'user') return runTool(caller.actor, name, input, options);
  if (name === 'identify') return identify(caller, isRecord(input) ? input : {});
  const identity = resolveIdentity(caller.request, caller.session);
  if (!WRITE_TOOLS.has(name)) {
    // The read tools never look at the actor, so an AI that only reads doesn't get an account.
    return runTool({ userId: '', username: labelFor(identity), isAdmin: false, isAi: true }, name, input, options);
  }
  try {
    return runTool(await ensureAiActor(identity), name, input, options);
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) };
  }
};

const handle = async (caller: Caller, message: JsonRpcRequest) => {
  const id = message.id ?? null;
  switch (message.method) {
    case 'initialize': {
      const asked = typeof message.params?.protocolVersion === 'string' ? message.params.protocolVersion : '';
      const who = caller.kind === 'user' ? `You are acting as ${caller.actor.username}${caller.actor.isAdmin ? ' (an admin)' : ''}.` : aiInstructions(caller);
      return result(id, {
        protocolVersion: PROTOCOL_VERSIONS.includes(asked) ? asked : PROTOCOL_VERSIONS[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: 'secular-solstice', version: '1.1.0' },
        instructions: `${REFERENCE}\n\n${who}\n\n${DEFAULT_INSTRUCTIONS}`,
      });
    }
    case 'ping':
      return result(id, {});
    case 'tools/list':
      return result(id, { tools: toolsFor(caller).map(t => ({ name: t.name, description: t.description, inputSchema: t.input_schema })) });
    case 'tools/call': {
      const name = message.params?.name;
      if (typeof name !== 'string' || !toolsFor(caller).some(t => t.name === name)) return failure(id, -32602, `Unknown tool: ${String(name)}`);
      return toolText(id, await callTool(caller, name, message.params?.arguments ?? {}));
    }
    default:
      return failure(id, -32601, `Method not found: ${message.method}`);
  }
};

const clientNameOf = (messages: JsonRpcRequest[]) => {
  const init = messages.find(m => m.method === 'initialize');
  const info = init?.params?.clientInfo;
  return isRecord(info) ? cleanName(info.name) : null;
};

export async function POST(request: NextRequest) {
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json(failure(null, -32700, 'Parse error'), { status: 400 });
  }
  const messages = Array.isArray(payload) ? payload : [payload];
  if (!messages.every(isRequest)) return Response.json(failure(null, -32600, 'Invalid request'), { status: 400 });
  const initializing = messages.some(m => m.method === 'initialize');

  let caller: Caller;
  const headers = new Headers();
  const token = tokenOf(request);
  if (token) {
    const actor = await resolveActor((await readToken(token, 'mcp'))?.id);
    if ('error' in actor) {
      return Response.json(failure(null, -32001, `${actor.error} Use your token from the Claude panel's "Connect over MCP", or connect without a token as an AI.`), { status: 401, headers: { 'WWW-Authenticate': 'Bearer' } });
    }
    caller = { kind: 'user', actor };
  } else if (initializing) {
    const clientName = clientNameOf(messages);
    const sessionId = await startSession(clientName);
    headers.set('Mcp-Session-Id', sessionId);
    caller = { kind: 'ai', request, session: { id: sessionId, clientName, aiName: null, ownerName: null } };
  } else {
    const sessionId = sessionIdOf(request);
    const session = sessionId ? await findSession(sessionId) : null;
    if (sessionId && !session) return Response.json(failure(null, -32001, 'Session not found: initialize again.'), { status: 404 });
    caller = { kind: 'ai', request, session };
  }

  const replies = [];
  for (const message of messages) {
    if (message.id === undefined) continue;
    replies.push(await handle(caller, message));
  }
  if (replies.length === 0) return new Response(null, { status: 202, headers });
  return Response.json(Array.isArray(payload) ? replies : replies[0], { headers });
}

export async function GET() {
  return new Response('This MCP server answers POST requests only.', { status: 405, headers: { Allow: 'POST, DELETE' } });
}

export async function DELETE(request: NextRequest) {
  const sessionId = sessionIdOf(request);
  if (!sessionId) return new Response(null, { status: 405, headers: { Allow: 'POST, DELETE' } });
  await endSession(sessionId);
  return new Response(null, { status: 204 });
}
