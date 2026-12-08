import Anthropic from '@anthropic-ai/sdk';
export { DEFAULT_SEARCH_MODEL } from '@/app/programs/assistant/protocol';

// The web search behind the assistant's web_search tool, as in the policy explorer: a separate call to Claude with
// Anthropic's web search and fetch tools, which searches and reports what bears on the query. For a song's words, the
// pages it read come back as they are, so the words are the page's own rather than a copy the search model wrote out.

const MAX_SEARCHES = 4;
/** Pages it may read whole, so lyrics come from a page rather than search snippets. */
const MAX_FETCHES = 3;
/** One resume of a paused search turn: more could outlast the chat turn the search runs in. */
const MAX_RESUMES = 1;
const MAX_PAGE_CHARS = 25_000;

const SYSTEM = `You search the web for an assistant that builds Secular Solstice programs (songs, speeches and readings for a community gathering) in a songbook database.

When asked for a song's lyrics or a reading's text, find the page that has the complete text, preferring the songwriter's or Secular Solstice's own pages (secularsolstice.github.io, the songwriter's site, Bandcamp) over lyrics aggregators, and fetch it with web_fetch: the page's text goes to the assistant as it is, so you don't need to copy the words out. Reply with which fetched page has the complete text, the writer and composer as it credits them, and anything missing or different between versions.

Otherwise reply with what bears on the query: facts, names and dates, each with its source. At most 250 words, no preamble. If you found nothing, say so.`;

type Page = { url: string; title: string | null; text: string; truncated: boolean };
export type SearchAnswer = { found: string; pages: Page[]; sources: { title: string; url: string }[]; model: string; searches: number; fetches: number; note?: string };

const pageOf = (block: Anthropic.Beta.BetaContentBlock): Page | null => {
  if (block.type !== 'web_fetch_tool_result' || block.content.type !== 'web_fetch_result') return null;
  const { url, content } = block.content;
  if (content.source.type !== 'text') return { url, title: content.title, text: '(a PDF: not shown)', truncated: false };
  const text = content.source.data;
  return { url, title: content.title, text: text.slice(0, MAX_PAGE_CHARS), truncated: text.length > MAX_PAGE_CHARS };
};

export const webSearch = async (query: string, why: string | undefined, fullText: boolean, model: string, signal?: AbortSignal): Promise<SearchAnswer> => {
  if (!process.env.ANTHROPIC_API_KEY) throw new Error('Web search isn’t set up on this server (no ANTHROPIC_API_KEY).');
  const client = new Anthropic();
  const ask = [`Query: ${query}`, why ? `Why: ${why}` : null, fullText ? 'Fetch the page with the complete text.' : null].filter(Boolean).join('\n');
  const messages: Anthropic.Beta.BetaMessageParam[] = [{ role: 'user', content: ask }];
  const runs: string[] = [];
  const pages: Page[] = [];
  const sources = new Map<string, string>();
  let searches = 0;
  let fetches = 0;
  let servedBy = model;
  let note: string | undefined;
  try {
    for (let resumes = 0; ; resumes++) {
      const message = await client.beta.messages.create({
        model,
        max_tokens: 8000,
        betas: ['server-side-fallback-2026-07-01', 'web-fetch-2025-09-10'],
        fallbacks: 'default',
        output_config: { effort: 'low' },
        system: SYSTEM,
        tools: [
          { type: 'web_search_20250305', name: 'web_search', max_uses: MAX_SEARCHES },
          { type: 'web_fetch_20250910', name: 'web_fetch', max_uses: MAX_FETCHES, max_content_tokens: 30_000 },
        ],
        messages,
      }, { signal });
      servedBy = message.model;
      searches += message.usage.server_tool_use?.web_search_requests ?? 0;
      fetches += message.usage.server_tool_use?.web_fetch_requests ?? 0;
      let run = '';
      for (const block of message.content) {
        if (block.type === 'text') {
          run += block.text;
          continue;
        }
        if (run.trim()) runs.push(run.trim());
        run = '';
        const page = pageOf(block);
        if (page) pages.push(page);
        if (block.type === 'web_search_tool_result' && Array.isArray(block.content)) {
          for (const result of block.content) sources.set(result.url, result.title);
        }
      }
      if (run.trim()) runs.push(run.trim());
      if (message.stop_reason === 'refusal') note = 'The search model declined part of this; use the pages it read, or search again.';
      // Resuming a turn that changed models needs some of its blocks left out; it ends here instead.
      const changedModel = message.content.some(b => b.type === 'fallback');
      if (message.stop_reason !== 'pause_turn' || resumes >= MAX_RESUMES || changedModel) break;
      messages.push({ role: 'assistant', content: message.content });
    }
  } catch (e) {
    if (!signal?.aborted) throw e;
    if (!runs.length && !pages.length) throw new Error('The search ran out of time.');
    note = 'The search ran out of time; this is what it had found.';
  }
  // Every run of text, in order: the reply is the last, but words or credits written between steps matter too.
  const found = runs.join('\n\n').slice(-8000);
  return {
    found: found || 'The search found nothing to report.',
    pages: fullText ? pages : pages.map(p => ({ ...p, text: p.text.slice(0, 3000), truncated: p.truncated || p.text.length > 3000 })),
    sources: [...sources].map(([url, title]) => ({ title, url })).slice(0, 12),
    model: servedBy, searches, fetches,
    ...(note ? { note } : {}),
  };
};
