'use client';
import CaretDown from '@/app/components/CaretDown';
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import VersionContent from '@/app/songs/VersionContent';
import ScriptFilterMenu from './ScriptFilterMenu';
import { ProgramViewActions } from '../ProgramViews';
import { TableOfContents } from './TableOfContents';
import type { FullVersion } from '../../ProgramDataProvider';
import type { Entry } from './scriptEntries';
import { useStickyTocScroll } from './useStickyTocScroll';

type ProgramScriptContentProps = {
  programId: string;
  entries: Entry[];
};

const ProgramScriptContent = ({ programId, entries }: ProgramScriptContentProps) => {
  const programEntry = entries.find(e => e.type === 'program');
  const programTitle = programEntry?.program.title ?? '';
  const [showSongs, setShowSongs] = useState(true);
  const [showSpeeches, setShowSpeeches] = useState(true);
  const [showActivities, setShowActivities] = useState(true);
  const [isMobileTocOpen, setIsMobileTocOpen] = useState(false);
  const tocRef = useStickyTocScroll();
  const mobileTocRef = useRef<HTMLDivElement>(null);
  const [isPastInlineToc, setIsPastInlineToc] = useState(false);

  // The desktop sidebar only appears once the contents under the title have scrolled out of view.
  const inlineTocRef = useCallback((inlineToc: HTMLDivElement | null) => {
    if (!inlineToc) return;
    const observer = new IntersectionObserver(([entry]) => {
      setIsPastInlineToc(!entry.isIntersecting && entry.boundingClientRect.bottom < 0);
    });
    observer.observe(inlineToc);
    return () => {
      observer.disconnect();
      setIsPastInlineToc(false);
    };
  }, []);

  useEffect(() => {
    if (!isMobileTocOpen) return;
    const closeOnOutsideTap = (e: PointerEvent) => {
      if (!mobileTocRef.current?.contains(e.target as Node)) setIsMobileTocOpen(false);
    };
    const closeOnEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsMobileTocOpen(false);
    };
    document.addEventListener('pointerdown', closeOnOutsideTap);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideTap);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [isMobileTocOpen]);

  const getVersionCategory = (version: FullVersion): 'song' | 'speech' | 'activity' => {
    const tags = version.tags || [];
    if (tags.includes('speech')) return 'speech';
    if (tags.includes('activity')) return 'activity';
    return 'song';
  };

  const shouldShowVersion = (version: FullVersion): boolean => {
    const category = getVersionCategory(version);
    if (category === 'song') return showSongs;
    if (category === 'speech') return showSpeeches;
    if (category === 'activity') return showActivities;
    return true;
  };

  const filterEntries = (entries: Entry[]) => entries.filter(entry => {
    if (entry.type === 'version') {
      return shouldShowVersion(entry.version);
    }
    return true;
  });

  const filteredEntries = filterEntries(entries);
  const tocEntries = filteredEntries.filter(entry => entry.type !== 'program');

  const inlineToc = tocEntries.length > 0 && (
    <>
      <div ref={mobileTocRef} className="lg:hidden print:!hidden sticky top-0 z-20 -mx-4 sm:-mx-8 px-4 sm:px-8 bg-[#11101b]">
        <button
          onClick={() => setIsMobileTocOpen(!isMobileTocOpen)}
          aria-expanded={isMobileTocOpen}
          aria-controls="mobile-toc-list"
          className="w-full flex items-center justify-between py-3 border-y border-white/15 text-gray-300"
        >
          <span className="font-georgia text-lg">Table of Contents</span>
          <CaretDown className={`transition-transform duration-300 ${isMobileTocOpen ? 'rotate-180' : ''}`} />
        </button>
        <div
          id="mobile-toc-list"
          inert={!isMobileTocOpen}
          className={`absolute inset-x-0 top-full grid transition-[grid-template-rows] duration-300 ease-out bg-[#11101b] ${isMobileTocOpen ? 'grid-rows-[1fr] border-b border-white/15 shadow-lg shadow-black/50' : 'grid-rows-[0fr]'}`}
        >
          <div className="min-h-0 overflow-hidden">
            <div className="max-h-[70vh] overflow-y-auto overscroll-contain px-4 sm:px-8 pt-4 font-georgia">
              <TableOfContents entries={filteredEntries} onNavigate={() => setIsMobileTocOpen(false)} />
            </div>
          </div>
        </div>
      </div>
      <div ref={inlineTocRef} className="hidden lg:block print:block font-georgia border-y border-white/15 pt-6 print:border-0 print-toc-container">
        <TableOfContents entries={tocEntries} variant="centered" />
      </div>
    </>
  );

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: `
        @media screen and (min-width: 1024px) {
          .script-toc {
            position: fixed;
            left: 0;
            top: var(--toc-top);
            max-height: calc(100vh - var(--toc-top) - 3rem);
            margin: 1rem 0 2rem;
            padding-top: 0;
            padding-bottom: 0;
            overflow-y: auto;
            direction: rtl;
            scrollbar-width: thin;
            scrollbar-color: transparent transparent;
            transition: scrollbar-color 0.3s, opacity 0.5s;
          }
          .script-toc.is-scrolling {
            scrollbar-color: rgba(156, 163, 175, 0.5) transparent;
          }
          .script-toc > * {
            direction: ltr;
          }
        }
        @media print {
          .script-song-body {
            overflow: visible;
          }
          @page {
            size: 8.5in 11in;
            margin: 0;
          }
          body {
            padding: 1in;
          }
          .print-title-page {
            min-height: calc(11in - 2in);
            display: flex;
            align-items: center;
            justify-content: center;
            break-after: page;
            page-break-after: always;
            margin: 0 !important;
            padding: 0;
          }
          .print-toc-container {
            position: static !important;
            max-width: none !important;
            width: 100% !important;
            top: auto !important;
            left: auto !important;
            padding: 0 !important;
            margin-bottom: 0 !important;
            break-after: page;
            page-break-after: always;
          }
          .print-content-container {
            max-width: none !important;
            width: 100% !important;
            padding: 0 !important;
            display: block !important;
            gap: 0 !important;
          }
          .print-content-container > * {
            display: block;
          }
          .print-top-level-program-title {
            display: none !important;
          }
          .print-subprogram-title {
            min-height: calc(11in - 2in);
            display: flex;
            align-items: center;
            justify-content: center;
            break-after: page;
            page-break-after: always;
            margin: 0 !important;
            padding-top: .75in
          }
          .print-song-container {
            break-before: page;
            page-break-before: always;
            break-after: page;
            page-break-after: always;
            min-height: calc(11in - 2in);
            display: flex;
            flex-direction: column;
            margin: 0 !important;
            padding-top: .75in
          }
          .print-song-content {
            flex-shrink: 0;
          }
          .print-song-spacer {
            flex-grow: 1;
            flex-shrink: 1;
            min-height: 0;
          }
        }
      `}} />
      <div className="hidden print:block print-title-page font-georgia">
        <h1 className="text-5xl font-semibold text-center">{programTitle}</h1>
      </div>
      <ProgramViewActions>
        <ScriptFilterMenu options={[
          { label: 'Songs', checked: showSongs, onChange: setShowSongs },
          { label: 'Speeches', checked: showSpeeches, onChange: setShowSpeeches },
          { label: 'Activities', checked: showActivities, onChange: setShowActivities },
        ]} />
      </ProgramViewActions>
      <div
        ref={tocRef}
        inert={!isPastInlineToc}
        className={`hidden lg:block print:hidden lg:max-w-xs px-4 font-georgia script-toc ${isPastInlineToc ? 'opacity-100' : 'opacity-0'}`}
      >
        <TableOfContents entries={filteredEntries} variant="sidebar" />
      </div>
      <div className="w-full min-w-0 lg:max-w-2xl px-4 py-6 sm:p-8 font-georgia print-content-container flex flex-col gap-8 [&_[id]]:scroll-mt-16 lg:[&_[id]]:scroll-mt-4">
        {programEntry && (
          <h1
            className="text-4xl sm:text-5xl my-4 sm:my-8 print-top-level-program-title text-center text-balance"
            id={`program-${programEntry.program.id}`}
          >
            <Link href={`/programs/${programEntry.program.id}`} className="hover:underline">
              {programTitle}
            </Link>
          </h1>
        )}
        {inlineToc}
        {tocEntries.map((entry) => {

          if (entry.type === 'programHeading') {
            return (
              <h2
                key={`heading-${entry.program.id}`}
                className="text-2xl uppercase font-semibold text-center mt-8 mb-4 print-subprogram-title"
                id={`program-${entry.program.id}`}
              >
                <Link href={`/programs/${entry.program.id}`} className="hover:underline">
                  {entry.program.title}
                </Link>
              </h2>
            );
          }

          if (entry.type === 'version') {
            const { version } = entry;

            return (
              <div 
                key={`song-${version.id}`} 
                className="mb-16 print-song-container sm:ml-4 min-w-0" 
                id={`song-${version.id}`}
              >
                <div className="print-song-content">
                  <div className="mb-4">
                    <h3 className="text-2xl sm:text-3xl group min-w-0">
                      <Link href={`/programs/${programId}/${version.id}`} className="flex items-center gap-2">
                        {version.songTitle} <span className="opacity-0 group-hover:opacity-100 ml-2 text-gray-400 print:hidden">
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 16 16" fill="currentColor">
                            <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
                          </svg>
                        </span>
                      </Link>
                    </h3>
                  </div>
                  <div className="script-song-body overflow-x-auto scrollbar-hide">
                    <VersionContent version={version} print={true} />
                  </div>
                </div>
                <div className="print-song-spacer"></div>
              </div>
            );
          }
          
          return null;
        })}
      </div>
    </>
  );
};

export default ProgramScriptContent;
