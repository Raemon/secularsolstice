// Stored as "blob-<time>-<name>" (uploads) or "import-<time>-<name>".
export const storedFilename = (kind: 'blob' | 'import', name: string) =>
  `${kind}-${Date.now()}-${name.replace(/[\\/?#%]/g, '-') || 'file'}`;

const lastPathSegment = (url: string) => {
  try {
    return decodeURIComponent(new URL(url).pathname.split('/').pop() ?? '');
  } catch {
    return url.split('/').pop() ?? '';
  }
};

export const originalFilename = (url: string) => lastPathSegment(url).replace(/^(blob|import)-\d+-/, '');
