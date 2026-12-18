import sql from '@/lib/db';
import { getProgramById, latestProgramVersionCte, listPrograms } from '@/lib/programsRepository';
import { getSongWithVersions, getVersionById, latestVersionPerLabelCte } from '@/lib/songsRepository';
import type { Actor } from './actor';
import { apiRouteList, callApi } from './apiRoutes';
import { fetchDocument } from './fetchDocument';
import { compareTexts } from './compareText';
import { DEFAULT_SEARCH_MODEL, webSearch } from './webSearch';

// The tools Claude uses on the songs and programs database, for the chat (app/api/assistant) and the MCP server
// (app/api/mcp) alike. Every change goes through the site's own API routes, so locks and permissions hold for Claude as
// for the user it acts for.

type JsonSchema = { type: 'object'; properties: Record<string, unknown>; required?: string[] };
export type ToolDefinition = { name: string; description: string; input_schema: JsonSchema };
type Input = Record<string, unknown>;

const str = (input: Input, key: string): string | undefined => (typeof input[key] === 'string' ? (input[key] as string) : undefined);
const requireStr = (input: Input, key: string): string => {
  const value = str(input, key)?.trim();
  if (!value) throw new Error(`${key} is required`);
  return value;
};
const strArray = (input: Input, key: string): string[] | undefined =>
  Array.isArray(input[key]) && (input[key] as unknown[]).every(x => typeof x === 'string') ? (input[key] as string[]) : undefined;

const STRING = { type: 'string' };
const STRINGS = { type: 'array', items: { type: 'string' } };

export const TOOL_DEFINITIONS: ToolDefinition[] = [
  {
    name: 'search_songs',
    description: 'Find songs, speeches and activities by title (fuzzy: tolerant of typos, punctuation and word order), or with inContent: true by text inside their files (a first line, a phrase). Returns each match with its latest version per label: version id, label, who made it, when, its program credits, and how many programs use it.',
    input_schema: { type: 'object', properties: { query: STRING, inContent: { type: 'boolean' }, tags: { ...STRINGS, description: 'only songs with all of these tags, e.g. ["speech"]' }, limit: { type: 'number', description: 'default 10, max 40' } }, required: ['query'] },
  },
  {
    name: 'get_song',
    description: 'A song with its tags and the latest version of each label. includeContent: true adds each version\'s text.',
    input_schema: { type: 'object', properties: { songId: STRING, includeContent: { type: 'boolean' } }, required: ['songId'] },
  },
  {
    name: 'get_version',
    description: 'One version: label, content, credits, lineage (previousVersionId / nextVersionId), and the song it belongs to.',
    input_schema: { type: 'object', properties: { versionId: STRING }, required: ['versionId'] },
  },
  {
    name: 'compare_text',
    description: 'Compare text (e.g. from the document being imported) with an existing version\'s content, word by word, ignoring case, punctuation, whitespace and chord markup. Returns a similarity from 0 to 1 and every changed passage, so you can tell a typo or formatting difference (reuse the version) from a deliberate rewording (make a new version).',
    input_schema: { type: 'object', properties: { versionId: STRING, text: STRING }, required: ['versionId', 'text'] },
  },
  {
    name: 'create_song',
    description: 'Create a new song (or speech, activity…) with a first version. Search first: only create a song that doesn\'t exist.',
    input_schema: {
      type: 'object',
      properties: {
        title: STRING,
        tags: { ...STRINGS, description: 'e.g. ["song"], ["speech"], ["activity"]; default ["song"]' },
        versionLabel: { ...STRING, description: 'the first version\'s file name, e.g. "lyrics.txt" or "speech.md"' },
        content: STRING,
        programCredits: { ...STRING, description: 'credit line for the printed program, e.g. "Words & music: Jane Doe"' },
        slideCredits: STRING,
      },
      required: ['title', 'versionLabel', 'content'],
    },
  },
  {
    name: 'create_version',
    description: 'Add a version to an existing song. Give previousVersionId to make it the next edition of that version (same label, new text); leave it out for a separate arrangement or file.',
    input_schema: {
      type: 'object',
      properties: { songId: STRING, label: STRING, content: STRING, previousVersionId: STRING, programCredits: STRING, slideCredits: STRING, bpm: { type: 'number' }, transpose: { type: 'number' } },
      required: ['songId', 'label', 'content'],
    },
  },
  {
    name: 'list_programs',
    description: 'All programs (titles, ids, who made them, whether subprogram or locked, how many elements). query filters by title.',
    input_schema: { type: 'object', properties: { query: STRING } },
  },
  {
    name: 'get_program',
    description: 'A program with its elements in order (version id, song title, label, tags) and its subprograms, each with their own elements.',
    input_schema: { type: 'object', properties: { programId: STRING }, required: ['programId'] },
  },
  {
    name: 'create_program',
    description: 'Create a program. With parentProgramId it is created as a subprogram (e.g. a section like "Act I: Dusk") and appended to the parent\'s subprograms.',
    input_schema: { type: 'object', properties: { title: STRING, parentProgramId: STRING, isSubprogram: { type: 'boolean' }, printProgramForeword: STRING, printProgramEpitaph: STRING }, required: ['title'] },
  },
  {
    name: 'update_program',
    description: 'Change a program\'s title, performance date (programDate: YYYY or YYYY-MM-DD), print-program foreword or epitaph, slide video URL, subprogram flag or lock. Only the fields given change.',
    input_schema: { type: 'object', properties: { programId: STRING, title: STRING, programDate: STRING, printProgramForeword: STRING, printProgramEpitaph: STRING, videoUrl: STRING, isSubprogram: { type: 'boolean' }, locked: { type: 'boolean' } }, required: ['programId'] },
  },
  {
    name: 'set_program_structure',
    description: 'Replace a program\'s elements (version ids, in order) and, if given, its subprograms (program ids, in order). Every id is checked before saving.',
    input_schema: { type: 'object', properties: { programId: STRING, elementIds: STRINGS, programIds: STRINGS }, required: ['programId', 'elementIds'] },
  },
  {
    name: 'fetch_url',
    description: 'Read a public web page or document as text. Google Docs, Sheets and Drive links are fetched as their plain-text export. Long documents come in pages: follow nextOffset.',
    input_schema: { type: 'object', properties: { url: STRING, offset: { type: 'number', description: 'where to start reading, for long documents (from nextOffset)' } }, required: ['url'] },
  },
  {
    name: 'web_search',
    description: 'Search the web. Another model searches, reads the pages it needs and reports back with sources. With fullText: true it reads the page with a song\'s lyrics or a reading\'s text and returns that page\'s text whole in `pages`, with which page has the complete words and its credits in `found` (use this to find the words of a new song). Takes 10–60 seconds; several calls in one turn run at the same time.',
    input_schema: { type: 'object', properties: { query: { ...STRING, description: 'e.g. "Brighter Than Today by Raymond Arnold, lyrics"' }, why: { ...STRING, description: 'what you need it for, so the search knows what to look for' }, fullText: { type: 'boolean' } }, required: ['query'] },
  },
  {
    name: 'call_api',
    description: `Call any route of the site's API as the current user, for anything the other tools don't cover. You are logged in as that user, and (on POST) createdBy is filled in for you. Routes:\n${apiRouteList()}`,
    input_schema: {
      type: 'object',
      properties: { method: { type: 'string', enum: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE'] }, path: { ...STRING, description: 'e.g. /api/songs/<id>' }, query: { type: 'object', additionalProperties: { type: 'string' } }, body: { type: 'object' } },
      required: ['method', 'path'],
    },
  },
];

const normalizeTitle = (title: string) => title.toLowerCase().replace(/[_\-]+/g, ' ').replace(/[^\p{L}\p{N} ]+/gu, '').replace(/\s+/g, ' ').trim();

const bigrams = (s: string) => {
  const grams = new Map<string, number>();
  for (let i = 0; i < s.length - 1; i++) {
    const g = s.slice(i, i + 2);
    grams.set(g, (grams.get(g) ?? 0) + 1);
  }
  return grams;
};

const titleScore = (query: string, title: string): number => {
  const q = normalizeTitle(query);
  const t = normalizeTitle(title);
  if (!q || !t) return 0;
  if (q === t) return 1;
  if (t.includes(q) || q.includes(t)) return 0.9;
  const a = bigrams(q);
  const b = bigrams(t);
  let overlap = 0;
  a.forEach((count, g) => { overlap += Math.min(count, b.get(g) ?? 0); });
  const dice = (2 * overlap) / Math.max(1, q.length - 1 + t.length - 1);
  const qWords = new Set(q.split(' '));
  const shared = t.split(' ').filter(w => qWords.has(w)).length / Math.max(qWords.size, 1);
  return Math.max(dice, shared * 0.85);
};

type SongMatchRow = { song_id: string; title: string; tags: string[] | null; version_id: string | null; label: string | null; created_by: string | null; created_at: string | null; program_credits: string | null };

const versionUsage = async (versionIds: string[]): Promise<Record<string, number>> => {
  if (versionIds.length === 0) return {};
  const rows = await sql`
    with latest_versions as (${latestProgramVersionCte()})
    select e.id, count(*)::int as uses
    from latest_versions lv, unnest(lv.element_ids) as e(id)
    where lv.archived = false and e.id = any(${versionIds}::uuid[])
    group by e.id
  `;
  return Object.fromEntries((rows as { id: string; uses: number }[]).map(r => [r.id, r.uses]));
};

// Drafts are found only for their creator and admins, as on the site's lists.
const searchSongs = async (actor: Actor, input: Input) => {
  const visibleDraft = sql`(s.draft = false or ${actor.isAdmin} or s.created_by = ${actor.username})`;
  const query = requireStr(input, 'query');
  const limit = Math.min(Math.max(Number(input.limit) || 10, 1), 40);
  const tags = strArray(input, 'tags') ?? [];
  let songIds: string[];
  if (input.inContent === true) {
    const rows = await sql`
      with latest_per_label as (${latestVersionPerLabelCte()})
      select distinct v.song_id from latest_per_label v join songs s on s.id = v.song_id
      where s.archived = false and ${visibleDraft} and v.content ilike ${`%${query}%`}
      limit ${limit}
    `;
    songIds = (rows as { song_id: string }[]).map(r => r.song_id);
  } else {
    const rows = await sql`select s.id, s.title from songs s where s.archived = false and ${visibleDraft}` as { id: string; title: string }[];
    songIds = rows
      .map(r => ({ id: r.id, score: titleScore(query, r.title) }))
      .filter(r => r.score >= 0.45)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit * 2)
      .map(r => r.id);
  }
  if (songIds.length === 0) return { matches: [] };
  const rows = await sql`
    with latest_per_label as (${latestVersionPerLabelCte()})
    select s.id as song_id, s.title, s.tags, v.id as version_id, v.label, v.created_by, v.created_at, v.program_credits
    from songs s left join latest_per_label v on v.song_id = s.id
    where s.id = any(${songIds}::uuid[])
    order by v.created_at desc nulls last
  ` as SongMatchRow[];
  const usage = await versionUsage(rows.flatMap(r => (r.version_id ? [r.version_id] : [])));
  const bySong = new Map<string, { songId: string; title: string; tags: string[]; versions: unknown[] }>();
  for (const row of rows) {
    if (tags.length && !tags.every(t => (row.tags ?? []).includes(t))) continue;
    const song = bySong.get(row.song_id) ?? { songId: row.song_id, title: row.title, tags: row.tags ?? [], versions: [] };
    if (row.version_id) song.versions.push({ versionId: row.version_id, label: row.label, createdBy: row.created_by, createdAt: row.created_at, programCredits: row.program_credits, usedInPrograms: usage[row.version_id] ?? 0 });
    bySong.set(row.song_id, song);
  }
  const ordered = songIds.flatMap(id => (bySong.has(id) ? [bySong.get(id)] : []));
  return { matches: ordered.slice(0, limit) };
};

const getSong = async (input: Input) => {
  const song = await getSongWithVersions(requireStr(input, 'songId'));
  if (!song) return { error: 'Song not found' };
  const usage = await versionUsage(song.versions.map(v => v.id));
  return {
    songId: song.id, title: song.title, tags: song.tags, createdBy: song.createdBy,
    versions: song.versions.map(v => ({
      versionId: v.id, label: v.label, createdBy: v.createdBy, createdAt: v.createdAt, programCredits: v.programCredits, slideCredits: v.slideCredits,
      previousVersionId: v.previousVersionId, usedInPrograms: usage[v.id] ?? 0, hasAudio: !!v.audioUrl, blobUrl: v.blobUrl,
      ...(input.includeContent === true ? { content: v.content } : {}),
    })),
  };
};

const getVersion = async (input: Input) => {
  const version = await getVersionById(requireStr(input, 'versionId'));
  if (!version) return { error: 'Version not found' };
  const song = await getSongWithVersions(version.songId);
  const { renderedContent: _rendered, ...rest } = version;
  return { ...rest, songTitle: song?.title ?? null, tags: song?.tags ?? [] };
};

const compareText = async (input: Input) => {
  const version = await getVersionById(requireStr(input, 'versionId'));
  if (!version) return { error: 'Version not found' };
  if (!version.content) return { error: 'That version has no text content.' };
  return compareTexts(version.content, requireStr(input, 'text'));
};

type ApiResult = { status: number; data: unknown };
const ok = (result: ApiResult) => {
  if (result.status >= 400) {
    const data = result.data;
    const message = typeof data === 'object' && data !== null && 'error' in data ? String((data as { error: unknown }).error) : `HTTP ${result.status}`;
    throw new Error(message);
  }
  return result.data;
};
const field = (data: unknown, key: string): unknown => (typeof data === 'object' && data !== null ? (data as Record<string, unknown>)[key] : undefined);

const pick = (input: Input, keys: string[]) => Object.fromEntries(keys.filter(k => input[k] !== undefined).map(k => [k, input[k]]));

const createSongTool = async (actor: Actor, input: Input) => {
  const data = ok(await callApi(actor, {
    method: 'POST', path: '/api/songs',
    body: { title: requireStr(input, 'title'), tags: strArray(input, 'tags') ?? ['song'], versionLabel: requireStr(input, 'versionLabel'), content: requireStr(input, 'content'), ...pick(input, ['programCredits', 'slideCredits']) },
  }));
  const song = field(data, 'song');
  const version = field(data, 'version');
  return { songId: field(song, 'id'), title: field(song, 'title'), versionId: field(version, 'id'), label: field(version, 'label') };
};

const createVersionTool = async (actor: Actor, input: Input) => {
  const data = ok(await callApi(actor, {
    method: 'POST', path: '/api/songs/versions',
    body: { songId: requireStr(input, 'songId'), label: requireStr(input, 'label'), content: requireStr(input, 'content'), ...pick(input, ['previousVersionId', 'programCredits', 'slideCredits', 'bpm', 'transpose']) },
  }));
  const version = field(data, 'version');
  return { versionId: field(version, 'id'), songId: field(version, 'songId'), label: field(version, 'label'), previousVersionId: field(version, 'previousVersionId') };
};

const listProgramsTool = async (actor: Actor, input: Input) => {
  const query = str(input, 'query')?.toLowerCase().trim();
  const programs = await listPrograms({ viewer: actor });
  return {
    programs: programs
      .filter(p => !query || (p.title ?? '').toLowerCase().includes(query))
      .map(p => ({ programId: p.id, title: p.title, createdBy: p.createdBy, createdAt: p.createdAt, isSubprogram: p.isSubprogram, locked: p.locked, draft: p.draft, elements: p.elementIds.length, subprograms: p.programIds.length })),
  };
};

type ElementRow = { id: string; label: string; song_id: string; title: string; tags: string[] | null; program_credits: string | null };

const describeProgram = async (programId: string, depth: number, seen: Set<string>): Promise<unknown> => {
  const program = await getProgramById(programId);
  if (!program) return { programId, error: 'Program not found' };
  seen.add(programId);
  const rows = program.elementIds.length
    ? await sql`select v.id, v.label, v.song_id, s.title, s.tags, v.program_credits from song_versions v join songs s on s.id = v.song_id where v.id = any(${program.elementIds}::uuid[])` as ElementRow[]
    : [];
  const byId = new Map(rows.map(r => [r.id, r]));
  const subprograms = [];
  for (const id of program.programIds) {
    subprograms.push(depth < 3 && !seen.has(id) ? await describeProgram(id, depth + 1, seen) : { programId: id, note: 'not expanded' });
  }
  return {
    programId: program.id, title: program.title, createdBy: program.createdBy, isSubprogram: program.isSubprogram, locked: program.locked, draft: program.draft,
    printProgramForeword: program.printProgramForeword, printProgramEpitaph: program.printProgramEpitaph, programDate: program.programDate, videoUrl: program.videoUrl,
    elements: program.elementIds.map((id, index) => {
      const row = byId.get(id);
      return row
        ? { position: index + 1, versionId: id, songId: row.song_id, songTitle: row.title, label: row.label, tags: row.tags ?? [], programCredits: row.program_credits }
        : { position: index + 1, versionId: id, missing: true };
    }),
    subprograms,
  };
};

const createProgramTool = async (actor: Actor, input: Input) => {
  const parentProgramId = str(input, 'parentProgramId');
  const created = ok(await callApi(actor, {
    method: 'POST', path: '/api/programs',
    body: { title: requireStr(input, 'title'), isSubprogram: input.isSubprogram === true || !!parentProgramId },
  }));
  const programId = String(field(field(created, 'program'), 'id'));
  const extras = pick(input, ['printProgramForeword', 'printProgramEpitaph']);
  if (Object.keys(extras).length) ok(await callApi(actor, { method: 'PATCH', path: `/api/programs/${programId}`, body: extras }));
  if (parentProgramId) {
    const parent = await getProgramById(parentProgramId);
    if (!parent) throw new Error(`Created ${programId}, but parent program ${parentProgramId} was not found`);
    ok(await callApi(actor, { method: 'PATCH', path: `/api/programs/${parentProgramId}`, body: { elementIds: parent.elementIds, programIds: [...parent.programIds, programId] } }));
  }
  return { programId, title: input.title, parentProgramId: parentProgramId ?? null };
};

const updateProgramTool = async (actor: Actor, input: Input) => {
  const programId = requireStr(input, 'programId');
  const updates = pick(input, ['title', 'programDate', 'printProgramForeword', 'printProgramEpitaph', 'videoUrl', 'isSubprogram', 'locked']);
  if (Object.keys(updates).length === 0) throw new Error('Give at least one field to change');
  const data = ok(await callApi(actor, { method: 'PATCH', path: `/api/programs/${programId}`, body: updates }));
  return { program: field(data, 'program') };
};

const setProgramStructure = async (actor: Actor, input: Input) => {
  const programId = requireStr(input, 'programId');
  const elementIds = strArray(input, 'elementIds');
  if (!elementIds) throw new Error('elementIds must be an array of version ids');
  const program = await getProgramById(programId);
  if (!program) throw new Error('Program not found');
  const programIds = strArray(input, 'programIds') ?? program.programIds;
  const uuid = /^[0-9a-f-]{36}$/i;
  const badShape = [...elementIds, ...programIds].filter(id => !uuid.test(id));
  if (badShape.length) throw new Error(`Not ids: ${badShape.join(', ')}`);
  const found = elementIds.length ? await sql`select id from song_versions where archived = false and id = any(${elementIds}::uuid[])` as { id: string }[] : [];
  const missingVersions = elementIds.filter(id => !found.some(r => r.id === id));
  if (missingVersions.length) throw new Error(`No such (or archived) versions: ${missingVersions.join(', ')}`);
  for (const id of programIds) {
    if (id === programId) throw new Error('A program cannot contain itself');
    if (!(await getProgramById(id))) throw new Error(`No such program: ${id}`);
  }
  ok(await callApi(actor, { method: 'PATCH', path: `/api/programs/${programId}`, body: { elementIds, programIds } }));
  return { programId, elements: elementIds.length, subprograms: programIds.length };
};

const MAX_RESULT = 100_000;

/** `signal` ends a slow tool (a web search) when the request's time runs out or the user stops it. */
export type ToolOptions = { searchModel?: string; signal?: AbortSignal };

/** Runs one tool as `actor`; errors come back as `{error}` for Claude to read and correct. */
export const runTool = async (actor: Actor, name: string, rawInput: unknown, options: ToolOptions = {}): Promise<Record<string, unknown>> => {
  const input: Input = typeof rawInput === 'object' && rawInput !== null && !Array.isArray(rawInput) ? (rawInput as Input) : {};
  try {
    let result: unknown;
    switch (name) {
      case 'search_songs': result = await searchSongs(actor, input); break;
      case 'get_song': result = await getSong(input); break;
      case 'get_version': result = await getVersion(input); break;
      case 'compare_text': result = await compareText(input); break;
      case 'create_song': result = await createSongTool(actor, input); break;
      case 'create_version': result = await createVersionTool(actor, input); break;
      case 'list_programs': result = await listProgramsTool(actor, input); break;
      case 'get_program': result = await describeProgram(requireStr(input, 'programId'), 0, new Set()); break;
      case 'create_program': result = await createProgramTool(actor, input); break;
      case 'update_program': result = await updateProgramTool(actor, input); break;
      case 'set_program_structure': result = await setProgramStructure(actor, input); break;
      case 'fetch_url': result = await fetchDocument(requireStr(input, 'url'), Number(input.offset) || 0); break;
      case 'web_search': result = await webSearch(requireStr(input, 'query'), str(input, 'why'), input.fullText === true, options.searchModel ?? DEFAULT_SEARCH_MODEL, options.signal); break;
      case 'call_api': {
        const query = typeof input.query === 'object' && input.query !== null ? Object.fromEntries(Object.entries(input.query).map(([k, v]) => [k, String(v)])) : undefined;
        result = await callApi(actor, { method: requireStr(input, 'method'), path: requireStr(input, 'path'), query, body: input.body });
        break;
      }
      default: return { error: `Unknown tool ${name}` };
    }
    const record = typeof result === 'object' && result !== null && !Array.isArray(result) ? (result as Record<string, unknown>) : { result };
    const size = JSON.stringify(record).length;
    return size > MAX_RESULT ? { error: `The result was too large (${size} characters). Ask for less, e.g. without content or with a narrower query.` } : record;
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) };
  }
};

/** Not offered to an AI without an account: they run on the site's own API key and fetch from its servers. */
export const ACCOUNT_ONLY_TOOLS = new Set(['web_search', 'fetch_url']);

/** Tools that change the database: the chat refreshes the page after any of these. */
export const WRITE_TOOLS = new Set(['create_song', 'create_version', 'create_program', 'update_program', 'set_program_structure', 'call_api']);

export const REFERENCE = `THE SITE
Secular Solstice programs are built from songs. A "song" is any piece: a song, a speech, an activity, a reading, told apart by tags ("song", "speech", "activity", "text"…). Each song has versions, one per file label (e.g. "lyrics.txt", "chords.chordmark", "speech.md", "README.md"), and each label has a lineage: a new edition of a version points back to it with previousVersionId.
A program is an ordered list of elements, each a version id, plus an ordered list of subprograms (programs with isSubprogram: true, used for acts or sections). Programs keep a full history; every change makes a new program version.
Print programs use each version's programCredits; slides use slideCredits.
Song files are plain text: lyrics as written to be sung, one line per sung line, a blank line between verses and choruses (label e.g. "lyrics.txt"); speeches and readings as markdown ("speech.md"). Look at an existing song's files before making new ones, and follow the same conventions.
You act as the logged-in user. A locked program can't be rearranged; tell the user rather than trying to work around it.`;
