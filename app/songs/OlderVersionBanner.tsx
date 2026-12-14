'use client';

import Link from 'next/link';
import type { CurrentVersionSummary } from '@/lib/songsRepository';
import type { SongVersion } from './types';
import Tooltip from '../components/Tooltip';
import { formatRelativeTimestamp } from '@/lib/dateUtils';

const OlderVersionBanner = ({version, currentVersion, songId, isRestoring, needsSignIn, onRestore}: {
  version: SongVersion;
  currentVersion: CurrentVersionSummary;
  songId: string;
  isRestoring: boolean;
  needsSignIn: boolean;
  onRestore: () => void;
}) => (
  <div role="status" className="mb-6 flex flex-wrap items-center gap-x-4 gap-y-2 border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-sm text-amber-100">
    <span className="min-w-0 flex-1">
      You&apos;re viewing an older version of <span className="font-mono">{version.label}</span>
      {' '}from {new Date(version.createdAt).toLocaleDateString()}{version.createdBy ? ` by ${version.createdBy}` : ''}.
      {' '}The current version is from {formatRelativeTimestamp(currentVersion.createdAt)} ago{currentVersion.createdBy ? ` by ${currentVersion.createdBy}` : ''}.
    </span>
    <span className="flex items-center gap-3 shrink-0 text-xs">
      <Link href={`/changelog/${version.id}/${currentVersion.id}`} className="text-amber-200 hover:text-white underline">Compare with current</Link>
      <Link href={`/songs/${songId}/${currentVersion.id}`} className="text-amber-200 hover:text-white underline">View current</Link>
      <Tooltip
        content={needsSignIn ? 'Log in to restore' : 'Saves a copy of this version as the newest one. Nothing is deleted: the current version stays in History.'}
        placement="bottom-end"
        noMargin={false}
        wrapperClassName="flex"
      >
        <button
          type="button"
          onClick={onRestore}
          disabled={isRestoring}
          className="px-2 py-1 border border-amber-300/60 text-amber-50 hover:bg-amber-300/20 disabled:opacity-50 disabled:cursor-wait"
        >
          {isRestoring ? 'Restoring…' : 'Restore this version'}
        </button>
      </Tooltip>
    </span>
  </div>
);

export default OlderVersionBanner;
