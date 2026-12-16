export const fetchJson = async <T,>(url: string, init?: RequestInit): Promise<T> => {
  const response = await fetch(url, { cache: 'no-store', ...init });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || `Request to ${url} failed`);
  return data as T;
};

export const sendJson = <T,>(url: string, method: 'POST' | 'PATCH', body: unknown) =>
  fetchJson<T>(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

// An error page or changed API must not replace the list on screen.
export const requireArray = <T,>(value: unknown): T[] => {
  if (!Array.isArray(value)) throw new Error('Unexpected response from the server');
  return value;
};

export const fetchList = async <T,>(url: string, key: string, init?: RequestInit): Promise<T[]> =>
  requireArray<T>((await fetchJson<Record<string, unknown>>(url, init))[key]);

export const appendUnique = <T,>(shown: T[], more: T[], getId?: (item: T) => string): T[] => {
  if (!getId) return [...shown, ...more];
  const ids = new Set(shown.map(getId));
  return [...shown, ...more.filter(item => !ids.has(getId(item)))];
};
