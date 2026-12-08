export const stored = (key: string) => {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
};

export const store = (key: string, value: string | null) => {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    // Storage blocked: nothing is kept between visits.
  }
};

const SEED_KEY = 'program-assistant-seed';

/** An import waiting for its program's page to open Claude: kept for this tab until that page takes it. */
export const leaveSeed = (programId: string, message: string) => {
  try {
    window.sessionStorage.setItem(SEED_KEY, JSON.stringify({ programId, message }));
  } catch {
    // Storage blocked: the page opens without the import.
  }
};

export const takeSeed = (programId: string): string | null => {
  try {
    const raw = window.sessionStorage.getItem(SEED_KEY);
    if (!raw) return null;
    const seed: unknown = JSON.parse(raw);
    if (typeof seed !== 'object' || seed === null || !('programId' in seed) || !('message' in seed)) return null;
    if (seed.programId !== programId || typeof seed.message !== 'string') return null;
    window.sessionStorage.removeItem(SEED_KEY);
    return seed.message;
  } catch {
    return null;
  }
};
