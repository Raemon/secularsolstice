'use client';

import Link from 'next/link';
import { ChangelogVersion } from '@/app/hooks/useChangelogProgressiveLoad';
import ChangelogRow from './ChangelogRow';

const getChangedText = (current: string | null, previous: string | null): { added: string, removed: string } => {
  const currentStr = current || '';
  const previousStr = previous || '';
  if (currentStr === previousStr) return { added: '', removed: '' };
  if (!previousStr) return { added: currentStr.slice(0, 60), removed: '' };
  if (!currentStr) return { added: '', removed: previousStr.slice(0, 60) };
  // Find common prefix
  let prefixLen = 0;
  while (prefixLen < currentStr.length && prefixLen < previousStr.length && currentStr[prefixLen] === previousStr[prefixLen]) prefixLen++;
  // Find common suffix (don't overlap with prefix)
  let suffixLen = 0;
  while (suffixLen < currentStr.length - prefixLen && suffixLen < previousStr.length - prefixLen &&
         currentStr[currentStr.length - 1 - suffixLen] === previousStr[previousStr.length - 1 - suffixLen]) suffixLen++;
  return {
    added: currentStr.slice(prefixLen, currentStr.length - suffixLen).slice(0, 40),
    removed: previousStr.slice(prefixLen, previousStr.length - suffixLen).slice(0, 40)
  };
};

const calculateDiff = (content: string | null, previousContent: string | null) => {
  const currentLength = content?.length ?? 0;
  const previousLength = previousContent?.length ?? 0;
  if (previousContent === null) {
    return { added: currentLength, removed: 0 };
  }
  const diff = currentLength - previousLength;
  return { added: Math.max(0, diff), removed: Math.max(0, -diff) };
};

const SONG_TYPE = { label: 'song', className: 'text-cyan-400' };

const LengthDelta = ({version}: {version: ChangelogVersion}) => {
  const { added, removed } = calculateDiff(version.content, version.previousContent);
  if (added > 0) return <span className="text-green-500">+{added}</span>;
  if (removed > 0) return <span className="text-red-400">−{removed}</span>;
  return version.previousContent !== null ? <span className="text-gray-400">±0</span> : null;
};

const SongChangelogItem = ({version, compact = false, showType = false, isCurrent = false, isViewing = false}: {version: ChangelogVersion; compact?: boolean; showType?: boolean; isCurrent?: boolean; isViewing?: boolean}) => {
  const changedParts = getChangedText(version.content, version.previousContent);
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
