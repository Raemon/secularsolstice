import { NextRequest } from 'next/server';
import type { Actor } from './actor';

// Every route under app/api that takes JSON, so Claude can reach the whole API by calling the handlers in-process.
// Left out: the password logins (ai-login, users/auth) and debug/env.

type RouteModule = Record<string, unknown>;

type RouteEntry = {
  path: string;
  methods: string;
  note: string;
  load: () => Promise<RouteModule>;
};

export const API_ROUTES: RouteEntry[] = [
  { path: '/api/songs', methods: 'GET POST', note: 'GET: all songs with latest version per label (?limit&offset&maxVersions&excludeIds paginate; ?song=<title>&file=<label> returns one file\'s content). POST {title, tags?, versionLabel?, content?, slideCredits?, programCredits?, readme?, createdBy}', load: () => import('@/app/api/songs/route') },
  { path: '/api/songs/[id]', methods: 'GET PATCH', note: 'PATCH one of {title} | {tags: string[]} | {archived: boolean}', load: () => import('@/app/api/songs/[id]/route') },
  { path: '/api/songs/export', methods: 'GET', note: 'zip export of all songs', load: () => import('@/app/api/songs/export/route') },
  { path: '/api/songs/versions', methods: 'POST', note: '{songId, label, content?, previousVersionId?, audioUrl?, slidesMovieUrl?, slideMovieStart?, playMovieAudio?, bpm?, transpose?, slideCredits?, programCredits?, blobUrl?, createdBy}', load: () => import('@/app/api/songs/versions/route') },
  { path: '/api/songs/versions/batch', methods: 'POST', note: '{versionIds: string[]}', load: () => import('@/app/api/songs/versions/batch/route') },
  { path: '/api/songs/versions/[id]', methods: 'GET', note: '?includeContent=true for content; also returns the previous versions chain', load: () => import('@/app/api/songs/versions/[id]/route') },
  { path: '/api/songs/versions/[id]/content', methods: 'GET', note: 'content and rendered content', load: () => import('@/app/api/songs/versions/[id]/content/route') },
  { path: '/api/songs/versions/[id]/rendered-content', methods: 'PATCH', note: '{renderedContent}', load: () => import('@/app/api/songs/versions/[id]/rendered-content/route') },
  { path: '/api/songs/versions/[id]/archive', methods: 'POST', note: 'archive (soft delete) a version', load: () => import('@/app/api/songs/versions/[id]/archive/route') },
  { path: '/api/song-versions', methods: 'GET', note: 'every non-archived version: id, songId, label, songTitle, tags', load: () => import('@/app/api/song-versions/route') },
  { path: '/api/programs', methods: 'GET POST', note: 'POST {title, isSubprogram?, createdBy}', load: () => import('@/app/api/programs/route') },
  { path: '/api/programs/[id]', methods: 'GET PATCH', note: 'PATCH {elementIds, programIds} replaces the structure; or any of {title, printProgramForeword, printProgramEpitaph, videoUrl, isSubprogram, locked, createdBy (admin)}', load: () => import('@/app/api/programs/[id]/route') },
  { path: '/api/programs/[id]/archive', methods: 'POST', note: 'archive a program', load: () => import('@/app/api/programs/[id]/archive/route') },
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
  { path: '/api/votes', methods: 'GET POST DELETE', note: 'GET ?versionId&category; POST {versionId, songId, weight, type, category}; DELETE ?versionId&category', load: () => import('@/app/api/votes/route') },
  { path: '/api/users', methods: 'GET POST PATCH', note: 'GET the current user; PATCH {username?, performedProgramIds?}', load: () => import('@/app/api/users/route') },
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
  { path: '/api/public-backups/trigger', methods: 'POST', note: 'make a public backup', load: () => import('@/app/api/public-backups/trigger/route') },
  { path: '/api/db-backup', methods: 'GET', note: 'admin', load: () => import('@/app/api/db-backup/route') },
  { path: '/api/db-backup/[filename]', methods: 'GET', note: 'admin', load: () => import('@/app/api/db-backup/[filename]/route') },
  { path: '/api/trigger-restore', methods: 'POST', note: 'admin: {filename}', load: () => import('@/app/api/trigger-restore/route') },
  { path: '/api/admin/stats', methods: 'GET', note: 'admin', load: () => import('@/app/api/admin/stats/route') },
  { path: '/api/admin/users', methods: 'GET POST DELETE', note: 'admin: POST/DELETE {userId} of the target user', load: () => import('@/app/api/admin/users/route') },
  { path: '/api/admin/users/list', methods: 'GET', note: 'admin', load: () => import('@/app/api/admin/users/list/route') },
  { path: '/api/admin/users/all', methods: 'GET', note: 'admin', load: () => import('@/app/api/admin/users/all/route') },
  { path: '/api/admin/backup', methods: 'POST', note: 'admin', load: () => import('@/app/api/admin/backup/route') },
  { path: '/api/admin/backup/list', methods: 'GET', note: 'admin', load: () => import('@/app/api/admin/backup/list/route') },
  { path: '/api/admin/backup/contents', methods: 'GET', note: 'admin: ?filename', load: () => import('@/app/api/admin/backup/contents/route') },
  { path: '/api/admin/backup/restore', methods: 'POST', note: 'admin: {filename}', load: () => import('@/app/api/admin/backup/restore/route') },
  { path: '/api/admin/import-secular-solstice', methods: 'POST', note: 'admin: ?dryRun&types', load: () => import('@/app/api/admin/import-secular-solstice/route') },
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

/** Calls the site's own route handler as the acting user: identity fields are always the actor's, except where an admin
 *  route names another user as its target. */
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

  const isAdminRoute = path.startsWith('/api/admin/');
  const url = new URL(`http://internal${path}`);
  for (const [key, value] of Object.entries(args.query ?? {})) url.searchParams.set(key, String(value));
  url.searchParams.set('requestingUserId', actor.userId);
  if (!isAdminRoute) url.searchParams.set('userId', actor.userId);

  let body: string | undefined;
  if (method !== 'GET' && method !== 'HEAD') {
    const given = isPlainObject(args.body) ? { ...args.body } : {};
    if ('currentUserId' in given) given.currentUserId = actor.userId;
    if (isAdminRoute) given.requestingUserId = actor.userId;
    else given.userId = actor.userId;
    if (method === 'POST' && !('createdBy' in given)) given.createdBy = actor.username;
    body = JSON.stringify(given);
  }
  const request = new NextRequest(url, { method, body, headers: body ? { 'Content-Type': 'application/json' } : undefined });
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
