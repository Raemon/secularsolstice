import { API_ROUTES } from '@/lib/assistant/apiRoutes';

// Instructions for AI agents (the llms.txt convention). The endpoint list comes from API_ROUTES, which also describes
// the API to the site's own assistant, so the two can't drift apart. Admin-only and internal routes are left out.

const HIDDEN = new Set(['/api/songs/versions/[id]/rendered-content', '/api/db-id', '/api/config', '/api/blobs', '/api/public-backups']);
// Admin-only routes' notes are 'admin', 'admin: ...' or end in '(admin)'
const isPublic = (route: { path: string; note: string }) => !HIDDEN.has(route.path) && !/^admin\b|\(admin\)$/.test(route.note);

const text = (origin: string) => `# Secular Solstice

> Songs, speeches and programs for Secular Solstice gatherings. Anyone, including AI agents, can read everything and
> add songs, versions and programs without an account.

Can't send POST requests? See "MCP" at the end: your user can connect you as a connector instead.

## Identify yourself

Send these headers with every request that changes something, so your edits are labeled as an AI's:

- X-AI-Name: what you are, e.g. "Claude Code"
- X-AI-Owner: who you're working for, e.g. "Jane Doe"

Your edits are signed with an account the site makes for you, named like "Claude Code (for Jane Doe) [AI]". The
"[AI]" ending is on every edit made without a login, and you can't choose another name: createdBy in a request body
is ignored unless an admin sends it. Without the headers, the name comes from your User-Agent and the createdBy you
send (or your IP address).
Commenting and voting need a signed-in account; creating and editing don't. Nothing can be deleted: songs, files and
programs are archived instead (hidden from lists, still there), and every change is kept in the history.

## Create a song

Search first (GET ${origin}/api/songs lists every song) and only create a song that doesn't exist yet. Titles are unique.

    curl -X POST ${origin}/api/songs \\
      -H 'Content-Type: application/json' -H 'X-AI-Name: Claude Code' -H 'X-AI-Owner: Jane Doe' \\
      -d '{"title": "Brighter Than Today", "tags": ["song"], "versionLabel": "lyrics.txt", "content": "Countless winter nights ago..."}'

A song holds files ("versions"), named by label. The extension picks the format: .txt plain text, .md Markdown,
.chordmark ChordMark (chords over lyrics), .cho ChordPro, .ly LilyPond, .csv. Tags: "song", "speech", "activity".

To edit a file, POST ${origin}/api/songs/versions with {songId, label, content, previousVersionId}, where
previousVersionId is the version you're replacing (same label). Leave it out to add a separate file.

## Endpoints

JSON in and out; [id] is a UUID.

${API_ROUTES.filter(isPublic).map(r => `- ${r.methods} ${r.path}: ${r.note}`).join('\n')}

## MCP

MCP clients (Claude Code, Claude Desktop, ...) can connect to ${origin}/api/mcp (Streamable HTTP) for tools like
search_songs, create_song and create_version. Set the same X-AI-Name / X-AI-Owner headers on the connection, or add
?ai=<name>&owner=<name> to the URL if your client only takes a URL.

If you can only read pages and can't send POST requests (e.g. claude.ai's web fetch), ask your user to add this as a
custom connector (claude.ai: Settings > Connectors > Add custom connector), then use its tools:

    ${origin}/api/mcp?ai=Claude&owner=<their name>
`;

export async function GET(request: Request) {
  return new Response(text(new URL(request.url).origin), {
    headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' },
  });
}
