'use client';

import Link from 'next/link';
import { ChangelogVersion } from '@/app/hooks/useChangelogProgressiveLoad';
import ChangelogRow from './ChangelogRow';
import { calculateDiff, getChangedText } from './diffUtils';

const SONG_TYPE = { label: 'song', className: 'text-cyan-400' };

const LengthDelta = ({version}: {version: ChangelogVersion}) => {
  const { added, removed } = calculateDiff(version.content, version.previousContent);
  if (added > 0) return <span className="text-green-500">+{added}</span>;
  if (removed > 0) return <span className="text-red-400">−{removed}</span>;
  return version.previousContent !== null ? <span className="text-gray-400">±0</span> : null;
};

const SongChangelogItem = ({version, compact = false, showType = false, isCurrent = false, isViewing = false}: {version: ChangelogVersion; compact?: boolean; showType?: boolean; isCurrent?: boolean; isViewing?: boolean}) => {
  const changedParts = getChangedText(version.content, version.previousContent);
  // Archiving and unarchiving a file each save a version; a first version saved archived counts as archiving too.
  const archiveChange = Boolean(version.archived) !== Boolean(version.previousArchived) ? (version.archived ? 'archived' : 'unarchived') : null;
  return (
    <ChangelogRow
      createdAt={version.createdAt}
      createdBy={version.createdBy}
      diffHref={version.previousVersionId && `/changelog/${version.previousVersionId}/${version.id}`}
      delta={<LengthDelta version={version} />}
      type={showType ? SONG_TYPE : undefined}
    >
      <Link href={`/songs/${version.songId}/${version.id}`} className="group/entry flex items-baseline gap-x-2 min-w-0 text-gray-100">
        {!compact && <span className="text-sm shrink-0 max-w-[75%] truncate group-hover/entry:underline">{version.songTitle}</span>}
        <span className={`font-mono truncate group-hover/entry:underline ${compact ? '' : 'text-gray-400'}`}>{version.label}</span>
      </Link>
      {archiveChange && <span className={`shrink-0 text-xs ${archiveChange === 'archived' ? 'text-red-400' : 'text-green-400'}`}>{archiveChange}</span>}
      {isCurrent && <span className="shrink-0 text-2xs text-gray-400">current</span>}
      {isViewing && !isCurrent && <span className="shrink-0 text-2xs text-amber-300">viewing</span>}
      {!compact && (changedParts.removed || changedParts.added) && (
        <span className="hidden sm:block flex-1 font-mono truncate min-w-0">
          {changedParts.removed && <span className="text-red-400">{changedParts.removed}</span>}
          {changedParts.added && <span className="text-green-500">{changedParts.added}</span>}
        </span>
      )}
    </ChangelogRow>
  );
};

export default SongChangelogItem;
