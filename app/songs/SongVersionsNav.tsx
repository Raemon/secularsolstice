'use client';

import Link from 'next/link';
import groupBy from 'lodash/groupBy';
import type { SongVersion } from './types';
import { useUser } from '../contexts/UserContext';
import { useSongs } from './SongsContext';
import Tooltip from '../components/Tooltip';

const README = 'README.md';

const byNewest = (a: SongVersion, b: SongVersion) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();

// The newest version of each filename, README first.
export const latestVersionPerLabel = (versions: SongVersion[]): SongVersion[] =>
  Object.values(groupBy(versions, 'label'))
    .map(group => [...group].sort(byNewest)[0])
    .sort((a, b) => Number(b.label === README) - Number(a.label === README));

export const defaultVersion = (versions: SongVersion[]): SongVersion | null => {
  const latest = latestVersionPerLabel(versions);
  return latest.find(v => v.label === README) ?? [...latest].sort(byNewest)[0] ?? null;
};

const PencilIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" className="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
    <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
  </svg>
);

const rowClass = (isActive: boolean) =>
  `flex-1 min-w-0 truncate py-1 pl-3 border-l ${isActive ? 'border-white text-white' : 'border-gray-700 text-gray-400 hover:text-gray-200 hover:border-gray-400'}`;

const VersionRow = ({songId, version, isActive, onEdit}: {
  songId: string;
  version: SongVersion;
  isActive: boolean;
  onEdit?: (version: SongVersion) => void;
}) => (
  <li className="group flex items-center gap-2">
    <Link href={`/songs/${songId}/${version.id}`} className={`${rowClass(isActive)} font-mono text-[13px]`} aria-current={isActive ? 'page' : undefined}>
      {version.label}
    </Link>
    {onEdit && (
      <Tooltip content="Edit" placement="right">
        <button
          type="button"
          onClick={() => onEdit(version)}
          aria-label={`Edit ${version.label}`}
          className="shrink-0 p-1 text-gray-500 hover:text-gray-200 opacity-100 lg:opacity-0 lg:group-hover:opacity-100 focus:opacity-100"
        >
          <PencilIcon />
        </button>
      </Tooltip>
    )}
  </li>
);

const NewVersionRow = ({songId, isActive}: {songId: string; isActive: boolean}) => {
  const { canEdit, loading } = useUser();
  const link = (
    <Link href={`/songs/${songId}?new=1`} className={`${rowClass(isActive)} block italic text-sm`} aria-current={isActive ? 'page' : undefined}>
      New Version
    </Link>
  );
  if (canEdit || loading) return <li className="flex">{link}</li>;
  return (
    <li className="flex">
      <Tooltip content="Log in to add a version" placement="right">
        <span className={`${rowClass(false)} block italic text-sm opacity-50 cursor-not-allowed`}>New Version</span>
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
  const { canEdit } = useUser();
  const { listDimmed } = useSongs();
  const rows = latestVersionPerLabel(versions);
  // An older version (reached from History) highlights its filename's row.
  const activeId = rows.some(v => v.id === activeVersion?.id)
    ? activeVersion?.id
    : rows.find(v => v.label === activeVersion?.label)?.id;

  return (
    <nav aria-label="Versions" className={listDimmed ? 'opacity-50 pointer-events-none' : ''}>
      <ul className="flex flex-col w-fit max-w-full">
        {rows.map(version => (
          <VersionRow
            key={version.id}
            songId={songId}
            version={version}
            isActive={!isNewActive && version.id === activeId}
            onEdit={canEdit ? onEdit : undefined}
          />
        ))}
        <NewVersionRow songId={songId} isActive={isNewActive} />
      </ul>
    </nav>
  );
};

export default SongVersionsNav;
