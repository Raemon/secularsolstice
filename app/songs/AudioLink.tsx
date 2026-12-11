import Tooltip from '../components/Tooltip';
import { ALL_SUPPORTED_EXTENSIONS } from './types';

const DOWNLOADABLE_EXTENSIONS = new Set([...ALL_SUPPORTED_EXTENSIONS, 'zip']);

// A URL whose path ends in a file extension downloads (or opens) that file; anything else is a web page.
const isDownloadableFileUrl = (url: string) => {
  const path = url.split(/[?#]/)[0];
  const extension = path.slice(path.lastIndexOf('.') + 1).toLowerCase();
  return DOWNLOADABLE_EXTENSIONS.has(extension);
};

const LinkIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden="true">
    <path d="M8.5 11.5a3.5 3.5 0 0 0 4.95 0l3-3a3.5 3.5 0 0 0-4.95-4.95l-1 1" />
    <path d="M11.5 8.5a3.5 3.5 0 0 0-4.95 0l-3 3a3.5 3.5 0 0 0 4.95 4.95l1-1" />
  </svg>
);

const DownloadIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" aria-hidden="true">
    <path d="M10 3v9.5" />
    <path d="M6 9l4 4 4-4" />
    <path d="M3.5 14v1.5a1.5 1.5 0 0 0 1.5 1.5h10a1.5 1.5 0 0 0 1.5-1.5V14" />
  </svg>
);

// Icon link to a version's audio when it can't be played inline: a download icon for files, a link icon for pages.
const AudioLink = ({url}: {url: string}) => {
  const isDownload = isDownloadableFileUrl(url);
  const label = isDownload ? 'Download audio file' : 'Open audio link';
  return (
    <Tooltip content={label} placement="bottom-end" noMargin={false}>
      <a
        href={url}
        target="_blank"
        rel="noreferrer"
        aria-label={label}
        className="flex h-7 w-7 items-center justify-center rounded-full text-gray-400 hover:bg-white/10 hover:text-gray-100 print:hidden"
      >
        {isDownload ? <DownloadIcon /> : <LinkIcon />}
      </a>
    </Tooltip>
  );
};

export default AudioLink;
