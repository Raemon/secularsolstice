'use client';

import React from 'react';
import { useRouter } from 'next/navigation';

import type { Entry } from './scriptEntries';

type TableOfContentsProps = {
  entries: Entry[];
  onNavigate?: () => void;
  // 'centered': the inline desktop TOC, centered as a block with centered section titles.
  // 'sidebar': the fixed desktop sidebar, at 0.8x the normal text size.
  variant?: 'default' | 'centered' | 'sidebar';
};

export const TableOfContents = ({ entries, onNavigate, variant = 'default' }: TableOfContentsProps) => {
  const router = useRouter();

  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>, targetId: string, itemType: 'program' | 'song') => {
    e.preventDefault();
    onNavigate?.();

    // Update URL with query param
    const url = new URL(window.location.href);
    url.searchParams.set('scrollTo', targetId);
    url.searchParams.set('type', itemType);
    router.push(url.pathname + url.search, { scroll: false });
    
    // Scroll to the element
    const element = document.getElementById(`${itemType}-${targetId}`);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  // The sidebar scales type and heading spacing together, so its rhythm matches the full-size TOC.
  const headingSize = variant === 'sidebar' ? 'pt-3 mt-3 text-2xl' : 'pt-4 mt-4 text-2xl lg:text-3xl print:text-3xl';
  const songSize = variant === 'sidebar' ? 'text-[0.9rem]' : 'text-lg';

  return (
    <div className="mb-8">
      <div className={`${variant === 'centered' ? 'w-fit max-w-full mx-auto' : ''} space-y-1 [&>a:first-child]:mt-0 [&>a:first-child]:pt-0`}>
        {entries.map((entry) => (
          <React.Fragment key={`toc-${entry.type === 'version' ? entry.version.id : entry.program.id}`}>
            {(entry.type === 'program' || entry.type === 'programHeading') && (
              <a 
                href={`#program-${entry.program.id}`}
                onClick={(e) => handleClick(e, entry.program.id, 'program')}
                className={`block mb-1 leading-tight ${headingSize} ${variant === 'centered' ? 'text-center' : ''} hover:underline cursor-pointer`}
              >
                {entry.program.title}
              </a>
            )}
            {entry.type === 'version' && (
              <a 
                href={`#song-${entry.version.id}`}
                onClick={(e) => handleClick(e, entry.version.id, 'song')}
                className={`block py-1 lg:py-0.5 hover:underline ${songSize} leading-[1.4] cursor-pointer ${entry.version.tags?.includes('speech') ? 'italic' : ''}`}
              >
                {entry.version.songTitle}
              </a>
            )}
          </React.Fragment>
        ))}
      </div>
    </div>
  );
};
