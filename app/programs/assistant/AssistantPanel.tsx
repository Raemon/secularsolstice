'use client';

// Claude beside a program: each turn goes to app/api/assistant, which calls Claude on the site's key and runs the tools it
// asks for, as the logged-in user, against the database. The conversation, model, effort and instructions stay in this
// browser.

import type Anthropic from '@anthropic-ai/sdk';
import Link from 'next/link';
import Tooltip from '../../components/Tooltip';
import { FormEvent, ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import { useUser } from '../../contexts/UserContext';
import { ASK_EFFORTS, ASK_MODELS, AskEffort, AskEvent, AskModel, AssistantContext, DEFAULT_INSTRUCTIONS, DEFAULT_SEARCH_MODEL, INSTRUCTIONS_KEY, ToolRun } from './protocol';
import { stored, store } from '@/lib/storage';

const ROUTE = '/api/assistant';
const MODEL_KEY = 'program-assistant-model';
const EFFORT_KEY = 'program-assistant-effort';
const SEARCH_MODEL_KEY = 'program-assistant-search-model';
/** Rounds of tool calls in one answer before the chat pauses Claude. A whole program import takes many. */
const MAX_ROUNDS = 80;

export const CLAUDE_COLOR = '#D97757';

export const ClaudeSpark = ({ className = 'h-4 w-4' }: { className?: string }) => (
  <svg aria-hidden viewBox="0 0 24 24" className={`${className} shrink-0`}>
    <path fill={CLAUDE_COLOR} d="M12 1.5l1.6 7.1 5.9-4.3-4.3 5.9 7.1 1.6-7.1 1.6 4.3 5.9-5.9-4.3L12 22.5l-1.6-7.1-5.9 4.3 4.3-5.9-7.1-1.6 7.1-1.6-4.3-5.9 5.9 4.3z" />
  </svg>
);

// A site path starts with exactly one slash: browsers treat "//host" and "/\host" as links to another site
const inline = (text: string): ReactNode[] => text.split(/(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\((?:https?:\/\/|\/(?![\/\\]))[^)\s]+\))/).map((part, i) => {
  if (/^\*\*[^*]+\*\*$/.test(part)) return <strong key={i}>{part.slice(2, -2)}</strong>;
  if (/^`[^`]+`$/.test(part)) return <code key={i} className="font-mono text-xs text-gray-300">{part.slice(1, -1)}</code>;
  const link = /^\[([^\]]+)\]\(((?:https?:\/\/|\/(?![\/\\]))[^)\s]+)\)$/.exec(part);
  if (link) return <a key={i} href={link[2]} target={link[2].startsWith('/') ? undefined : '_blank'} rel="noopener noreferrer" className="text-link underline decoration-dotted">{link[1]}</a>;
  return part;
});

/** Claude's markdown, as far as its answers use it: headings, paragraphs, bullet lists, bold, code and links. */
const Rich = ({ text }: { text: string }) => (
  <>
    {text.split(/\n{2,}/).map((block, i) => {
      if (/^\s*[-*] /.test(block)) return <ul key={i} className="mb-2 list-disc pl-5">{block.split('\n').map((li, j) => <li key={j}>{inline(li.replace(/^\s*[-*] /, ''))}</li>)}</ul>;
      if (/^\s*\d+\. /.test(block)) return <ol key={i} className="mb-2 list-decimal pl-5">{block.split('\n').map((li, j) => <li key={j}>{inline(li.replace(/^\s*\d+\. /, ''))}</li>)}</ol>;
      const heading = /^#{1,4} (.*)$/.exec(block);
      if (heading) return <p key={i} className="mb-1 mt-3 font-semibold">{inline(heading[1])}</p>;
      return <p key={i} className="mb-2">{block.split('\n').flatMap((line, j) => (j ? [<br key={`b${j}`} />, ...inline(line)] : inline(line)))}</p>;
    })}
  </>
);

type Entry = { kind: 'me' | 'claude' | 'note'; text: string; error?: string; link?: string; thinking?: string; live?: boolean; ms?: number };

const ErrorTip = ({ error }: { error: string }) => <Tooltip content={error}><span tabIndex={0} className="cursor-help font-mono text-xs text-red-400 underline decoration-dotted">Error</span></Tooltip>;

const Thinking = ({ text, open }: { text: string; open: boolean }) => {
  const body = <div className="border-l-2 border-gray-700 pl-2.5 text-xs italic leading-[1.45] text-gray-400"><Rich text={text} /></div>;
  if (open) return <div className="mb-2"><div className="mb-1 font-mono text-xs text-gray-400">Thinking…</div>{body}</div>;
  return (
    <details className="mb-2">
      <summary className="cursor-pointer font-mono text-xs text-gray-400 hover:text-white">Thought</summary>
      <div className="mt-1">{body}</div>
    </details>
  );
};

const field = (input: unknown, key: string): string | null => {
  if (typeof input !== 'object' || input === null) return null;
  const value = (input as Record<string, unknown>)[key];
  return typeof value === 'string' ? value : null;
};

/** One line for each tool Claude ran, and a link where it made something the reader can open. */
const describeRun = (run: ToolRun): { text: string; link?: string } => {
  const r = run.result;
  switch (run.name) {
    case 'search_songs': return { text: `Searched${run.input && (run.input as Record<string, unknown>).inContent ? ' lyrics' : ''}: ${field(run.input, 'query') ?? ''}` };
    case 'get_song': return { text: 'Read a song' };
    case 'get_version': return { text: 'Read a version' };
    case 'compare_text': return { text: `Compared with an existing version${typeof r.similarity === 'number' ? ` (${Math.round(r.similarity * 100)}% alike)` : ''}` };
    case 'create_song': return { text: `Created song: ${field(run.input, 'title') ?? ''}`, link: typeof r.songId === 'string' ? `/songs/${r.songId}` : undefined };
    case 'create_version': return { text: `New version: ${field(run.input, 'label') ?? ''}`, link: typeof r.songId === 'string' && typeof r.versionId === 'string' ? `/songs/${r.songId}/${r.versionId}` : undefined };
    case 'list_programs': return { text: 'Listed programs' };
    case 'get_program': return { text: `Read program${typeof r.title === 'string' ? `: ${r.title}` : ''}` };
    case 'create_program': return { text: `Created program: ${field(run.input, 'title') ?? ''}`, link: typeof r.programId === 'string' ? `/programs/${r.programId}` : undefined };
    case 'update_program': return { text: 'Updated program details' };
    case 'set_program_structure': return { text: `Set the running order (${typeof r.elements === 'number' ? r.elements : '?'} pieces${typeof r.subprograms === 'number' && r.subprograms ? `, ${r.subprograms} sections` : ''})` };
    case 'web_search': {
      const query = field(run.input, 'query') ?? '';
      const fullText = typeof run.input === 'object' && run.input !== null && (run.input as Record<string, unknown>).fullText === true;
      const sources = Array.isArray(r.sources) ? r.sources.length : 0;
      return { text: `${fullText ? 'Looked up the words' : 'Searched the web'}: ${query}${sources ? ` (${sources} source${sources === 1 ? '' : 's'})` : ''}` };
    }
    case 'fetch_url': return { text: `Read ${field(run.input, 'url') ?? 'a link'}` };
    case 'call_api': return { text: `${field(run.input, 'method') ?? ''} ${field(run.input, 'path') ?? ''}` };
    default: return { text: `Used ${run.name}` };
  }
};

const seconds = (ms: number) => (ms < 60_000 ? `${Math.max(1, Math.round(ms / 1000))}s` : `${Math.floor(ms / 60_000)}m${String(Math.round((ms % 60_000) / 1000)).padStart(2, '0')}s`);

/** One turn from the server: Claude's thinking and text as they come, its tool runs, then the whole message. */
const turn = async (
  body: object,
  on: { thinking: (t: string) => void; text: (t: string) => void; tool: (run: ToolRun) => void },
  signal: AbortSignal,
): Promise<Extract<AskEvent, { type: 'done' }>> => {
  const response = await fetch(ROUTE, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body), signal });
  if (!response.ok || !response.body) {
    const detail = await response.text().catch(() => '');
    let message = detail;
    try {
      message = JSON.parse(detail).error ?? detail;
    } catch {
      // not JSON
    }
    throw new Error(`${message || response.status}`);
  }
  const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
  let buffer = '';
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += value;
    const lines = buffer.split('\n');
    buffer = lines.pop() ?? '';
    for (const line of lines) {
      if (!line.trim()) continue;
      const event: AskEvent = JSON.parse(line);
      if (event.type === 'text') on.text(event.text);
      else if (event.type === 'thinking') on.thinking(event.text);
      else if (event.type === 'tool') on.tool(event.run);
      else if (event.type === 'error') throw new Error(`${event.message}\n${event.detail}`);
      else return event;
    }
  }
  throw new Error('The answer stopped short.');
};

const SELECT = 'rounded border border-gray-700 bg-transparent px-1.5 py-1 font-mono text-xs text-gray-200';
const SMALL_BUTTON = 'rounded border border-gray-700 px-2.5 py-1 font-mono text-xs font-semibold uppercase tracking-[.06em] text-gray-200 hover:bg-gray-800';

export type AssistantSeed = { message: string; at: number };

type AssistantPanelProps = {
  context: AssistantContext;
  /** A message to send as the panel opens: a new one (by `at`) each time an import starts. */
  seed: AssistantSeed | null;
  onChanged: () => void;
  onClose: () => void;
};

const AssistantPanel = ({ context, seed, onChanged, onClose }: AssistantPanelProps) => {
  const { userId, user } = useUser();
  const [entries, setEntries] = useState<Entry[]>([]);
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState('');
  const [mcpToken, setMcpToken] = useState('');
  const [mcpTokenError, setMcpTokenError] = useState('');
  // The panel only renders in the browser (the page shows "Loading" until its data arrives), so storage can be read
  // here, before an import's first message is sent.
  const [model, setModel] = useState<AskModel>(() => ASK_MODELS.find(m => m.id === stored(MODEL_KEY))?.id ?? ASK_MODELS[0].id);
  const [effort, setEffort] = useState<AskEffort>(() => ASK_EFFORTS.find(e => e.id === stored(EFFORT_KEY))?.id ?? ASK_EFFORTS[0].id);
  const [searchModel, setSearchModel] = useState<AskModel>(() => ASK_MODELS.find(m => m.id === stored(SEARCH_MODEL_KEY))?.id ?? DEFAULT_SEARCH_MODEL);
  const [instructions, setInstructions] = useState(() => stored(INSTRUCTIONS_KEY) ?? DEFAULT_INSTRUCTIONS);
  const [origin, setOrigin] = useState('');
  const history = useRef<Anthropic.MessageParam[]>([]);
  const log = useRef<HTMLDivElement>(null);
  const box = useRef<HTMLTextAreaElement>(null);
  const talking = useRef(false);
  const stop = useRef<AbortController | null>(null);
  const seeded = useRef(0);
  const contextRef = useRef(context);
  contextRef.current = context;

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  useEffect(() => {
    log.current?.scrollTo({ top: log.current.scrollHeight });
  }, [entries]);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  }, [draft]);

  const converse = useCallback(async (said: string) => {
    if (talking.current || !userId) return;
    talking.current = true;
    setBusy(true);
    const controller = new AbortController();
    stop.current = controller;
    const add = (entry: Entry) => setEntries(e => [...e, entry]);
    const setLast = (entry: Entry) => setEntries(e => [...e.slice(0, -1), entry]);
    add({ kind: 'me', text: said });
    const { programId, programTitle } = contextRef.current;
    const content: Anthropic.ContentBlockParam[] = [
      { type: 'text', text: said },
      { type: 'text', text: `OPEN ON THE PAGE: ${programId ? `program "${programTitle ?? ''}" (programId ${programId})` : 'no program'}` },
    ];
    const last = history.current[history.current.length - 1];
    if (last?.role === 'user' && Array.isArray(last.content)) last.content.push(...content);
    else history.current.push({ role: 'user', content });
    try {
      for (let round = 0; ; round++) {
        let shown = '';
        let thought = '';
        const runs: ToolRun[] = [];
        const began = performance.now();
        const show = () => setLast({ kind: 'claude', text: shown, thinking: thought || undefined, live: true });
        add({ kind: 'claude', text: '', live: true });
        const done = await turn(
          { model, effort, searchModel, instructions, messages: history.current },
          {
            thinking: delta => { thought += delta; show(); },
            text: delta => { shown += delta; show(); },
            tool: run => { runs.push(run); },
          },
          controller.signal,
        );
        const calls = done.content.filter((b): b is Anthropic.ToolUseBlock => b.type === 'tool_use');
        const answered = done.stopReason === 'tool_use';
        // A tool call cut off mid-answer was never run, and an unanswered tool call would make every later turn fail.
        const kept = answered ? done.content : done.content.filter(b => b.type !== 'tool_use');
        history.current.push({ role: 'assistant', content: kept.length ? kept : [{ type: 'text', text: '(no reply)', citations: null }] });
        const text = done.content.flatMap(b => (b.type === 'text' ? [b.text] : [])).join('\n\n');
        const thinking = done.content.flatMap(b => (b.type === 'thinking' && b.thinking ? [b.thinking] : [])).join('\n\n') || undefined;
        if (text || thinking) setLast({ kind: 'claude', text, thinking, ms: performance.now() - began });
        else setEntries(e => e.slice(0, -1));
        for (const run of runs) {
          const { text: label, link } = describeRun(run);
          add({ kind: 'note', text: label, link, error: typeof run.result.error === 'string' ? run.result.error : undefined, ms: run.ms });
        }
        if (done.changed) onChanged();
        if (done.stopReason === 'refusal') {
          add({ kind: 'note', text: 'Claude declined to continue.' });
          break;
        }
        if (!answered || !calls.length) {
          if (done.stopReason === 'max_tokens') add({ kind: 'note', text: 'Claude ran out of room; say "continue" to let it go on.' });
          break;
        }
        const results: Anthropic.ToolResultBlockParam[] = calls.map(call => {
          const run = runs.find(r => r.id === call.id);
          const result = run?.result ?? { error: 'The tool did not run.' };
          return { type: 'tool_result', tool_use_id: call.id, content: JSON.stringify(result), ...('error' in result ? { is_error: true } : {}) };
        });
        if (round >= MAX_ROUNDS) {
          history.current.push({ role: 'user', content: [...results, { type: 'text', text: 'Paused: too many tool calls in one answer. Summarize progress so far.' }] });
          add({ kind: 'note', text: 'Claude used many tools in one go; say "continue" to let it go on.' });
          break;
        }
        history.current.push({ role: 'user', content: results });
      }
    } catch (e) {
      const stopped = controller.signal.aborted;
      const detail = e instanceof Error ? e.message : String(e);
      // The server may have run some of the tools before the answer broke off, so Claude is told rather than the message
      // being taken back. The note goes into the last user message, and the next message joins it.
      const note: Anthropic.TextBlockParam = { type: 'text', text: `(Your answer here was ${stopped ? 'stopped by the user' : `cut off: ${detail}`}. Tools you called in it may have run: check what exists before redoing anything.)` };
      const lastNow = history.current[history.current.length - 1];
      if (lastNow?.role === 'user' && Array.isArray(lastNow.content)) lastNow.content.push(note);
      else history.current.push({ role: 'user', content: [note] });
      setEntries(es => [...es.filter(x => !x.live), stopped ? { kind: 'note', text: 'Stopped.' } : { kind: 'claude', text: 'Claude couldn’t answer.', error: detail }]);
      onChanged();
    } finally {
      talking.current = false;
      stop.current = null;
      setBusy(false);
    }
  }, [userId, model, effort, searchModel, instructions, onChanged]);

  useEffect(() => {
    if (!seed || seed.at === seeded.current || !userId) return;
    seeded.current = seed.at;
    void converse(seed.message);
  }, [seed, userId, converse]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const text = draft.trim();
    if (!text || busy) return;
    setDraft('');
    void converse(text);
  };

  const showMcpToken = async () => {
    const response = await fetch('/api/mcp/token', { method: 'POST' });
    const data = await response.json().catch(() => ({}));
    if (response.ok) setMcpToken(data.token);
    else setMcpTokenError(data.error || 'Could not make a token.');
  };

  const startOver = () => {
    if (busy) return;
    history.current = [];
    setEntries([]);
  };

  const mcpUrl = `${origin}/api/mcp`;
  const mcpCommand = `claude mcp add --transport http solstice ${mcpUrl} --header "Authorization: Bearer ${mcpToken}"`;

  return (
    <section className="flex h-full min-h-0 flex-col border-l border-gray-700 bg-[#0c0b14] text-sm leading-[1.5] text-gray-100" aria-label="Claude">
      <header className="flex flex-wrap items-center gap-2 border-b border-gray-700 px-3.5 py-2.5">
        <ClaudeSpark className="h-3.5 w-3.5" />
        <span className="font-mono text-xs font-semibold uppercase tracking-[.08em]">Claude</span>
        <button type="button" onClick={startOver} disabled={busy || !entries.length} className="ml-auto font-mono text-xs text-gray-400 hover:text-white disabled:opacity-30">New chat</button>
        <button type="button" onClick={onClose} aria-label="Close Claude" className="rounded p-1 text-gray-400 hover:text-white">
          <svg aria-hidden viewBox="0 0 24 24" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round"><path d="M6 6l12 12M18 6L6 18" /></svg>
        </button>
        <div className="flex w-full flex-wrap gap-1.5">
          <select className={SELECT} value={model} aria-label="Model" onChange={e => { const m = ASK_MODELS.find(x => x.id === e.target.value); if (m) { setModel(m.id); store(MODEL_KEY, m.id); } }}>
            {ASK_MODELS.map(m => <option key={m.id} value={m.id} className="bg-black">{m.name}</option>)}
          </select>
          <select className={SELECT} value={effort} aria-label="Effort" onChange={e => { const x = ASK_EFFORTS.find(y => y.id === e.target.value); if (x) { setEffort(x.id); store(EFFORT_KEY, x.id); } }}>
            {ASK_EFFORTS.map(x => <option key={x.id} value={x.id} className="bg-black">{x.name}</option>)}
          </select>
          <Tooltip content="Model for web searches" placement="bottom">
            <select className={SELECT} value={searchModel} aria-label="Model for web searches" onChange={e => { const m = ASK_MODELS.find(x => x.id === e.target.value); if (m) { setSearchModel(m.id); store(SEARCH_MODEL_KEY, m.id); } }}>
              {ASK_MODELS.map(m => <option key={m.id} value={m.id} className="bg-black">Search: {m.name}</option>)}
            </select>
          </Tooltip>
        </div>
      </header>
      <details className="border-b border-gray-700 text-xs text-gray-400">
        <summary className="cursor-pointer px-3.5 py-2 font-mono text-xs font-semibold uppercase tracking-[.06em]">Instructions to Claude</summary>
        <textarea
          className="block h-56 w-full resize-y border-y border-gray-700 bg-[#14131f] px-3 py-2 font-mono text-xs leading-[1.45] text-gray-100 outline-none"
          value={instructions} aria-label="Instructions to Claude"
          onChange={e => { setInstructions(e.target.value); store(INSTRUCTIONS_KEY, e.target.value); }}
        />
        <div className="flex items-center justify-between gap-2 px-3 py-2">
          <span>A reference to the site’s songs, programs, API and web search is added before these.</span>
          <button type="button" className={SMALL_BUTTON} onClick={() => { setInstructions(DEFAULT_INSTRUCTIONS); store(INSTRUCTIONS_KEY, null); }}>Reset</button>
        </div>
      </details>
      <details className="border-b border-gray-700 text-xs text-gray-400">
        <summary className="cursor-pointer px-3.5 py-2 font-mono text-xs font-semibold uppercase tracking-[.06em]">Connect over MCP</summary>
        <div className="space-y-2 px-3.5 pb-3">
          <p>The same tools, for Claude Code, Claude Desktop or any MCP client, acting as {user?.username ?? 'you'}. The token is your login for a year, or until your password or Google sign-in changes: keep it private.</p>
          <div className="font-mono text-xs text-gray-300">URL: <span className="select-all break-all">{mcpUrl}</span></div>
          {mcpToken ? (
            <>
              <div className="font-mono text-xs text-gray-300">Header: <span className="select-all break-all">Authorization: Bearer {mcpToken}</span></div>
              <div className="font-mono text-xs text-gray-300">Claude Code: <span className="select-all break-all">{mcpCommand}</span></div>
            </>
          ) : (
            <button type="button" className={SMALL_BUTTON} disabled={!userId} onClick={showMcpToken}>Show token</button>
          )}
          {mcpTokenError && <p className="text-red-400">{mcpTokenError}</p>}
          <p>Or connect any AI with no token: it gets its own account, and everything it changes is signed with its name and the name of the person it works for (or its IP address).</p>
          <div className="font-mono text-xs text-gray-300">URL: <span className="select-all break-all">{mcpUrl}?ai=Claude&amp;owner={encodeURIComponent(user?.username ?? 'your name')}</span></div>
        </div>
      </details>
      <div ref={log} className="flex flex-1 flex-col gap-3 overflow-y-auto px-3.5 pb-1.5 pt-3.5" aria-live="polite">
        {entries.length === 0 && (
          <p className="text-gray-400">Ask Claude to build or change {context.programTitle ? <>“{context.programTitle}”</> : 'a program'}: add songs, reorder, find the right versions, or import a whole program from a document.</p>
        )}
        {entries.map((entry, i) => (
          entry.kind === 'me' ? (
            <div key={i} className="max-h-60 max-w-[85%] self-end overflow-y-auto whitespace-pre-wrap rounded-md bg-[#232136] px-[11px] py-[7px] [overflow-wrap:anywhere]">{entry.text}</div>
          ) : entry.kind === 'note' ? (
            <div key={i} className="flex gap-[1ch] font-mono text-xs text-gray-400">
              <Tooltip content={entry.text} wrapperClassName="min-w-0"><span className="block truncate">{entry.link ? <Link href={entry.link} className="underline decoration-dotted hover:text-gray-300">{entry.text}</Link> : entry.text}</span></Tooltip>
              {entry.error && <ErrorTip error={entry.error} />}
              {entry.ms !== undefined && <span className="ml-auto shrink-0">{seconds(entry.ms)}</span>}
            </div>
          ) : (
            <div key={i} className="[overflow-wrap:anywhere]">
              {entry.thinking && <Thinking text={entry.thinking} open={!!entry.live && !entry.text} />}
              {entry.live && !entry.text && !entry.thinking && <p className="mb-2 text-gray-400">Thinking…</p>}
              {entry.text && <Rich text={entry.text} />}
              {entry.error && <ErrorTip error={entry.error} />}
            </div>
          )
        ))}
      </div>
      <form onSubmit={submit} className="mx-3.5 mb-4 mt-2 flex items-start gap-2 rounded-md border border-gray-700 px-3 py-2.5 focus-within:border-gray-500">
        <ClaudeSpark className="mt-0.5 h-4 w-4" />
        <textarea
          ref={box} rows={1} value={draft} onChange={e => setDraft(e.target.value)}
          placeholder={userId ? 'Ask Claude to change this program' : 'Log in to use Claude'} aria-label="Message to Claude" disabled={!userId}
          onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) submit(e); }}
          className="min-w-0 flex-1 resize-none bg-transparent leading-[1.4] text-gray-100 outline-none placeholder:text-gray-400"
        />
        {busy ? (
          <button type="button" onClick={() => stop.current?.abort()} className="shrink-0 font-mono text-xs text-gray-400 hover:text-white">Stop</button>
        ) : (
          <button type="submit" aria-label="Send" disabled={!draft.trim()} className="shrink-0 text-gray-400 hover:text-white disabled:opacity-0">
            <svg aria-hidden viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"><path d="M5 12h14M13 6l6 6-6 6" /></svg>
          </button>
        )}
      </form>
    </section>
  );
};

export default AssistantPanel;
