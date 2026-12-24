const UPSTREAM_SITE_ORIGIN = 'https://secularsolstice.github.io';

export const upstreamSongPageUrl = (dirName: string) => `${UPSTREAM_SITE_ORIGIN}/songs/${encodeURIComponent(dirName)}/gen/`;

export const upstreamSpeechPageUrl = (name: string) => `${UPSTREAM_SITE_ORIGIN}/speeches/gen/${encodeURIComponent(name)}.html`;
