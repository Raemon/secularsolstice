const MAX_WORDS = 3000;

/** Words as a reader sees them: no chord markup ([G], {C}, chordmark chord lines), no case, no punctuation. */
export const words = (text: string): string[] => text
  .replace(/\[[^\]\n]{1,12}\]/g, '')
  .replace(/\{[^}\n]{1,12}\}/g, '')
  .split('\n')
  .filter(line => !/^\s*([A-G][#b]?(m|maj|min|dim|aug|sus|add)?\d*(\/[A-G][#b]?)?[\s.|%-]*)+$/.test(line))
  .join(' ')
  .toLowerCase()
  .replace(/[’‘`]/g, "'")
  .replace(/[^\p{L}\p{N}' ]+/gu, ' ')
  .split(/\s+/)
  .filter(Boolean);

type Change = { existing: string; given: string };

/** A word-level diff of the two texts: how alike they are and each passage that differs. */
export const compareTexts = (existingText: string, givenText: string) => {
  const a = words(existingText).slice(0, MAX_WORDS);
  const b = words(givenText).slice(0, MAX_WORDS);
  const n = a.length;
  const m = b.length;
  const lcs: Uint16Array[] = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) {
    for (let j = m - 1; j >= 0; j--) {
      lcs[i][j] = a[i] === b[j] ? lcs[i + 1][j + 1] + 1 : Math.max(lcs[i + 1][j], lcs[i][j + 1]);
    }
  }
  const changes: Change[] = [];
  let pending: Change | null = null;
  const flush = () => {
    if (pending && (pending.existing || pending.given)) changes.push(pending);
    pending = null;
  };
  let i = 0;
  let j = 0;
  while (i < n || j < m) {
    if (i < n && j < m && a[i] === b[j]) {
      flush();
      i++;
      j++;
    } else if (j < m && (i >= n || lcs[i][j + 1] >= lcs[i + 1][j])) {
      pending ??= { existing: '', given: '' };
      pending.given = `${pending.given} ${b[j++]}`.trim();
    } else {
      pending ??= { existing: '', given: '' };
      pending.existing = `${pending.existing} ${a[i++]}`.trim();
    }
  }
  flush();
  const similarity = n + m === 0 ? 1 : (2 * lcs[0][0]) / (n + m);
  return {
    similarity: Math.round(similarity * 1000) / 1000,
    existingWords: n,
    givenWords: m,
    changedPassages: changes.length,
    changes: changes.slice(0, 40),
    ...(changes.length > 40 ? { moreChanges: changes.length - 40 } : {}),
  };
};
