export const fetchJson = async <T,>(url: string, init?: RequestInit): Promise<T> => {
  const response = await fetch(url, { cache: 'no-store', ...init });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || `Request to ${url} failed`);
  return data as T;
};

export const sendJson = <T,>(url: string, method: 'POST' | 'PATCH', body: unknown) =>
  fetchJson<T>(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });

// A response that isn't the list we asked for (an error page, a changed API) must not replace the list on screen.
export const requireArray = <T,>(value: T[] | undefined | null): T[] => {
  if (!Array.isArray(value)) throw new Error('Unexpected response from the server');
  return value;
};
