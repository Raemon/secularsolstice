import Anthropic from '@anthropic-ai/sdk';
export { DEFAULT_SEARCH_MODEL } from '@/app/programs/assistant/protocol';

// The web search behind the assistant's web_search tool, as in the policy explorer: a separate call to Claude with
// Anthropic's web search and fetch tools, which searches and reports what bears on the query. Asked for a song's words,
// it reports them whole rather than summing them up.

const MAX_SEARCHES = 4;
/** Pages it may read whole, so lyrics come from a page rather than search snippets. */
const MAX_FETCHES = 3;
/** Times a search turn that paused (pause_turn) is resumed before what it has is returned. */
const MAX_RESUMES = 3;

const SYSTEM = `You search the web for an assistant that builds Secular Solstice programs (songs, speeches and readings for a community gathering) in a songbook database.

When asked for a song's lyrics or a reading's text, find a page with the complete text and fetch it. Reply with the complete text exactly as written there: every verse, chorus and bridge in order, with its line breaks and a blank line between sections, not shortened, summarized or with repeats left out. Prefer the songwriter's or Secular Solstice's own pages (secularsolstice.github.io, the songwriter's site, Bandcamp) over lyrics aggregators. After the text, give the source URL, and the writer and composer as the source credits them. If you only find part of the text, say which part is missing. If versions differ, say how.

Otherwise reply with what bears on the query: facts, names and dates, each with its source. At most 250 words, no preamble. If you found nothing, say so.`;

export type SearchAnswer = { found: string; sources: { title: string; url: string }[]; model: string; searches: number; fetches: number };

export const webSearch = async (query: string, why: string | undefined, fullText: boolean, model: string): Promise<SearchAnswer> => {
  if (!process.env.ANTHROPIC_API_KEY) throw new Error('Web search isn’t set up on this server (no ANTHROPIC_API_KEY).');
  const client = new Anthropic();
  const ask = [`Query: ${query}`, why ? `Why: ${why}` : null, fullText ? 'Give the complete text, word for word.' : null].filter(Boolean).join('\n');
  const messages: Anthropic.Beta.BetaMessageParam[] = [{ role: 'user', content: ask }];
  let found: string[] = [];
  const sources = new Map<string, string>();
  let searches = 0;
  let fetches = 0;
  let servedBy = model;
  for (let resumes = 0; ; resumes++) {
    const message = await client.beta.messages.create({
      model,
      max_tokens: 16000,
      betas: ['server-side-fallback-2026-07-01', 'web-fetch-2025-09-10'],
      fallbacks: 'default',
      output_config: { effort: 'low' },
      system: SYSTEM,
      tools: [
        { type: 'web_search_20250305', name: 'web_search', max_uses: MAX_SEARCHES },
        { type: 'web_fetch_20250910', name: 'web_fetch', max_uses: MAX_FETCHES, max_content_tokens: 30_000 },
      ],
      messages,
    });
    servedBy = message.model;
    searches += message.usage.server_tool_use?.web_search_requests ?? 0;
    fetches += message.usage.server_tool_use?.web_fetch_requests ?? 0;
    // Only the text after the last tool use is the reply; text between searches is Claude thinking aloud.
    const reply: string[] = [];
    for (const block of message.content) {
      if (block.type === 'text') reply.push(block.text);
      else reply.length = 0;
      if (block.type === 'web_search_tool_result' && Array.isArray(block.content)) {
        for (const result of block.content) sources.set(result.url, result.title);
      }
    }
    if (reply.length) found = reply;
    if (message.stop_reason === 'refusal') found.push('(The search was declined.)');
    if (message.stop_reason !== 'pause_turn' || resumes >= MAX_RESUMES) break;
    messages.push({ role: 'assistant', content: message.content });
  }
  return {
    found: found.join('').trim() || 'The search found nothing to report.',
    sources: [...sources].map(([url, title]) => ({ title, url })).slice(0, 12),
    model: servedBy, searches, fetches,
  };
};
