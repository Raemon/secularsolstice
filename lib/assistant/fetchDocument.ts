import { lookup } from 'dns/promises';
import { isIP } from 'net';

const MAX_BYTES = 3_000_000;
const MAX_CHARS = 200_000;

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

const isPrivateAddress = (address: string): boolean => {
  if (isIP(address) === 6) {
    const a = address.toLowerCase();
    if (a.startsWith('::ffff:')) return isPrivateAddress(a.slice(7));
    return a === '::1' || a === '::' || a.startsWith('fc') || a.startsWith('fd') || a.startsWith('fe80');
  }
  const [a, b] = address.split('.').map(Number);
  return a === 10 || a === 127 || a === 0 || (a === 169 && b === 254) || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 100 && b >= 64 && b <= 127);
};

const assertPublic = async (url: URL) => {
  if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new Error('Only http and https links can be read.');
  const addresses = isIP(url.hostname) ? [{ address: url.hostname }] : await lookup(url.hostname, { all: true });
  if (addresses.some(a => isPrivateAddress(a.address))) throw new Error('That address is not public.');
};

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

export const fetchDocument = async (raw: string): Promise<{ url: string; fetched: string; title: string | null; text: string; truncated: boolean }> => {
  let current = new URL(exportUrl(raw.trim()));
  let response: Response | null = null;
  for (let hop = 0; hop < 6; hop++) {
    await assertPublic(current);
    response = await fetch(current, { redirect: 'manual', signal: AbortSignal.timeout(20_000), headers: { 'User-Agent': 'SolsticeProgramImporter/1.0', Accept: 'text/html,text/plain,text/csv,*/*' } });
    const location = response.headers.get('location');
    if (response.status >= 300 && response.status < 400 && location) {
      current = new URL(location, current);
      continue;
    }
    break;
  }
  if (!response) throw new Error('No response');
  if (!response.ok) {
    const hint = current.hostname.endsWith('google.com') ? ' If it is a Google Doc, its sharing must be "Anyone with the link".' : '';
    throw new Error(`The link answered ${response.status}.${hint}`);
  }
  const buffer = await response.arrayBuffer();
  if (buffer.byteLength > MAX_BYTES) throw new Error('That document is too large to read.');
  const body = new TextDecoder().decode(buffer);
  const type = response.headers.get('content-type') ?? '';
  const isHtml = type.includes('html') || /^\s*<(!doctype|html)/i.test(body);
  if (isHtml && current.hostname === 'accounts.google.com') throw new Error('Google asked for a sign-in: the document isn\'t shared publicly. Set it to "Anyone with the link", or paste its text.');
  const title = isHtml ? (/<title[^>]*>([\s\S]*?)<\/title>/i.exec(body)?.[1]?.trim() ?? null) : null;
  const text = isHtml ? htmlToText(body) : body.replace(/^﻿/, '').trim();
  return { url: raw, fetched: current.toString(), title, text: text.slice(0, MAX_CHARS), truncated: text.length > MAX_CHARS };
};
