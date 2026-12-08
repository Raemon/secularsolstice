import { NextRequest } from 'next/server';
import { resolveActor, type Actor } from '@/lib/assistant/actor';
import { REFERENCE, TOOL_DEFINITIONS, runTool } from '@/lib/assistant/tools';
import { DEFAULT_INSTRUCTIONS } from '@/app/programs/assistant/protocol';

// The program assistant's tools as an MCP server (Streamable HTTP, stateless, JSON responses), for Claude Code, Claude
// Desktop or any MCP client. The token is the user's id, as the chat panel's "Connect over MCP" shows it: send it as
// "Authorization: Bearer <token>", or as ?token=<token> for clients that can only take a URL.

export const maxDuration = 300;

const PROTOCOL_VERSIONS = ['2025-06-18', '2025-03-26', '2024-11-05'];

type JsonRpcId = string | number | null;
type JsonRpcRequest = { jsonrpc: '2.0'; id?: JsonRpcId; method: string; params?: Record<string, unknown> };

const isRecord = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const isRequest = (x: unknown): x is JsonRpcRequest => isRecord(x) && x.jsonrpc === '2.0' && typeof x.method === 'string';

const result = (id: JsonRpcId, value: unknown) => ({ jsonrpc: '2.0', id, result: value });
const failure = (id: JsonRpcId, code: number, message: string) => ({ jsonrpc: '2.0', id, error: { code, message } });

const tokenOf = (request: NextRequest) => {
  const header = request.headers.get('authorization');
  if (header?.toLowerCase().startsWith('bearer ')) return header.slice(7).trim();
  return request.nextUrl.searchParams.get('token');
};

const handle = async (actor: Actor, message: JsonRpcRequest) => {
  const id = message.id ?? null;
  switch (message.method) {
    case 'initialize': {
      const asked = typeof message.params?.protocolVersion === 'string' ? message.params.protocolVersion : '';
      return result(id, {
        protocolVersion: PROTOCOL_VERSIONS.includes(asked) ? asked : PROTOCOL_VERSIONS[0],
        capabilities: { tools: { listChanged: false } },
        serverInfo: { name: 'secular-solstice', version: '1.0.0' },
        instructions: `${REFERENCE}\n\nYou are acting as ${actor.username}${actor.isAdmin ? ' (an admin)' : ''}.\n\n${DEFAULT_INSTRUCTIONS}`,
      });
    }
    case 'ping':
      return result(id, {});
    case 'tools/list':
      return result(id, { tools: TOOL_DEFINITIONS.map(t => ({ name: t.name, description: t.description, inputSchema: t.input_schema })) });
    case 'tools/call': {
      const name = message.params?.name;
      if (typeof name !== 'string' || !TOOL_DEFINITIONS.some(t => t.name === name)) return failure(id, -32602, `Unknown tool: ${String(name)}`);
      const output = await runTool(actor, name, message.params?.arguments ?? {});
      return result(id, { content: [{ type: 'text', text: JSON.stringify(output, null, 2) }], isError: 'error' in output });
    }
    default:
      return failure(id, -32601, `Method not found: ${message.method}`);
  }
};

export async function POST(request: NextRequest) {
  const actor = await resolveActor(tokenOf(request));
  if ('error' in actor) {
    return Response.json(failure(null, -32001, `${actor.error} Use your token from the Claude panel's "Connect over MCP".`), { status: 401, headers: { 'WWW-Authenticate': 'Bearer' } });
  }
  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json(failure(null, -32700, 'Parse error'), { status: 400 });
  }
  const messages = Array.isArray(payload) ? payload : [payload];
  if (!messages.every(isRequest)) return Response.json(failure(null, -32600, 'Invalid request'), { status: 400 });
  const replies = [];
  for (const message of messages) {
    if (message.id === undefined) continue;
    replies.push(await handle(actor, message));
  }
  if (replies.length === 0) return new Response(null, { status: 202 });
  return Response.json(Array.isArray(payload) ? replies : replies[0]);
}

export async function GET() {
  return new Response('This MCP server answers POST requests only.', { status: 405, headers: { Allow: 'POST' } });
}

export async function DELETE() {
  return new Response(null, { status: 405, headers: { Allow: 'POST' } });
}
