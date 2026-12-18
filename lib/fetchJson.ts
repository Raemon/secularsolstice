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

// In an iframe sandboxed without allow-same-origin (LessWrong embeds), the page's origin is "null",
// so CORS blocks every request to our own API. Background refreshes are skipped there: they can't succeed.
export const canFetchOwnApi = () => typeof window === 'undefined' || window.origin !== 'null';
