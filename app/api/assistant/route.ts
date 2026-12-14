import Anthropic from '@anthropic-ai/sdk';
import { resolveActor } from '@/lib/assistant/actor';
import { getSessionUserId } from '@/lib/session';
import { REFERENCE, TOOL_DEFINITIONS, WRITE_TOOLS, runTool } from '@/lib/assistant/tools';
import { ASK_EFFORTS, ASK_MODELS, DEFAULT_SEARCH_MODEL, type AskEvent, type ToolRun } from '@/app/programs/assistant/protocol';

/** Tools that only read, and so can run alongside the rest of the turn: a web search takes up to a minute. */
const CONCURRENT_TOOLS = new Set(['web_search', 'fetch_url']);

// One turn of the program assistant's chat, on the site's ANTHROPIC_API_KEY: Claude answers, streamed back as lines of
// JSON (protocol.ts), and the tools it calls are run here, as the logged-in user, before the turn ends. The page keeps the
// conversation and sends it back, with these tool results, for the next turn.

export const maxDuration = 300;
/** Slow tools stop by here, leaving time to send what the turn did. */
const TOOL_DEADLINE_MS = 280_000;

const MAX_TOKENS = 32000;
const MAX_MESSAGES = 600;
const MAX_INSTRUCTIONS = 20_000;
const MAX_BODY = 8_000_000;

const isRecord = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null && !Array.isArray(x);
const isMessage = (m: unknown): m is Anthropic.MessageParam =>
  isRecord(m) && (m.role === 'user' || m.role === 'assistant') && (typeof m.content === 'string' || Array.isArray(m.content));

const TOOLS: Anthropic.Tool[] = TOOL_DEFINITIONS.map(t => ({ name: t.name, description: t.description, input_schema: t.input_schema }));

export async function POST(request: Request) {
  const began = Date.now();
  if (!process.env.ANTHROPIC_API_KEY) return Response.json({ error: 'Claude isn’t set up on this server (no ANTHROPIC_API_KEY).' }, { status: 503 });
  const text = await request.text();
  if (text.length > MAX_BODY) return Response.json({ error: 'This conversation is too long: start a new one.' }, { status: 413 });
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return Response.json({ error: 'Not JSON.' }, { status: 400 });
  }
  if (!isRecord(body)) return Response.json({ error: 'Not an object.' }, { status: 400 });
  const actor = await resolveActor(await getSessionUserId(request));
  if ('error' in actor) return Response.json({ error: actor.error }, { status: actor.status });
  const model = ASK_MODELS.find(m => m.id === body.model)?.id;
  const effort = ASK_EFFORTS.find(e => e.id === body.effort)?.id;
  const searchModel = ASK_MODELS.find(m => m.id === body.searchModel)?.id ?? DEFAULT_SEARCH_MODEL;
  const { messages, instructions } = body;
  if (!model || !effort) return Response.json({ error: 'Unknown model or effort.' }, { status: 400 });
  if (!Array.isArray(messages) || !messages.length || messages.length > MAX_MESSAGES || !messages.every(isMessage)) {
    return Response.json({ error: 'The conversation isn’t in a form Claude takes.' }, { status: 400 });
  }
  if (typeof instructions !== 'string' || instructions.length > MAX_INSTRUCTIONS) return Response.json({ error: 'The instructions are too long.' }, { status: 400 });

  const client = new Anthropic();
  const encoder = new TextEncoder();
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: AskEvent) => {
        try {
          controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
        } catch {
          // The page has gone: the rest of this turn still runs, but nobody hears it.
        }
      };
      try {
        const turn = client.messages.stream({
          model,
          max_tokens: MAX_TOKENS,
          thinking: { type: 'adaptive', display: 'summarized' },
          output_config: { effort },
          system: [
            { type: 'text', text: `${REFERENCE}\n\nYou are acting as ${actor.username}${actor.isAdmin ? ' (an admin)' : ''}.`, cache_control: { type: 'ephemeral' } },
            { type: 'text', text: instructions.trim() || 'Help the user with their program.' },
          ],
          tools: TOOLS.map((t, i) => (i === TOOLS.length - 1 ? { ...t, cache_control: { type: 'ephemeral' as const } } : t)),
          messages,
        }, { signal: request.signal });
        let thought = false;
        turn.on('thinking', (delta, snapshot) => {
          send({ type: 'thinking', text: thought && delta === snapshot ? `\n\n${delta}` : delta });
          thought = true;
        });
        turn.on('text', delta => send({ type: 'text', text: delta }));
        const message = await turn.finalMessage();
        let changed = false;
        if (message.stop_reason === 'tool_use') {
          const calls = message.content.filter((b): b is Anthropic.ToolUseBlock => b.type === 'tool_use');
          const timed = async (block: Anthropic.ToolUseBlock): Promise<ToolRun> => {
            const started = Date.now();
            const signal = AbortSignal.any([request.signal, AbortSignal.timeout(Math.max(5_000, TOOL_DEADLINE_MS - (started - began)))]);
            const result = await runTool(actor, block.name, block.input, { searchModel, signal });
            return { id: block.id, name: block.name, input: block.input, result, ms: Date.now() - started };
          };
          const early = new Map(calls.filter(b => CONCURRENT_TOOLS.has(b.name)).map(b => [b.id, timed(b)]));
          for (const block of calls) {
            if (request.signal.aborted) break;
            const run = await (early.get(block.id) ?? timed(block));
            if (WRITE_TOOLS.has(block.name) && !('error' in run.result)) changed = true;
            send({ type: 'tool', run });
          }
        }
        send({ type: 'done', content: message.content, stopReason: message.stop_reason, model: message.model, changed });
      } catch (e) {
        const detail = e instanceof Anthropic.APIError ? `${e.status ?? ''} ${e.message}`.trim() : e instanceof Error ? e.message : String(e);
        const busy = e instanceof Anthropic.RateLimitError || (e instanceof Anthropic.APIError && e.status === 529);
        send({ type: 'error', message: busy ? 'Claude is busy right now; try again in a minute.' : 'Claude couldn’t answer.', detail });
      } finally {
        try {
          controller.close();
        } catch {
          // already closed by the page going away
        }
      }
    },
  });
  return new Response(stream, { headers: { 'Content-Type': 'application/x-ndjson; charset=utf-8', 'Cache-Control': 'no-store' } });
}
