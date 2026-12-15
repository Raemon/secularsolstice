const lastPathSegment = (url: string) => {
  try {
    return decodeURIComponent(new URL(url).pathname.split('/').pop() ?? '');
  } catch {
    return url.split('/').pop() ?? '';
  }
};

// Uploads are stored as "blob-<time>-<name>" and imports as "import-<time>-<name>"; this is the <name>.
export const originalFilename = (url: string) => lastPathSegment(url).replace(/^(blob|import)-\d+-/, '');
