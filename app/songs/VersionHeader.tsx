import type { SongVersion } from './types';
import Tooltip from '../components/Tooltip';
import Link from 'next/link';
import { sectionHeadingClass } from './sectionHeadingClass';
import FilenameLabel from './FilenameLabel';

export const VersionDate = ({version, className = '', placement = 'top-start'}: {version: SongVersion; className?: string; placement?: 'top-start' | 'bottom-end'}) => {
  const createdDate = new Date(version?.createdAt || '');
  return (
    <div className={`text-2xs text-gray-400 tabular-nums ${className}`}>
      <Tooltip placement={placement} content={<div>Version last edited on {createdDate.toLocaleString()}<br/> by {version.createdBy ? version.createdBy : ''}</div>}>
        <span>{createdDate.toLocaleDateString()}</span>
      </Tooltip>
    </div>
  );
};

const VersionHeader = ({songTitle, version, showTitle = false, hideDate = false}: {
  songTitle?: string;
  version: SongVersion;
  showTitle?: boolean;
  hideDate?: boolean;
}) => {
  return (
    <div className="flex items-baseline gap-3">
      {showTitle && songTitle && <h1 className="text-2xl font-georgia">{songTitle}</h1>}
      {version.label && <h1 className={`${sectionHeadingClass} min-w-0 break-words hover:underline`}><Link href={`/songs/${version.songId}/${version.id}`}><FilenameLabel label={version.label} /></Link></h1>}
      {!hideDate && <VersionDate version={version} />}
    </div>
  );
};

export default VersionHeader;
