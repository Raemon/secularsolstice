import { SongVersion } from './types';
import { headerIconButtonClasses } from './headerActionClasses';
import { GithubIcon } from './HeaderActionIcons';
import Tooltip from '../components/Tooltip';

const GithubIOLink = ({songTitle, tags = [], version, previousVersions = []}: {songTitle: string; tags?: string[]; version: SongVersion; previousVersions?: SongVersion[]}) => {
  const slug = songTitle ? encodeURIComponent(songTitle.trim().replace(/\s+/g, '_')) : null;
  const hasSecularImport = previousVersions.some((v) => v.createdBy === 'secularsolstice-import') || version.createdBy === 'secularsolstice-import';
  if (!slug || !hasSecularImport) {
    return null;
  }
  const isSpeech = tags.includes('speech');
  const url = isSpeech ? `https://secularsolstice.github.io/speeches/gen/${slug}.html` : `https://secularsolstice.github.io/songs/${slug}/gen`;
  return (
    <Tooltip content="SecularSolstice.github.io" placement="bottom" noMargin={false} wrapperClassName="flex">
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="SecularSolstice.github.io"
        className={headerIconButtonClasses}
      >
        <GithubIcon />
      </a>
    </Tooltip>
  );
};

export default GithubIOLink;

