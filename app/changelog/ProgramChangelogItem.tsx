'use client';

import Link from 'next/link';
import { ProgramChangelogVersion } from '@/app/hooks/useProgramChangelogProgressiveLoad';
import ChangelogRow from './ChangelogRow';

type SettingChange = { field: string; from: string; to: string };

const getSettingChanges = (version: ProgramChangelogVersion): SettingChange[] => {
  const changes: SettingChange[] = [];
  const isFirstVersion = version.previousTitle === null;
  if (isFirstVersion) {
    changes.push({ field: 'created', from: '', to: version.title || 'Untitled' });
    return changes;
  }
  if (version.title !== version.previousTitle) {
    changes.push({ field: 'title', from: version.previousTitle || '', to: version.title || '' });
  }
  if (version.elementCount !== version.previousElementCount) {
    const diff = version.elementCount - (version.previousElementCount ?? 0);
    changes.push({ field: 'elements', from: String(version.previousElementCount ?? 0), to: `${diff > 0 ? '+' : ''}${diff}` });
  }
  if (version.programCount !== version.previousProgramCount) {
    const diff = version.programCount - (version.previousProgramCount ?? 0);
    changes.push({ field: 'subprograms', from: String(version.previousProgramCount ?? 0), to: `${diff > 0 ? '+' : ''}${diff}` });
  }
  if ((version.videoUrl || '') !== (version.previousVideoUrl || '')) {
    changes.push({ field: 'video', from: version.previousVideoUrl ? 'set' : 'none', to: version.videoUrl ? 'set' : 'none' });
  }
  if ((version.printProgramForeword || '') !== (version.previousPrintProgramForeword || '')) {
    changes.push({ field: 'foreword', from: version.previousPrintProgramForeword ? 'set' : 'none', to: version.printProgramForeword ? 'set' : 'none' });
  }
  if ((version.printProgramEpitaph || '') !== (version.previousPrintProgramEpitaph || '')) {
    changes.push({ field: 'epitaph', from: version.previousPrintProgramEpitaph ? 'set' : 'none', to: version.printProgramEpitaph ? 'set' : 'none' });
  }
  if (version.isSubprogram !== version.previousIsSubprogram) {
    changes.push({ field: 'subprogram', from: String(version.previousIsSubprogram), to: String(version.isSubprogram) });
  }
  if (version.locked !== version.previousLocked) {
    changes.push({ field: 'locked', from: String(version.previousLocked), to: String(version.locked) });
  }
  if (version.archived !== version.previousArchived) {
    changes.push({ field: 'archived', from: String(version.previousArchived), to: String(version.archived) });
  }
  if (version.elementsReordered) {
    changes.push({ field: 'reordered', from: '', to: 'elements' });
  }
  if (version.programsReordered) {
    changes.push({ field: 'reordered', from: '', to: 'subprograms' });
  }
  return changes;
};

const SettingChangeBadge = ({ change }: { change: SettingChange }) => {
  if (change.field === 'created') {
    return <span className="text-blue-400 text-xs">created</span>;
  }
  if (change.field === 'updated') {
    return <span className="text-gray-400 text-xs">updated</span>;
  }
  if (change.field === 'elements' || change.field === 'subprograms') {
    const isPositive = change.to.startsWith('+');
    return (
      <span className={`text-xs ${isPositive ? 'text-green-500' : 'text-red-500'}`}>
        {change.field}: {change.to}
      </span>
    );
  }
  if (change.field === 'title') {
    return <span className="text-yellow-500 text-xs">title→{change.to.slice(0, 20)}</span>;
  }
  if (change.field === 'locked') {
    return <span className={`text-xs ${change.to === 'true' ? 'text-orange-400' : 'text-gray-400'}`}>{change.to === 'true' ? '🔒locked' : '🔓unlocked'}</span>;
  }
  if (change.field === 'archived') {
    return <span className={`text-xs ${change.to === 'true' ? 'text-red-400' : 'text-green-400'}`}>{change.to === 'true' ? 'archived' : 'unarchived'}</span>;
  }
  if (change.field === 'subprogram') {
    return <span className="text-purple-400 text-xs">{change.to === 'true' ? '→subprogram' : '→program'}</span>;
  }
  if (change.field === 'reordered') {
    return <span className="text-cyan-400 text-xs">reordered</span>;
  }
  return <span className="text-gray-400 text-xs">{change.field}: {change.from}→{change.to}</span>;
};

const PROGRAM_TYPE = { label: 'program', className: 'text-purple-400' };

const ProgramChangelogItem = ({version, compact = false, showType = false, isCurrent = false, restoreControl}: {version: ProgramChangelogVersion; compact?: boolean; showType?: boolean; isCurrent?: boolean; restoreControl?: React.ReactNode}) => {
  const changes = getSettingChanges(version);
  const isFirstVersion = version.previousTitle === null;
  // Show "updated" for versions with no detected field changes (e.g., element reordering)
  if (changes.length === 0 && !isFirstVersion) {
    changes.push({ field: 'updated', from: '', to: '' });
  }
  const shownCount = compact ? 2 : 4;
  return (
    <ChangelogRow createdAt={version.createdAt} createdBy={version.createdBy} type={showType ? PROGRAM_TYPE : undefined}>
      <Link href={`/programs/${version.programId}`} className={`text-gray-100 hover:underline truncate min-w-0 ${compact ? '' : 'text-sm'}`}>
        {version.programTitle || 'Untitled'}
      </Link>
      <div className="flex items-baseline gap-x-3 flex-wrap shrink-0 max-w-[60%]">
        {changes.slice(0, shownCount).map((change, i) => <SettingChangeBadge key={i} change={change} />)}
        {changes.length > shownCount && <span className="text-gray-400">+{changes.length - shownCount} more</span>}
      </div>
      {isCurrent && <span className="shrink-0 ml-auto text-2xs text-gray-400">current</span>}
      {restoreControl && <span className="shrink-0 ml-auto">{restoreControl}</span>}
    </ChangelogRow>
  );
};

export default ProgramChangelogItem;
