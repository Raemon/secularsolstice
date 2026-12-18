import { NextRequest } from 'next/server';
import { SESSION_COOKIE, createToken } from '@/lib/session';
import { getActorCredentials, type Actor } from './actor';

// Every route under app/api, so Claude can reach the whole API by calling the handlers in-process. Left out: the password
// logins (ai-login, users/auth), debug/env, and the admin actions a hostile imported document could talk Claude into and
// that can't be undone from the site: restoring backups, granting or removing users, the bulk import.

type RouteModule = Record<string, unknown>;

type RouteEntry = {
  path: string;
  methods: string;
  note: string;
  load: () => Promise<RouteModule>;
};

export const API_ROUTES: RouteEntry[] = [
  { path: '/api/songs', methods: 'GET POST', note: 'GET: all songs with latest version per label, without drafts the caller may not see listed (?limit&offset&maxVersions&excludeIds paginate, &includeArchived=1 adds archived songs; ?song=<title>&file=<label> returns one file\'s content). POST {title, tags?, versionLabel?, content?, slideCredits?, programCredits?, readme?, draft?, createdBy}', load: () => import('@/app/api/songs/route') },
  { path: '/api/songs/[id]', methods: 'GET PATCH', note: 'GET returns the song (archived ones too, marked archived: true); ?changes=1 adds its log of title, tag, archived and draft changes. PATCH one of {title} (creator/admin) | {tags: string[]} | {archived: boolean} | {draft: boolean} (creator/admin); each change is logged with who made it. Archived means hidden from lists by default, not deleted', load: () => import('@/app/api/songs/[id]/route') },
  { path: '/api/songs/export', methods: 'GET', note: 'zip export of all songs', load: () => import('@/app/api/songs/export/route') },
  { path: '/api/songs/versions', methods: 'POST', note: '{songId, label, content?, previousVersionId?, audioUrl?, slidesMovieUrl?, slideMovieStart?, playMovieAudio?, archived?, bpm?, transpose?, slideCredits?, programCredits?, blobUrl?, createdBy}', load: () => import('@/app/api/songs/versions/route') },
  { path: '/api/songs/versions/batch', methods: 'POST', note: '{versionIds: string[]}', load: () => import('@/app/api/songs/versions/batch/route') },
  { path: '/api/songs/versions/[id]', methods: 'GET', note: '?includeContent=true for content; also returns the previous versions chain', load: () => import('@/app/api/songs/versions/[id]/route') },
  { path: '/api/songs/versions/[id]/content', methods: 'GET', note: 'content and rendered content', load: () => import('@/app/api/songs/versions/[id]/content/route') },
  { path: '/api/songs/versions/[id]/conversions', methods: 'POST', note: '{kind: lilypondSvg|lilypondMidi|musicXml} -> {url}', load: () => import('@/app/api/songs/versions/[id]/conversions/route') },
  { path: '/api/songs/versions/[id]/rendered-content', methods: 'PATCH', note: '{renderedContent}', load: () => import('@/app/api/songs/versions/[id]/rendered-content/route') },
  { path: '/api/songs/versions/[id]/archive', methods: 'POST', note: '{archived?: boolean (default true)} archives or unarchives the file this version belongs to by saving a new version of it. An archived file is hidden from lists by default and still loads by id; nothing is deleted', load: () => import('@/app/api/songs/versions/[id]/archive/route') },
  { path: '/api/song-versions', methods: 'GET', note: 'every version: id, songId, label, songTitle, tags, archived (true when its file or song is archived; leave those out unless asked for)', load: () => import('@/app/api/song-versions/route') },
  { path: '/api/programs', methods: 'GET POST', note: 'GET ?includeArchived=1 adds archived programs. POST {title, isSubprogram?, draft?, createdBy}', load: () => import('@/app/api/programs/route') },
  { path: '/api/programs/[id]', methods: 'GET PATCH', note: 'PATCH {elementIds, programIds} replaces the structure; or any of {title, programDate (YYYY or YYYY-MM-DD), printProgramForeword, printProgramEpitaph, videoUrl, isSubprogram, locked (owner/admin), archived (owner/admin), draft (owner/admin), createdBy (admin)}', load: () => import('@/app/api/programs/[id]/route') },
  { path: '/api/programs/[id]/script', methods: 'GET', note: 'the whole program with subprograms and every version\'s content', load: () => import('@/app/api/programs/[id]/script/route') },
  { path: '/api/programs/[id]/results', methods: 'GET', note: 'feedback results', load: () => import('@/app/api/programs/[id]/results/route') },
  { path: '/api/programs/[id]/video-frames', methods: 'POST', note: 'multipart upload; not usable with JSON', load: () => import('@/app/api/programs/[id]/video-frames/route') },
  { path: '/api/programs/by-version/[versionId]', methods: 'GET', note: 'programs that use a version', load: () => import('@/app/api/programs/by-version/[versionId]/route') },
  { path: '/api/programs/recent', methods: 'GET', note: '?limit', load: () => import('@/app/api/programs/recent/route') },
  { path: '/api/programs/with-locations', methods: 'GET', note: 'programs with event locations', load: () => import('@/app/api/programs/with-locations/route') },
  { path: '/api/programs/user-feedback', methods: 'GET', note: '?programId', load: () => import('@/app/api/programs/user-feedback/route') },
  { path: '/api/programs/admin-feedback', methods: 'GET', note: '?programId (admin)', load: () => import('@/app/api/programs/admin-feedback/route') },
  { path: '/api/program-changelog', methods: 'GET', note: '?programId&username&excludeUsername&limit&offset', load: () => import('@/app/api/program-changelog/route') },
  { path: '/api/changelog', methods: 'GET', note: '?songId&filename&username&excludeUsername&limit&offset', load: () => import('@/app/api/changelog/route') },
  { path: '/api/comments', methods: 'GET POST PUT', note: 'GET ?songId|songIds; POST {versionId, content}; PUT {commentId, content}', load: () => import('@/app/api/comments/route') },
  { path: '/api/comments/batch', methods: 'POST', note: '{versionIds}', load: () => import('@/app/api/comments/batch/route') },
  { path: '/api/votes', methods: 'GET POST DELETE', note: 'GET ?versionId&category; POST {versionId, weight, type, category}; DELETE ?versionId&category', load: () => import('@/app/api/votes/route') },
  { path: '/api/users', methods: 'GET POST PATCH', note: 'GET the current user; PATCH {username?, performedProgramIds?} (username: accounts with a password or Google login only, no [ or ]; a guest keeps its generated name)', load: () => import('@/app/api/users/route') },
  { path: '/api/blobs', methods: 'GET', note: 'uploaded files', load: () => import('@/app/api/blobs/route') },
  { path: '/api/songs/blob', methods: 'POST', note: 'multipart upload; not usable with JSON', load: () => import('@/app/api/songs/blob/route') },
  { path: '/api/songs/slides-movie', methods: 'POST', note: 'multipart upload; not usable with JSON', load: () => import('@/app/api/songs/slides-movie/route') },
  { path: '/api/convert', methods: 'POST', note: 'file conversion (multipart)', load: () => import('@/app/api/convert/route') },
  { path: '/api/chord-to-midi', methods: 'POST', note: '{chordChart}', load: () => import('@/app/api/chord-to-midi/route') },
  { path: '/api/blog', methods: 'GET', note: 'blog posts', load: () => import('@/app/api/blog/route') },
  { path: '/api/solstice-events', methods: 'GET', note: 'solstice events', load: () => import('@/app/api/solstice-events/route') },
  { path: '/api/config', methods: 'GET', note: 'site config', load: () => import('@/app/api/config/route') },
  { path: '/api/db-id', methods: 'GET', note: 'which database is in use', load: () => import('@/app/api/db-id/route') },
  { path: '/api/public-backups', methods: 'GET', note: 'public backups', load: () => import('@/app/api/public-backups/route') },
  { path: '/api/db-backup', methods: 'GET', note: 'admin', load: () => import('@/app/api/db-backup/route') },
  { path: '/api/db-backup/[filename]', methods: 'GET', note: 'admin', load: () => import('@/app/api/db-backup/[filename]/route') },
  { path: '/api/admin/stats', methods: 'GET', note: 'admin', load: () => import('@/app/api/admin/stats/route') },
  { path: '/api/admin/users/list', methods: 'GET', note: 'admin', load: () => import('@/app/api/admin/users/list/route') },
  { path: '/api/admin/users/all', methods: 'GET', note: 'admin', load: () => import('@/app/api/admin/users/all/route') },
  { path: '/api/admin/backup', methods: 'POST', note: 'admin', load: () => import('@/app/api/admin/backup/route') },
  { path: '/api/admin/backup/list', methods: 'GET', note: 'admin', load: () => import('@/app/api/admin/backup/list/route') },
  { path: '/api/admin/backup/contents', methods: 'GET', note: 'admin: ?filename', load: () => import('@/app/api/admin/backup/contents/route') },
];

export const apiRouteList = () => API_ROUTES.map(r => `${r.methods} ${r.path}: ${r.note}`).join('\n');

const match = (pattern: string, path: string): Record<string, string> | null => {
  const want = pattern.split('/');
  const got = path.split('/');
  if (want.length !== got.length) return null;
  const params: Record<string, string> = {};
  for (let i = 0; i < want.length; i++) {
    const slot = /^\[(.+)\]$/.exec(want[i]);
    if (slot) params[slot[1]] = decodeURIComponent(got[i]);
    else if (want[i] !== got[i]) return null;
  }
  return params;
};

const findRoute = (path: string) => {
  // A literal segment beats a [slot], so /api/songs/versions isn't read as /api/songs/[id].
  const literalCount = (p: string) => p.split('/').filter(s => !s.startsWith('[')).length;
  const candidates = API_ROUTES
    .map(route => ({ route, params: match(route.path, path) }))
    .filter((c): c is { route: RouteEntry; params: Record<string, string> } => c.params !== null)
    .sort((a, b) => literalCount(b.route.path) - literalCount(a.route.path));
  return candidates[0] ?? null;
};

const isPlainObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/** Calls the site's own route handler as the acting user, with a session of their own. */
export const callApi = async (
  actor: Actor,
  args: { method: string; path: string; query?: Record<string, string>; body?: unknown },
): Promise<{ status: number; data: unknown }> => {
  const method = args.method.toUpperCase();
  const path = args.path.split('?')[0].replace(/\/+$/, '');
  const found = findRoute(path);
  if (!found) return { status: 404, data: { error: `No API route at ${path}. Known routes are listed in call_api's description.` } };
  const handler = (await found.route.load())[method];
  if (typeof handler !== 'function') return { status: 405, data: { error: `${path} has no ${method}. It takes: ${found.route.methods}` } };

  if (actor.isAi && path === '/api/users' && method !== 'GET') {
    return { status: 403, data: { error: 'An AI account keeps the name its edits are signed with. Use identify to change the person it works for.' } };
  }

  const url = new URL(`http://internal${path}`);
  for (const [key, value] of Object.entries(args.query ?? {})) url.searchParams.set(key, String(value));

  let body: string | undefined;
  if (method !== 'GET' && method !== 'HEAD') {
    const given = isPlainObject(args.body) ? { ...args.body } : {};
    if (method === 'POST' && !(actor.isAdmin && 'createdBy' in given)) given.createdBy = actor.username;
    body = JSON.stringify(given);
  }
  const headers = new Headers({ cookie: `${SESSION_COOKIE}=${createToken(actor.userId, 'session', await getActorCredentials(actor))}` });
  if (body) headers.set('Content-Type', 'application/json');
  const request = new NextRequest(url, { method, body, headers });
  const response: unknown = await handler(request, { params: Promise.resolve(found.params) });
  if (!(response instanceof Response)) return { status: 500, data: { error: 'The route returned no response.' } };
  const text = await response.text();
  const type = response.headers.get('content-type') ?? '';
  if (type.includes('application/json')) {
    try {
      return { status: response.status, data: JSON.parse(text) };
    } catch {
      // fall through to text
    }
  }
  if (!type.startsWith('text/') && !type.includes('json')) {
    return { status: response.status, data: { contentType: type, bytes: text.length, note: 'Binary response, not shown.' } };
  }
  return { status: response.status, data: text.length > 60_000 ? `${text.slice(0, 60_000)}… [cut at 60000 characters]` : text };
};
