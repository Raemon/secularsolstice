'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import groupBy from 'lodash/groupBy';
import type { SongVersion } from './types';
import { useUser } from '../contexts/UserContext';
import { useSongs } from './SongsContext';
import Tooltip from '../components/Tooltip';
import useSignInPrompt from '../components/useSignInPrompt';
import { sectionHeadingClass } from './sectionHeadingClass';
import FilenameLabel from './FilenameLabel';

const README = 'README.md';

const byNewest = (a: SongVersion, b: SongVersion) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();

// The newest version of each filename, README first.
export const latestVersionPerLabel = (versions: SongVersion[]): SongVersion[] =>
  Object.values(groupBy(versions, 'label'))
    .map(group => [...group].sort(byNewest)[0])
    .sort((a, b) => Number(b.label === README) - Number(a.label === README));

export const defaultVersion = (versions: SongVersion[]): SongVersion | null => {
  const allLatest = latestVersionPerLabel(versions);
  const unarchived = allLatest.filter(v => !v.listArchived);
  const latest = unarchived.length > 0 ? unarchived : allLatest;
  return latest.find(v => v.label === README) ?? [...latest].sort(byNewest)[0] ?? null;
};

const PencilIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
    <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
  </svg>
);

const rowClass = (isActive: boolean) =>
  `flex-1 min-w-0 truncate py-1 pl-3 border-l ${isActive ? 'border-white text-white' : 'border-white/15 text-gray-300 hover:text-white hover:border-white/50'}`;

const VersionRow = ({songId, version, isActive, archived, onEdit, needsSignIn}: {
  songId: string;
  version: SongVersion;
  archived: boolean;
  isActive: boolean;
  onEdit?: (version: SongVersion) => void;
  needsSignIn: boolean;
}) => (
  <li className="group flex items-center gap-2">
    <Link href={`/songs/${songId}/${version.id}`} className={`${rowClass(isActive)} font-mono text-xs ${archived && !isActive ? 'opacity-60' : ''}`} aria-current={isActive ? 'page' : undefined}>
      <FilenameLabel label={version.label} />
      {archived && <span className="ml-2 font-sans italic text-gray-500">archived</span>}
    </Link>
    {onEdit && (
      <Tooltip content={needsSignIn ? 'Log in to edit' : 'Edit'} placement="right" wrapperClassName="hidden lg:inline">
        <button
          type="button"
          onClick={() => onEdit(version)}
          aria-label={`Edit ${version.label}`}
          className="shrink-0 p-1 text-gray-400 hover:text-gray-200 lg:opacity-0 lg:group-hover:opacity-100 focus:opacity-100"
        >
          <PencilIcon />
        </button>
      </Tooltip>
    )}
  </li>
);

const NewVersionRow = ({songId, isActive, needsSignIn, requireSignIn}: {
  songId: string;
  isActive: boolean;
  needsSignIn: boolean;
  requireSignIn: (action: () => void) => void;
}) => {
  const router = useRouter();
  const href = `/songs/${songId}?new=1`;
  if (!needsSignIn) {
    return (
      <li className="flex">
        <Link href={href} className={`${rowClass(isActive)} block italic text-xs`} aria-current={isActive ? 'page' : undefined}>
          New Version
        </Link>
      </li>
    );
  }
  return (
    <li className="flex">
      <Tooltip content="Log in to add a version" placement="right" wrapperClassName="flex-1 min-w-0 flex">
        <button type="button" onClick={() => requireSignIn(() => router.push(href))} className={`${rowClass(isActive)} block italic text-xs text-left`}>
          New Version
        </button>
      </Tooltip>
    </li>
  );
};

// The song's files, one row per filename, with "New Version" last.
const SongVersionsNav = ({songId, versions, activeVersion, isNewActive = false, onEdit}: {
  songId: string;
  versions: SongVersion[];
  activeVersion?: SongVersion | null;
  isNewActive?: boolean;
  onEdit?: (version: SongVersion) => void;
}) => {
  const { loading } = useUser();
  const { requireSignIn, signInModal, needsSignIn } = useSignInPrompt();
  const { listDimmed } = useSongs();
  const [showArchivedClicked, setShowArchivedClicked] = useState(false);
  const allRows = latestVersionPerLabel(versions);
  // An older version (reached from History) highlights its filename's row.
  const activeId = allRows.some(v => v.id === activeVersion?.id)
    ? activeVersion?.id
    : allRows.find(v => v.label === activeVersion?.label)?.id;
  const archivedCount = allRows.filter(v => v.listArchived).length;
  // Viewing an archived version reveals the archived rows, so its row can be highlighted.
  const activeIsArchived = allRows.some(v => v.listArchived && v.id === activeId);
  const showArchived = showArchivedClicked || activeIsArchived;
  const rows = showArchived ? allRows : allRows.filter(v => !v.listArchived);

  return (
    <nav aria-labelledby="song-versions-heading" className={listDimmed ? 'opacity-50 pointer-events-none' : ''}>
      <h3 id="song-versions-heading" className={`${sectionHeadingClass} mb-2`}>Versions</h3>
      <ul className="flex flex-col w-fit max-w-full">
        {rows.map(version => (
          <VersionRow
            key={version.id}
            songId={songId}
            version={version}
            archived={version.listArchived}
            isActive={!isNewActive && version.id === activeId}
            onEdit={onEdit && !loading ? (v) => requireSignIn(() => onEdit(v)) : undefined}
            needsSignIn={needsSignIn}
          />
        ))}
        <NewVersionRow songId={songId} isActive={isNewActive} needsSignIn={needsSignIn} requireSignIn={requireSignIn} />
      </ul>
      {archivedCount > 0 && !activeIsArchived && (
        <button
          type="button"
          onClick={() => setShowArchivedClicked(!showArchivedClicked)}
          aria-expanded={showArchived}
          className="mt-2 text-xs text-gray-500 hover:text-gray-300"
        >
          {showArchived ? 'Hide Archived' : `Show Archived (${archivedCount})`}
        </button>
      )}
      {signInModal}
    </nav>
  );
};

export default SongVersionsNav;
