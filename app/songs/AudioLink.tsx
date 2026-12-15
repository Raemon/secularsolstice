import type { ReactNode } from 'react';
import Tooltip from '../components/Tooltip';
import { ALL_SUPPORTED_EXTENSIONS } from '@/lib/fileExtensions';

const DOWNLOADABLE_EXTENSIONS = new Set([...ALL_SUPPORTED_EXTENSIONS, 'zip']);

// A URL whose path ends in a file extension downloads (or opens) that file; anything else is a web page.
const isDownloadableFileUrl = (url: string) => {
  const path = url.split(/[?#]/)[0];
  const extension = path.slice(path.lastIndexOf('.') + 1).toLowerCase();
  return DOWNLOADABLE_EXTENSIONS.has(extension);
};

// Audio URLs are typed in by hand and sometimes lack a scheme, which a browser would resolve as a relative path
const withScheme = (url: string) => (/^([a-z][a-z0-9+.-]*:|\/)/i.test(url) ? url : `https://${url}`);

const Icon = ({children}: {children: ReactNode}) => (
  <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" className="shrink-0" aria-hidden="true">
    {children}
  </svg>
);

const linkIcon = (
  <Icon>
    <path d="M10 14a4.5 4.5 0 0 0 6.36 0l3.2-3.2a4.5 4.5 0 0 0-6.36-6.36L12 5.64" />
    <path d="M14 10a4.5 4.5 0 0 0-6.36 0l-3.2 3.2a4.5 4.5 0 0 0 6.36 6.36L12 18.36" />
  </Icon>
);

const downloadIcon = (
  <Icon>
    <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />
  </Icon>
);

// Link to a version's audio when it can't be played inline: a download icon for files, a link icon for pages.
// Icon-only for a toolbar; with showLabel it stands on its own as a text link, optionally with a shorter labelText.
const AudioLink = ({url, showLabel = false, labelText}: {url: string; showLabel?: boolean; labelText?: string}) => {
  const isDownload = isDownloadableFileUrl(url);
  const label = isDownload ? 'Download audio file' : 'Open audio link';
  const icon = isDownload ? downloadIcon : linkIcon;
  const linkProps = { href: withScheme(url), target: '_blank', rel: 'noreferrer' };

  if (showLabel) {
    return (
      <a {...linkProps} aria-label={labelText ? label : undefined} className="inline-flex items-center gap-1.5 font-sans text-xs text-blue-400 hover:text-blue-300 print:hidden">
        {icon}
        {labelText ?? label}
      </a>
    );
  }

  return (
    <Tooltip content={<span className="whitespace-nowrap text-xs">{label}</span>} placement="bottom-end" noMargin={false} inlineBlock>
      <a
        {...linkProps}
        aria-label={label}
        className="flex h-7 w-7 items-center justify-center rounded-full text-gray-400 hover:bg-white/10 hover:text-gray-100"
      >
        {icon}
      </a>
    </Tooltip>
  );
};

export default AudioLink;
