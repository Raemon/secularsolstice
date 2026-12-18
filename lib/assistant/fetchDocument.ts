import { lookup } from 'dns';
import http from 'http';
import https from 'https';
import { BlockList, isIP, type LookupFunction } from 'net';

const MAX_BYTES = 3_000_000;
/** One page of a document: under the tool result limit, with room for the rest of the answer. */
export const PAGE_CHARS = 80_000;

/** Google links people share point at an editor page; these are the plain-text exports of the same file. */
export const exportUrl = (raw: string): string => {
  const url = new URL(raw);
  if (url.hostname === 'docs.google.com') {
    const doc = /^\/document\/(?:u\/\d+\/)?d\/([^/]+)/.exec(url.pathname);
    if (doc) return `https://docs.google.com/document/d/${doc[1]}/export?format=txt`;
    const sheet = /^\/spreadsheets\/(?:u\/\d+\/)?d\/([^/]+)/.exec(url.pathname);
    if (sheet) {
      const gid = url.searchParams.get('gid') ?? /gid=(\d+)/.exec(url.hash)?.[1];
      return `https://docs.google.com/spreadsheets/d/${sheet[1]}/export?format=csv${gid ? `&gid=${gid}` : ''}`;
    }
    const slides = /^\/presentation\/(?:u\/\d+\/)?d\/([^/]+)/.exec(url.pathname);
    if (slides) return `https://docs.google.com/presentation/d/${slides[1]}/export/txt`;
  }
  if (url.hostname === 'drive.google.com') {
    const file = /^\/file\/d\/([^/]+)/.exec(url.pathname)?.[1] ?? url.searchParams.get('id');
    if (file) return `https://drive.google.com/uc?export=download&id=${file}`;
  }
  return url.toString();
};

const blocked = new BlockList();
for (const [net, prefix] of [['0.0.0.0', 8], ['10.0.0.0', 8], ['100.64.0.0', 10], ['127.0.0.0', 8], ['169.254.0.0', 16], ['172.16.0.0', 12], ['192.0.0.0', 24], ['192.168.0.0', 16], ['198.18.0.0', 15], ['224.0.0.0', 3]] as const) {
  blocked.addSubnet(net, prefix, 'ipv4');
}
for (const [net, prefix] of [['::', 127], ['64:ff9b::', 96], ['fc00::', 7], ['fe80::', 10], ['fec0::', 10], ['ff00::', 8]] as const) {
  blocked.addSubnet(net, prefix, 'ipv6');
}

/** IPv4-mapped IPv6 addresses (::ffff:7f00:1) are checked against the IPv4 rules by BlockList itself. */
const isBlocked = (address: string, family: number): boolean => blocked.check(address, family === 6 ? 'ipv6' : 'ipv4');

/** Resolves for the connection itself, so the address checked is the address used. */
const publicLookup: LookupFunction = (hostname, options, callback) => {
  lookup(hostname, { ...options, all: true }, (error, addresses) => {
    if (error) return callback(error, '', 0);
    const list = Array.isArray(addresses) ? addresses : [];
    const usable = list.filter(a => !isBlocked(a.address, a.family));
    if (usable.length === 0 || usable.length !== list.length) return callback(new Error('That address is not public.'), '', 0);
    if (options.all) return callback(null, usable);
    return callback(null, usable[0].address, usable[0].family);
  });
};

type Fetched = { status: number; location: string | null; type: string; body: string };

const get = (url: URL): Promise<Fetched> => new Promise((resolve, reject) => {
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return reject(new Error('Only http and https links can be read.'));
  const literal = url.hostname.replace(/^\[|\]$/g, '');
  if (isIP(literal) && isBlocked(literal, isIP(literal))) return reject(new Error('That address is not public.'));
  const request = (url.protocol === 'https:' ? https : http).get(url, {
    lookup: publicLookup,
    timeout: 20_000,
    headers: { 'User-Agent': 'SolsticeProgramImporter/1.0', Accept: 'text/html,text/plain,text/csv,*/*' },
  }, response => {
    const chunks: Buffer[] = [];
    let size = 0;
    response.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size > MAX_BYTES) {
        request.destroy(new Error('That document is too large to read.'));
        return;
      }
      chunks.push(chunk);
    });
    response.on('end', () => resolve({
      status: response.statusCode ?? 0,
      location: typeof response.headers.location === 'string' ? response.headers.location : null,
      type: response.headers['content-type'] ?? '',
      body: Buffer.concat(chunks).toString('utf8'),
    }));
    response.on('error', reject);
  });
  request.on('timeout', () => request.destroy(new Error('The link took too long to answer.')));
  request.on('error', reject);
});

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', mdash: '—', ndash: '–', hellip: '…' };

export const htmlToText = (html: string): string => html
  .replace(/<(script|style|noscript|svg|head)[\s\S]*?<\/\1>/gi, '')
  .replace(/<br\s*\/?>/gi, '\n')
  .replace(/<\/(p|div|h[1-6]|li|tr|section|article|blockquote|pre)>/gi, '\n')
  .replace(/<li[^>]*>/gi, '- ')
  .replace(/<[^>]+>/g, '')
  .replace(/&(#x?[0-9a-f]+|\w+);/gi, (whole, code: string) => {
    if (code.startsWith('#x') || code.startsWith('#X')) return String.fromCodePoint(parseInt(code.slice(2), 16));
    if (code.startsWith('#')) return String.fromCodePoint(parseInt(code.slice(1), 10));
    return ENTITIES[code.toLowerCase()] ?? whole;
  })
  .replace(/[ \t]+\n/g, '\n')
  .replace(/\n{3,}/g, '\n\n')
  .trim();

export const fetchDocument = async (raw: string, offset = 0) => {
  let current = new URL(exportUrl(raw.trim()));
  let response: Fetched | null = null;
  for (let hop = 0; hop < 6; hop++) {
    response = await get(current);
    if (response.status >= 300 && response.status < 400 && response.location) {
      current = new URL(response.location, current);
      continue;
    }
    break;
  }
  if (!response) throw new Error('No response');
  if (response.status < 200 || response.status >= 300) {
    const hint = current.hostname.endsWith('google.com') ? ' If it is a Google Doc, its sharing must be "Anyone with the link".' : '';
    throw new Error(`The link answered ${response.status}.${hint}`);
  }
  const { body, type } = response;
  const isHtml = type.includes('html') || /^\s*<(!doctype|html)/i.test(body);
  if (isHtml && current.hostname === 'accounts.google.com') throw new Error('Google asked for a sign-in: the document isn\'t shared publicly. Set it to "Anyone with the link", or paste its text.');
  const title = isHtml ? (/<title[^>]*>([\s\S]*?)<\/title>/i.exec(body)?.[1]?.trim() ?? null) : null;
  const text = isHtml ? htmlToText(body) : body.replace(/^\uFEFF/, '').trim();
  const start = Math.max(0, Math.floor(offset));
  const end = start + PAGE_CHARS;
  return {
    url: raw, fetched: current.toString(), title, totalChars: text.length, offset: start,
    text: text.slice(start, end),
    ...(end < text.length ? { nextOffset: end, note: `Only part of the document: call fetch_url again with offset ${end} for the rest.` } : {}),
  };
};
