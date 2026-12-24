import path from 'path';
import { promises as fs } from 'fs';
import { put } from '@vercel/blob';
import { createSong, createVersionWithLineage, findVersionBySongTitleAndLabel, getLatestVersionBySongTitle, getLatestVersionIdForSong, addSongTags } from './songsRepository';
import { createProgram, getProgramById, getProgramByTitle, updateProgramElementIds, type ProgramRecord } from './programsRepository';
import { processVersionLilypondIfNeeded } from './savedConversions';
import sql from './db';
import { IMPORT_USER } from './reservedUsernames';
import { AUDIO_EXTENSION_SET } from './audioExtensions';
import { runWithLimit } from './asyncUtils';
import { storedFilename } from './storedFilename';
import { upstreamSongPageUrl, upstreamSpeechPageUrl } from './upstreamSite';
export { runWithLimit };


const getMimeType = (ext: string): string => {
  const mimeTypes: Record<string, string> = {
    '.pdf': 'application/pdf', '.mid': 'audio/midi', '.midi': 'audio/midi',
    '.mp3': 'audio/mpeg', '.wav': 'audio/wav',
    '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.gif': 'image/gif',
    '.xml': 'application/xml', '.musicxml': 'application/vnd.recordare.musicxml+xml',
    '.mxl': 'application/vnd.recordare.musicxml', '.mscz': 'application/x-musescore',
    '.html': 'text/html', '.txt': 'text/plain', '.md': 'text/markdown',
    '.ly': 'text/x-lilypond', '.csv': 'text/csv', '.cho': 'text/plain', '.ugc': 'text/plain',
  };
  return mimeTypes[ext.toLowerCase()] || 'application/octet-stream';
};

const isValidTextContent = (buffer: Buffer): boolean => {
  if (buffer.includes(0)) return false;
  const text = buffer.toString('utf-8');
  if (text.includes('\uFFFD')) return false;
  return true;
};

const uploadToBlob = async (buffer: Buffer, songId: string, fileName: string): Promise<string> => {
  const token = process.env.BLOB_READ_WRITE_TOKEN;
  if (!token) throw new Error('Blob storage token not configured (BLOB_READ_WRITE_TOKEN)');
  const ext = path.extname(fileName).toLowerCase();
  const contentType = getMimeType(ext);
  const blob = await put(`song-${songId}/${storedFilename('import', fileName)}`, buffer, { access: 'public', contentType, token });
  return blob.url;
};

// A stored file is out of date when upstream's copy is both newer and different
const isStoredFileCurrent = async (stored: { blobUrl: string | null; createdAt: string }, buffer: Buffer, upstreamCreatedAt: string): Promise<boolean> => {
  if (!stored.blobUrl) return false;
  if (new Date(upstreamCreatedAt) <= new Date(stored.createdAt)) return true;
  const response = await fetch(stored.blobUrl);
  if (!response.ok) throw new Error(`Failed to download stored file to compare: ${response.status}`);
  return buffer.equals(Buffer.from(await response.arrayBuffer()));
};

import { normalizeString, isHeaderStartingWithBy, convertHeaderToItalics, resolveRelativeLinks } from './markdownUtils';

const isMarkdownFile = (fileName: string) => path.extname(fileName).toLowerCase() === '.md';

const normalizeTitle = (name: string) => name.replace(/_/g, ' ').trim();

// Process markdown content: remove first line if it matches the song title (same logic as processMarkdownVersions.ts)
// Also convert "By " headers to italics
const processReadmeContent = (content: string, songTitle: string): string => {
  if (!content) return content;
  
  const lines = content.split('\n');
  let firstLineIndex = -1;
  let firstLine: string | null = null;
  
  // Find first non-empty line
  for (let i = 0; i < lines.length; i++) {
    const trimmed = lines[i]!.trim();
    if (trimmed.length > 0) {
      firstLineIndex = i;
      firstLine = trimmed;
      break;
    }
  }
  
  if (firstLineIndex === -1 || !firstLine) {
    return content; // No content to process
  }
  
  // Check if first line matches song title (using same normalization as processMarkdownVersions.ts)
  const normalizedFirstLine = normalizeString(firstLine);
  const normalizedTitle = normalizeString(songTitle);
  
  let shouldDeleteFirstLine = normalizedFirstLine === normalizedTitle;
  
  let newLines = [...lines];
  
  // Delete first line if needed
  if (shouldDeleteFirstLine) {
    newLines[firstLineIndex] = '';
    
    // After deletion, find next content line
    let nextLineIndex = -1;
    let nextLine: string | null = null;
    for (let i = firstLineIndex + 1; i < newLines.length; i++) {
      const trimmed = newLines[i]!.trim();
      if (trimmed.length > 0) {
        nextLineIndex = i;
        nextLine = trimmed;
        break;
      }
    }
    
    // Check if next content line is a header starting with "by "
    if (nextLine && nextLineIndex !== -1) {
      if (isHeaderStartingWithBy(nextLine)) {
        newLines[nextLineIndex] = convertHeaderToItalics(nextLine);
      }
    }
  }
  
  return newLines.join('\n');
};

const getProcessedTextContent = (buffer: Buffer, relativePath: string, dirName: string): string => {
  const content = buffer.toString('utf-8');
  if (!isMarkdownFile(relativePath)) return content;
  const readme = processReadmeContent(content, normalizeTitle(dirName));
  return resolveRelativeLinks(readme, upstreamSongPageUrl(dirName));
};

const getSongByTitle = async (title: string, includeArchived = false) => {
  const rows = await sql`select id, tags from songs where LOWER(title) = LOWER(${title}) ${includeArchived ? sql`` : sql`and archived = false`} limit 1`;
  return rows.length > 0 ? rows[0] as { id: string; tags: string[] | null } : null;
};

const ensureSong = async (title: string, tags: string[]) => {
  const existing = await getSongByTitle(title);
  if (existing) return existing.id;
  try {
    const created = await createSong(title, IMPORT_USER, tags);
    return created.id;
  } catch (error) {
    if ((error as any)?.code === '23505') {
      const duplicate = await getSongByTitle(title, true);
      if (duplicate) return duplicate.id;
    }
    throw error;
  }
};

// Default: use file mtime (works for local files, but not for git repos downloaded as ZIP)
const getFileCreatedAtDefault = async (filePath: string) => {
  const stats = await fs.stat(filePath);
  return stats.mtime.toISOString();
};

// Module-level override for git-based timestamp lookup
let getFileCreatedAtOverride: ((filePath: string) => Promise<string | null>) | null = null;

export const setFileCreatedAtFn = (fn: ((filePath: string) => Promise<string | null>) | null) => {
  getFileCreatedAtOverride = fn;
};

const getFileCreatedAt = async (filePath: string): Promise<string> => {
  if (getFileCreatedAtOverride) {
    const result = await getFileCreatedAtOverride(filePath);
    if (result) return result;
  }
  return getFileCreatedAtDefault(filePath);
};

const timestampsMatch = (existing: string, candidate: string) => new Date(existing).toISOString() === new Date(candidate).toISOString();

// The import stamps each version with its upstream commit date, so this finds a file that was already
// imported even when someone has since edited it on the site or archived the song.
const findImportedVersion = async (songTitle: string, labels: string[], createdAt: string) => {
  const rows = await sql`
    select v.id, v.song_id as "songId", v.content, v.blob_url as "blobUrl", v.created_at as "createdAt", v.archived
    from song_versions v
    join songs s on s.id = v.song_id
    where LOWER(s.title) = LOWER(${songTitle}) and v.label = any(${labels}::text[]) and v.created_at = ${createdAt}::timestamptz
    limit 1
  `;
  return rows.length > 0 ? rows[0] as { id: string; songId: string; content: string | null; blobUrl: string | null; createdAt: string; archived: boolean } : null;
};

const findExistingVersion = async (songTitle: string, labels: string[], createdAt: string) => {
  const imported = await findImportedVersion(songTitle, labels, createdAt);
  if (imported) return { existing: imported, matches: true };
  let firstExisting: Awaited<ReturnType<typeof findVersionBySongTitleAndLabel>> = null;
  for (const label of labels) {
    const existing = await findVersionBySongTitleAndLabel(songTitle, label);
    if (!existing) continue;
    if (!firstExisting) firstExisting = existing;
    const matches = existing.createdAt ? timestampsMatch(existing.createdAt, createdAt) : false;
    if (matches) return { existing, matches };
  }
  return firstExisting ? { existing: firstExisting, matches: false } : null;
};

type FileInfo = { fullPath: string; relativePath: string; buffer: Buffer; isText: boolean };

const SKIP_FILES = new Set(['makefile', '.ds_store', 'index.html', 'thumb.png']);
const SKIP_DIRS = new Set(['node_modules', '.git']);

const collectFiles = async (dirPath: string, baseDir: string): Promise<FileInfo[]> => {
  const files: FileInfo[] = [];
  let entries;
  try {
    entries = await fs.readdir(dirPath, { withFileTypes: true });
  } catch (err) {
    console.warn(`Failed to read directory ${dirPath}:`, err);
    return files;
  }

  for (const entry of entries) {
    if (entry.name.startsWith('.')) continue;
    const fullPath = path.join(dirPath, entry.name);

    if (entry.isDirectory()) {
      if (SKIP_DIRS.has(entry.name)) continue;
      files.push(...await collectFiles(fullPath, baseDir));
      continue;
    }

    if (SKIP_FILES.has(entry.name.toLowerCase())) continue;
    const ext = path.extname(entry.name).toLowerCase();
    if (AUDIO_EXTENSION_SET.has(ext)) continue; // Skip audio files (handle separately)

    let buffer: Buffer;
    try {
      buffer = await fs.readFile(fullPath);
    } catch (err) {
      console.warn(`Failed to read file ${fullPath}:`, err);
      continue;
    }
    const relativePath = path.relative(baseDir, fullPath).replace(/\\/g, '/');
    // .mscx files are always blobs; files > 100KB are blobs even if valid text
    const isText = ext !== '.mscx' && isValidTextContent(buffer) && buffer.length <= 100 * 1024;
    files.push({ fullPath, relativePath, buffer, isText });
  }
  return files;
};

export type ImportResult = { title: string; label: string; status: string; url?: string; error?: string };

const versionUrl = (songId: string | null | undefined, versionId: string | null | undefined) => songId && versionId ? `/songs/${songId}/${versionId}` : undefined;

export const importSongDirectory = async (
  songDirPath: string,
  dirName: string,
  tags: string[],
  dryRun: boolean,
  onResult?: (result: ImportResult) => void
): Promise<ImportResult[]> => {
  const results: ImportResult[] = [];
  const songTitle = normalizeTitle(dirName);

  let songId: string | null = null;
  try {
    if (dryRun) {
      const existingSong = await getSongByTitle(songTitle);
      songId = existingSong ? existingSong.id : null;
    } else {
      songId = await ensureSong(songTitle, tags);
    }
  } catch (error) {
    const result = { title: songTitle, label: '', status: 'failed', error: error instanceof Error ? error.message : 'unknown error' };
    results.push(result);
    onResult?.(result);
    return results;
  }

  let files: FileInfo[];
  try {
    files = await collectFiles(songDirPath, songDirPath);
  } catch (error) {
    const result = { title: songTitle, label: '', status: 'failed', error: `Failed to collect files: ${error instanceof Error ? error.message : 'unknown error'}` };
    results.push(result);
    onResult?.(result);
    return results;
  }
  if (files.length === 0) return results;

  for (const file of files) {
    // Strip "gen/" prefix if present
    const sourceLabel = file.relativePath.replace(/^gen\//, '');
    const label = normalizeTitle(sourceLabel);
    let createdAt: string;
    let existingVersion: Awaited<ReturnType<typeof findExistingVersion>> | null = null;
    try {
      createdAt = await getFileCreatedAt(file.fullPath);
      existingVersion = await findExistingVersion(songTitle, [label, sourceLabel], createdAt);
    } catch (error) {
      const result = { title: songTitle, label, status: 'failed', error: `Failed to check existing version: ${error instanceof Error ? error.message : 'unknown error'}` };
      results.push(result);
      onResult?.(result);
      continue;
    }

    // A new version of an archived file stays archived
    const archived = existingVersion?.existing.archived ?? false;

    // If timestamps match exactly, the file hasn't changed since import
    if (existingVersion?.matches) {
      const url = versionUrl(existingVersion.existing?.songId, existingVersion.existing?.id);
      const result = { title: songTitle, label, status: 'exists', url };
      results.push(result);
      onResult?.(result);
      continue;
    }

    // If version exists but timestamps don't match, compare content
    if (existingVersion?.existing) {
      const existingContent = existingVersion.existing.content;
      const newContent = file.isText ? getProcessedTextContent(file.buffer, file.relativePath, dirName) : null;
      let contentMatches: boolean;
      try {
        contentMatches = file.isText
          ? existingContent === newContent
          : await isStoredFileCurrent(existingVersion.existing, file.buffer, createdAt);
      } catch (error) {
        const result = { title: songTitle, label, status: 'failed', error: error instanceof Error ? error.message : 'unknown error' };
        results.push(result);
        onResult?.(result);
        continue;
      }
      if (contentMatches) {
        const url = versionUrl(existingVersion.existing.songId, existingVersion.existing.id);
        const result = { title: songTitle, label, status: 'exists', url };
        results.push(result);
        onResult?.(result);
        continue;
      }
      // Content differs - would update (create new version in lineage)
      if (dryRun) {
        const url = versionUrl(existingVersion.existing.songId, existingVersion.existing.id);
        const result = { title: songTitle, label, status: 'would-update', url };
        results.push(result);
        onResult?.(result);
        continue;
      }
    }

    try {
      if (dryRun) {
        const statusType = file.isText ? 'would-create' : 'would-create-binary';
        const result = { title: songTitle, label, status: statusType };
        results.push(result);
        onResult?.(result);
      } else {
        let previousVersionId: string | null = null;
        try {
          previousVersionId = existingVersion?.existing.id ?? await getLatestVersionIdForSong(songId!);
        } catch (error) {
          const result = { title: songTitle, label, status: 'failed', error: `Failed to get latest version: ${error instanceof Error ? error.message : 'unknown error'}` };
          results.push(result);
          onResult?.(result);
          continue;
        }
        if (file.isText) {
          try {
            const content = getProcessedTextContent(file.buffer, file.relativePath, dirName);
            const created = await createVersionWithLineage({
              songId: songId!, label, content, previousVersionId, createdBy: IMPORT_USER, createdAt, dbCreatedAt: new Date(),
              archived,
            });
            // Process lilypond in background
            processVersionLilypondIfNeeded(created.id).catch(err => console.error('[importUtils] Background lilypond processing failed:', err));
            const url = versionUrl(created.songId, created.id);
            const result = { title: songTitle, label, status: 'created', url };
            results.push(result);
            onResult?.(result);
          } catch (error) {
            const result = { title: songTitle, label, status: 'failed', error: `Failed to create version: ${error instanceof Error ? error.message : 'unknown error'}` };
            results.push(result);
            onResult?.(result);
          }
        } else {
          try {
            const blobUrl = await uploadToBlob(file.buffer, songId!, sourceLabel);
            const created = await createVersionWithLineage({
              songId: songId!, label, content: null, blobUrl, previousVersionId, createdBy: IMPORT_USER, createdAt, dbCreatedAt: new Date(),
              archived,
            });
            // Process lilypond in background (blob could be .ly file)
            processVersionLilypondIfNeeded(created.id).catch(err => console.error('[importUtils] Background lilypond processing failed:', err));
            const url = versionUrl(created.songId, created.id);
            const result = { title: songTitle, label, status: 'created-binary', url };
            results.push(result);
            onResult?.(result);
          } catch (error) {
            const result = { title: songTitle, label, status: 'failed', error: `Failed to create binary version: ${error instanceof Error ? error.message : 'unknown error'}` };
            results.push(result);
            onResult?.(result);
          }
        }
      }
    } catch (error) {
      const result = { title: songTitle, label, status: 'failed', error: error instanceof Error ? error.message : 'unknown error' };
      results.push(result);
      onResult?.(result);
    }
  }
  return results;
};

// Generic text file import for speeches, activities, etc.
const importTextFile = async (
  filePath: string,
  fileName: string,
  tag: string,
  dryRun: boolean,
  onResult?: (result: ImportResult) => void
): Promise<ImportResult | null> => {
  const ext = path.extname(fileName).toLowerCase();
  if (AUDIO_EXTENSION_SET.has(ext)) return null;

  let buffer;
  try {
    buffer = await fs.readFile(filePath);
  } catch (err) {
    console.warn(`Failed to read ${tag} file ${filePath}:`, err);
    return null;
  }

  if (!isValidTextContent(buffer)) return null;

  const title = normalizeTitle(path.basename(fileName, ext || undefined));
  const sourceLabel = fileName;
  const label = normalizeTitle(sourceLabel);
  const text = buffer.toString('utf-8').trim();
  if (!text) return null;
  const content = isMarkdownFile(fileName) ? resolveRelativeLinks(text, upstreamSpeechPageUrl(path.basename(fileName, ext))) : text;

  let songId: string | null = null;
  try {
    if (dryRun) {
      const existingSong = await getSongByTitle(title);
      songId = existingSong ? existingSong.id : null;
    } else {
      songId = await ensureSong(title, [tag]);
    }
  } catch (error) {
    const result = { title, label, status: 'failed', error: `Failed to ensure song: ${error instanceof Error ? error.message : 'unknown error'}` };
    onResult?.(result);
    return result;
  }

  let createdAt: string;
  let existingVersion: Awaited<ReturnType<typeof findExistingVersion>> | null = null;
  try {
    createdAt = await getFileCreatedAt(filePath);
    existingVersion = await findExistingVersion(title, [label, sourceLabel], createdAt);
  } catch (error) {
    const result = { title, label, status: 'failed', error: `Failed to check existing version: ${error instanceof Error ? error.message : 'unknown error'}` };
    onResult?.(result);
    return result;
  }

  // A new version of an archived file stays archived
  const archived = existingVersion?.existing.archived ?? false;

  // If timestamps match exactly, the file hasn't changed since import
  if (existingVersion?.matches) {
    const url = versionUrl(existingVersion.existing?.songId, existingVersion.existing?.id);
    const result = { title, label, status: 'exists', url };
    onResult?.(result);
    return result;
  }

  // If version exists but timestamps don't match, compare content
  if (existingVersion?.existing) {
    const existingContent = existingVersion.existing.content;
    if (existingContent === content) {
      const url = versionUrl(existingVersion.existing.songId, existingVersion.existing.id);
      const result = { title, label, status: 'exists', url };
      onResult?.(result);
      return result;
    }
    // Content differs - would update
    if (dryRun) {
      const url = versionUrl(existingVersion.existing.songId, existingVersion.existing.id);
      const result = { title, label, status: 'would-update', url };
      onResult?.(result);
      return result;
    }
  }

  try {
    if (dryRun) {
      const result = { title, label, status: 'would-create' };
      onResult?.(result);
      return result;
    } else {
      let previousVersionId: string | null = null;
      try {
        previousVersionId = await getLatestVersionIdForSong(songId!);
      } catch (error) {
        const result = { title, label, status: 'failed', error: `Failed to get latest version: ${error instanceof Error ? error.message : 'unknown error'}` };
        onResult?.(result);
        return result;
      }
      try {
        const created = await createVersionWithLineage({
          songId: songId!, label, content, previousVersionId, createdBy: IMPORT_USER, createdAt, dbCreatedAt: new Date(),
          archived,
        });
        // Process lilypond in background
        processVersionLilypondIfNeeded(created.id).catch(err => console.error('[importUtils] Background lilypond processing failed:', err));
        const url = versionUrl(created.songId, created.id);
        const result = { title, label, status: 'created', url };
        onResult?.(result);
        return result;
      } catch (error) {
        const result = { title, label, status: 'failed', error: `Failed to create version: ${error instanceof Error ? error.message : 'unknown error'}` };
        onResult?.(result);
        return result;
      }
    }
  } catch (error) {
    const result = { title, label, status: 'failed', error: error instanceof Error ? error.message : 'unknown error' };
    onResult?.(result);
    return result;
  }
};

export const importSpeechFile = (filePath: string, fileName: string, dryRun: boolean, onResult?: (result: ImportResult) => void) =>
  importTextFile(filePath, fileName, 'speech', dryRun, onResult);

// Parse All_Activities.list to get list of activity names
const parseActivitiesList = (content: string): string[] => {
  const activities: string[] = [];
  for (const line of content.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue; // Skip empty lines and section headers
    activities.push(trimmed);
  }
  return activities;
};

// Import activities by reading the All_Activities.list file and importing those specific speeches as activities
export const importActivitiesFromList = async (
  activitiesListFile: string,
  speechesDir: string,
  dryRun: boolean,
  onResult?: (result: ImportResult) => void
): Promise<ImportResult[]> => {
  const results: ImportResult[] = [];

  let listContent: string;
  try {
    listContent = (await fs.readFile(activitiesListFile)).toString('utf-8');
  } catch (err) {
    console.warn(`Failed to read activities list file ${activitiesListFile}:`, err);
    return results;
  }

  const activityNames = parseActivitiesList(listContent);

  for (const activityName of activityNames) {
    // Try to find the file in speeches directory (could be .md or other extension)
    const possibleExtensions = ['.md', '.txt', '.html', ''];
    let foundFile: string | null = null;

    for (const ext of possibleExtensions) {
      const filePath = path.join(speechesDir, activityName + ext);
      try {
        await fs.access(filePath);
        foundFile = filePath;
        break;
      } catch {
        continue;
      }
    }

    if (!foundFile) {
      // Try without extension matching (exact filename)
      try {
        const entries = await fs.readdir(speechesDir, { withFileTypes: true });
        const match = entries.find(e => e.isFile() && e.name.startsWith(activityName));
        if (match) {
          foundFile = path.join(speechesDir, match.name);
        }
      } catch {
        // Ignore
      }
    }

    if (!foundFile) {
      const result = { title: normalizeTitle(activityName), label: activityName, status: 'failed', error: 'File not found in speeches directory' };
      results.push(result);
      onResult?.(result);
      continue;
    }

    const fileName = path.basename(foundFile);
    try {
      const result = await importTextFile(foundFile, fileName, 'activity', dryRun, onResult);
      if (result) results.push(result);
    } catch (error) {
      const result = { title: normalizeTitle(activityName), label: activityName, status: 'failed', error: error instanceof Error ? error.message : 'unknown error' };
      results.push(result);
      onResult?.(result);
    }
  }

  return results;
};

export type ProgramImportResult = { title: string; status: string; url?: string; error?: string; elementCount?: number; missingElements?: string[]; createdPlaceholders?: string[] };

type ParsedProgramItem = { type: 'song' | 'section'; name: string };

// Find the song with this title, or create it with a placeholder version
const findOrCreatePlaceholderVersion = async (
  title: string,
  dryRun: boolean,
  tags: string[]
): Promise<{ version: ResolvedElement | null; createdPlaceholder: boolean }> => {
  const existing = await getLatestVersionBySongTitle(title);
  if (dryRun) return { version: existing && { songId: existing.songId, versionId: existing.id }, createdPlaceholder: false };

  const songId = existing?.songId ?? await ensureSong(title, tags);
  if (tags.length > 0) await addSongTags(songId, tags);
  // getLatestVersionBySongTitle skips archived songs, so check for their versions before adding a placeholder
  const versionId = existing?.id ?? await getLatestVersionIdForSong(songId);
  if (versionId) return { version: { songId, versionId }, createdPlaceholder: false };

  const created = await createVersionWithLineage({
    songId,
    label: 'README.md',
    content: `${title}\n\n${PLACEHOLDER_NOTE}`,
    previousVersionId: null,
    createdBy: IMPORT_USER,
    dbCreatedAt: new Date(),
  });
  return { version: { songId, versionId: created.id }, createdPlaceholder: true };
};

type ResolvedElement = { songId: string; versionId: string };

type ResolvedProgram = {
  elements: ResolvedElement[];
  sections: { name: string; elements: ResolvedElement[] }[];
  missingElements: string[];
  createdPlaceholders: string[];
};

const PLACEHOLDER_NOTE = '(Imported from secularsolstice.github.io, empty version placeholder)';

// Look up the song for every line of a .list file, creating placeholder songs for unknown titles
const resolveProgramItems = async (items: ParsedProgramItem[], dryRun: boolean): Promise<ResolvedProgram> => {
  const resolved: ResolvedProgram = { elements: [], sections: [], missingElements: [], createdPlaceholders: [] };
  for (const item of items) {
    if (item.type === 'section') {
      resolved.sections.push({ name: item.name, elements: [] });
      continue;
    }
    const tags = resolved.sections.length > 0 ? [`act ${resolved.sections.length}`] : [];
    const { version, createdPlaceholder } = await findOrCreatePlaceholderVersion(item.name, dryRun, tags);
    if (!version) {
      resolved.missingElements.push(item.name);
      continue;
    }
    if (createdPlaceholder) resolved.createdPlaceholders.push(item.name);
    const target = resolved.sections.at(-1)?.elements ?? resolved.elements;
    target.push(version);
  }
  resolved.sections = resolved.sections.filter(section => section.elements.length > 0);
  return resolved;
};

const createSection = async (name: string, versionIds: string[]): Promise<string> => {
  const subprogram = await createProgram(name, IMPORT_USER, { isSubprogram: true, dbCreatedAt: new Date() });
  await updateProgramElementIds(subprogram.id, versionIds, [], IMPORT_USER);
  return subprogram.id;
};

const idsMatch = (a: string[], b: string[]) => a.length === b.length && a.every((id, index) => id === b[index]);

// Update a song list to match upstream while keeping the version already chosen for songs it contains.
// Placeholders are the exception: they give way to the real song once it exists.
const mergeElements = async (currentVersionIds: string[], upstream: ResolvedElement[]): Promise<string[]> => {
  const rows = await sql`select id, song_id as "songId", content from song_versions where id = any(${currentVersionIds}::uuid[])`;
  const versionsById = new Map((rows as { id: string; songId: string; content: string | null }[]).map(row => [row.id, row]));
  const reusable = currentVersionIds.flatMap(id => versionsById.get(id) ?? []).filter(version => !version.content?.includes(PLACEHOLDER_NOTE));
  return upstream.map(element => {
    const index = reusable.findIndex(version => version.songId === element.songId);
    return index === -1 ? element.versionId : reusable.splice(index, 1)[0]!.id;
  });
};

const isManagedByImport = (program: ProgramRecord) => program.createdBy === IMPORT_USER && !program.locked;

const wasProgramImported = async (title: string): Promise<boolean> => {
  const rows = await sql`
    select 1 from program_versions
    where LOWER(title) = LOWER(${title}) and created_by = ${IMPORT_USER} and is_subprogram = false
    limit 1
  `;
  return rows.length > 0;
};

// Derive program title from filename and optional subtitle in { }
// If subtitle differs from filename (after normalization), append it
const getProgramTitleFromFile = (fileName: string, parsedSubtitle: string | null): string => {
  const ext = path.extname(fileName).toLowerCase();
  const baseTitle = normalizeTitle(path.basename(fileName, ext));
  if (!parsedSubtitle) return baseTitle;
  const normalizedBase = baseTitle.toLowerCase();
  const normalizedSubtitle = parsedSubtitle.toLowerCase().replace(/_/g, ' ').trim();
  if (normalizedBase === normalizedSubtitle) return baseTitle;
  return `${baseTitle} - ${parsedSubtitle}`;
};

const parseProgramFile = (content: string): { title: string | null; items: ParsedProgramItem[] } => {
  const lines = content.split('\n');
  let title: string | null = null;
  const items: ParsedProgramItem[] = [];
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    // Title in curly braces
    if (line.startsWith('{') && line.endsWith('}')) {
      title = line.slice(1, -1).trim();
      continue;
    }
    // Section header
    if (line.startsWith('#')) {
      const sectionName = line.slice(1).trim();
      if (sectionName) {
        items.push({ type: 'section', name: sectionName });
      }
      continue;
    }
    // Song reference (ignore any : suffix parameter)
    const colonIdx = line.indexOf(':');
    const songName = colonIdx > 0 ? line.slice(0, colonIdx).trim() : line;
    items.push({ type: 'song', name: normalizeTitle(songName) });
  }
  return { title, items };
};

export const importProgramFile = async (
  filePath: string,
  fileName: string,
  dryRun: boolean,
  onResult?: (result: ProgramImportResult) => void
): Promise<ProgramImportResult | null> => {
  const ext = path.extname(fileName).toLowerCase();
  if (ext !== '.list' && ext !== '.lst') return null;

  let buffer;
  try {
    buffer = await fs.readFile(filePath);
  } catch (err) {
    console.warn(`Failed to read program file ${filePath}:`, err);
    return null;
  }

  const content = buffer.toString('utf-8').trim();
  if (!content) return null;

  const parsed = parseProgramFile(content);
  const programTitle = getProgramTitleFromFile(fileName, parsed.title);

  // Check if program already exists
  let existingProgram;
  try {
    existingProgram = await getProgramByTitle(programTitle);
  } catch (error) {
    const result: ProgramImportResult = { title: programTitle, status: 'failed', error: `Failed to check existing program: ${error instanceof Error ? error.message : 'unknown error'}` };
    onResult?.(result);
    return result;
  }
  if (existingProgram) {
    const url = `/programs/${existingProgram.id}`;
    const result = { title: programTitle, status: 'exists', url };
    onResult?.(result);
    return result;
  }

  let resolved: ResolvedProgram;
  try {
    // Someone renamed or archived this program on the site: don't bring it back
    if (await wasProgramImported(programTitle)) {
      const result = { title: programTitle, status: 'exists' };
      onResult?.(result);
      return result;
    }
    resolved = await resolveProgramItems(parsed.items, dryRun);
  } catch (error) {
    const result: ProgramImportResult = { title: programTitle, status: 'failed', error: `Failed to resolve program items: ${error instanceof Error ? error.message : 'unknown error'}` };
    onResult?.(result);
    return result;
  }

  const { elements, sections, missingElements, createdPlaceholders } = resolved;
  const elementCount = elements.length + sections.length;
  try {
    if (dryRun) {
      const result: ProgramImportResult = {
        title: programTitle,
        status: 'would-create',
        elementCount,
        missingElements: missingElements.length > 0 ? missingElements : undefined,
        createdPlaceholders: createdPlaceholders.length > 0 ? createdPlaceholders : undefined,
      };
      onResult?.(result);
      return result;
    }

    let fileCreatedAt: string;
    try {
      fileCreatedAt = await getFileCreatedAt(filePath);
    } catch (error) {
      const result: ProgramImportResult = { title: programTitle, status: 'failed', error: `Failed to get file timestamp: ${error instanceof Error ? error.message : 'unknown error'}` };
      onResult?.(result);
      return result;
    }
    let program;
    try {
      program = await createProgram(programTitle, IMPORT_USER, { createdAt: fileCreatedAt, dbCreatedAt: new Date() });
    } catch (error) {
      const result: ProgramImportResult = { title: programTitle, status: 'failed', error: `Failed to create program: ${error instanceof Error ? error.message : 'unknown error'}` };
      onResult?.(result);
      return result;
    }
    try {
      const programIds: string[] = [];
      for (const section of sections) {
        programIds.push(await createSection(section.name, section.elements.map(element => element.versionId)));
      }
      await updateProgramElementIds(program.id, elements.map(element => element.versionId), programIds, IMPORT_USER);
    } catch (error) {
      const result: ProgramImportResult = { title: programTitle, status: 'failed', error: `Failed to update program elements: ${error instanceof Error ? error.message : 'unknown error'}` };
      onResult?.(result);
      return result;
    }
    const url = `/programs/${program.id}`;
    const result: ProgramImportResult = {
      title: programTitle,
      status: 'created',
      url,
      elementCount,
      missingElements: missingElements.length > 0 ? missingElements : undefined,
      createdPlaceholders: createdPlaceholders.length > 0 ? createdPlaceholders : undefined,
    };
    onResult?.(result);
    return result;
  } catch (error) {
    const result: ProgramImportResult = { title: programTitle, status: 'failed', error: error instanceof Error ? error.message : 'unknown error' };
    onResult?.(result);
    return result;
  }
};

export type ProgramResyncResult = { title: string; status: string; url?: string; error?: string; updatedSections?: string[]; createdPlaceholders?: string[] };

const resyncProgram = async (program: ProgramRecord, items: ParsedProgramItem[], dryRun: boolean): Promise<ProgramResyncResult | null> => {
  if (!isManagedByImport(program)) return null;

  // Section names like "Dawn" are reused by many programs, so only ever match within this program's own sections
  const currentSections = await Promise.all(program.programIds.map(getProgramById));
  const unclaimed = currentSections.filter((section): section is ProgramRecord => section !== null && !section.archived);
  const hasArchivedSection = unclaimed.length < currentSections.length;
  const claimSection = (name: string): ProgramRecord | null => {
    const index = unclaimed.findIndex(section => section.title.toLowerCase() === name.toLowerCase());
    return index === -1 ? null : unclaimed.splice(index, 1)[0]!;
  };

  const upstreamNames = new Set(items.filter(item => item.type === 'section').map(item => item.name.toLowerCase()));
  const hasRenamedSection = unclaimed.some(section => !isManagedByImport(section) && !upstreamNames.has(section.title.toLowerCase()));
  if (hasArchivedSection || hasRenamedSection) return null;

  const { elements, sections, missingElements, createdPlaceholders } = await resolveProgramItems(items, dryRun);
  const result = { title: program.title, url: `/programs/${program.id}`, createdPlaceholders: createdPlaceholders.length > 0 ? createdPlaceholders : undefined };
  if (missingElements.length > 0 && !dryRun) {
    return { ...result, status: 'failed', error: `Could not resolve: ${missingElements.join(', ')}` };
  }

  const updatedSections: string[] = [];
  const programIds: string[] = [];
  for (const { name, elements: sectionElements } of sections) {
    const section = claimSection(name);
    if (section && !isManagedByImport(section)) {
      programIds.push(section.id);
      continue;
    }
    const versionIds = await mergeElements(section?.elementIds ?? [], sectionElements);
    if (section && idsMatch(section.elementIds, versionIds)) {
      programIds.push(section.id);
      continue;
    }
    updatedSections.push(name);
    if (dryRun) {
      programIds.push(section?.id ?? `subprogram:${name}`);
    } else if (section) {
      await updateProgramElementIds(section.id, versionIds, section.programIds, IMPORT_USER);
      programIds.push(section.id);
    } else {
      programIds.push(await createSection(name, versionIds));
    }
  }

  const elementIds = await mergeElements(program.elementIds, elements);
  const programChanged = !idsMatch(program.elementIds, elementIds) || !idsMatch(program.programIds, programIds);
  if (programChanged && !dryRun) await updateProgramElementIds(program.id, elementIds, programIds, IMPORT_USER);
  if (!programChanged && updatedSections.length === 0) return null;
  return { ...result, status: dryRun ? 'would-resync' : 'resynced', updatedSections };
};

// Bring existing programs in line with their .list files.
// Programs and sections that a person last edited, or that are locked, are left as they are.
export const resyncProgramsFromFiles = async (
  programsDirs: string[],
  dryRun: boolean,
  onResult?: (result: ProgramResyncResult) => void
): Promise<ProgramResyncResult[]> => {
  const results: ProgramResyncResult[] = [];
  for (const programsDir of programsDirs) {
    const entries = await fs.readdir(programsDir, { withFileTypes: true });
    for (const entry of entries) {
      if (!entry.isFile() || !['.list', '.lst'].includes(path.extname(entry.name).toLowerCase())) continue;
      let title = entry.name;
      let result: ProgramResyncResult | null;
      try {
        const content = (await fs.readFile(path.join(programsDir, entry.name))).toString('utf-8').trim();
        if (!content) continue;
        const parsed = parseProgramFile(content);
        title = getProgramTitleFromFile(entry.name, parsed.title);
        const program = await getProgramByTitle(title);
        result = program && await resyncProgram(program, parsed.items, dryRun);
      } catch (error) {
        result = { title, status: 'failed', error: error instanceof Error ? error.message : 'unknown error' };
      }
      if (!result) continue;
      results.push(result);
      onResult?.(result);
    }
  }
  return results;
};

export const importFromDirectories = async (
  config: {
    songsDirs: { path: string; tags: string[] }[];
    speechesDirs: string[];
    programsDirs?: string[];
    activitiesConfig?: { listFile: string; speechesDir: string };
  },
  dryRun: boolean,
  onResult?: (type: 'song' | 'speech' | 'activity' | 'program' | 'resync', result: ImportResult | ProgramImportResult | ProgramResyncResult) => void
): Promise<{ songResults: ImportResult[]; speechResults: ImportResult[]; activityResults: ImportResult[]; programResults: ProgramImportResult[]; resyncResults: ProgramResyncResult[] }> => {
  const songResults: ImportResult[] = [];
  const speechResults: ImportResult[] = [];
  const activityResults: ImportResult[] = [];
  const programResults: ProgramImportResult[] = [];

  // Import speeches
  for (const speechesDir of config.speechesDirs) {
    let entries;
    try {
      entries = await fs.readdir(speechesDir, { withFileTypes: true });
    } catch (err) {
      console.warn(`Failed to read speeches directory ${speechesDir}:`, err);
      continue;
    }

    await runWithLimit(entries.filter(e => e.isFile()), 8, async (entry) => {
      try {
        const result = await importSpeechFile(
          path.join(speechesDir, entry.name),
          entry.name,
          dryRun,
          (r) => onResult?.('speech', r)
        );
        if (result) speechResults.push(result);
      } catch (error) {
        const result: ImportResult = { title: entry.name, label: entry.name, status: 'failed', error: error instanceof Error ? error.message : 'unknown error' };
        speechResults.push(result);
        onResult?.('speech', result);
      }
    });
  }

  // Import activities (speeches that are listed in All_Activities.list)
  if (config.activitiesConfig) {
    const results = await importActivitiesFromList(
      config.activitiesConfig.listFile,
      config.activitiesConfig.speechesDir,
      dryRun,
      (r) => onResult?.('activity', r)
    );
    activityResults.push(...results);
  }

  // Import songs
  for (const songsConfig of config.songsDirs) {
    let entries;
    try {
      entries = await fs.readdir(songsConfig.path, { withFileTypes: true });
    } catch (err) {
      console.warn(`Failed to read songs directory ${songsConfig.path}:`, err);
      continue;
    }

    await runWithLimit(entries.filter(e => e.isDirectory()), 4, async (dir) => {
      try {
        const results = await importSongDirectory(
          path.join(songsConfig.path, dir.name),
          dir.name,
          songsConfig.tags,
          dryRun,
          (r) => onResult?.('song', r)
        );
        songResults.push(...results);
      } catch (error) {
        const result: ImportResult = { title: dir.name, label: '', status: 'failed', error: error instanceof Error ? error.message : 'unknown error' };
        songResults.push(result);
        onResult?.('song', result);
      }
    });
  }

  // Import programs (run after songs so we can resolve references)
  for (const programsDir of config.programsDirs ?? []) {
    let entries;
    try {
      entries = await fs.readdir(programsDir, { withFileTypes: true });
    } catch (err) {
      console.warn(`Failed to read programs directory ${programsDir}:`, err);
      continue;
    }

    // Process programs sequentially to avoid race conditions with subprogram creation
    for (const entry of entries.filter(e => e.isFile())) {
      try {
        const result = await importProgramFile(
          path.join(programsDir, entry.name),
          entry.name,
          dryRun,
          (r) => onResult?.('program', r)
        );
        if (result) programResults.push(result);
      } catch (error) {
        const result: ProgramImportResult = { title: entry.name, status: 'failed', error: error instanceof Error ? error.message : 'unknown error' };
        programResults.push(result);
        onResult?.('program', result);
      }
    }
  }

  // Resync existing programs to pick up newly-available items
  let resyncResults: ProgramResyncResult[] = [];
  try {
    resyncResults = await resyncProgramsFromFiles(
      config.programsDirs ?? [],
      dryRun,
      (r) => onResult?.('resync', r)
    );
  } catch (error) {
    const result: ProgramResyncResult = { title: 'All programs', status: 'failed', error: error instanceof Error ? error.message : 'unknown error' };
    resyncResults.push(result);
    onResult?.('resync', result);
  }

  return { songResults, speechResults, activityResults, programResults, resyncResults };
};
