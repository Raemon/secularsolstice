import type { SongVersion } from './types';
import Tooltip from '../components/Tooltip';
import Link from 'next/link';
import { sectionHeadingClass } from './sectionHeadingClass';

const VersionHeader = ({songTitle, version, showTitle = false}: {
  songTitle?: string;
  version: SongVersion;
  showTitle?: boolean;
}) => {
  const createdDate = new Date(version?.createdAt || '');
  return (
    <div className="flex items-baseline gap-3">
      {showTitle && songTitle && <h1 className="text-2xl font-georgia">{songTitle}</h1>}
      {version.label && <h1 className={`${sectionHeadingClass} min-w-0 break-words hover:underline`}><Link href={`/songs/${version.songId}/${version.id}`}>{version.label}</Link></h1>}
      <div className="text-2xs text-gray-400 tabular-nums">
        <Tooltip content={<div>Version last edited on {createdDate.toLocaleString()}<br/> by {version.createdBy ? version.createdBy : ''}</div>}>
          <span>{createdDate.toLocaleDateString()}</span>
        </Tooltip>
      </div>
    </div>
  );
};

export default VersionHeader;
