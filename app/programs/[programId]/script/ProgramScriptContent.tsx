'use client';
import CaretDown from '@/app/components/CaretDown';
import React, { useState } from 'react';
import Link from 'next/link';
import VersionContent, { getAudioLinkUrl } from '@/app/songs/VersionContent';
import AudioLink from '@/app/songs/AudioLink';
import ScriptFilterMenu from './ScriptFilterMenu';
import { TableOfContents } from './TableOfContents';
import type { SongVersion } from '@/app/songs/types';
import ProgramViews from '../../programBrowser/ProgramViews';
import { useStickyTocScroll } from './useStickyTocScroll';

type Program = {
  id: string;
  title: string;
  elementIds: string[];
  programIds: string[];
  isSubprogram: boolean;
};

type ScriptSongVersion = SongVersion & {
  songTitle: string;
  tags?: string[];
};

type Entry = 
  | { type: 'program'; program: Program; level: number }
  | { type: 'programHeading'; program: Program; level: number }
  | { type: 'version'; version: ScriptSongVersion; level: number };

type ProgramScriptContentProps = {
  programId: string;
  contentEntries: Entry[];
  tocEntries: Entry[];
};

const ProgramScriptContent = ({ programId, contentEntries, tocEntries }: ProgramScriptContentProps) => {
  const programEntry = contentEntries.find(e => e.type === 'program');
  const programTitle = programEntry?.program.title ?? '';
  const [showSongs, setShowSongs] = useState(true);
  const [showSpeeches, setShowSpeeches] = useState(true);
  const [showActivities, setShowActivities] = useState(true);
  const [isMobileTocOpen, setIsMobileTocOpen] = useState(false);
  const tocRef = useStickyTocScroll();

  const getVersionCategory = (version: ScriptSongVersion): 'song' | 'speech' | 'activity' => {
    const tags = version.tags || [];
    if (tags.includes('speech')) return 'speech';
    if (tags.includes('activity')) return 'activity';
    return 'song';
  };

  const shouldShowVersion = (version: ScriptSongVersion): boolean => {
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

  const filteredContentEntries = filterEntries(contentEntries);
  const filteredTocEntries = filterEntries(tocEntries);

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: `
        @media screen and (min-width: 1024px) {
          .script-toc {
            position: fixed;
            left: 0;
            top: var(--toc-top, 50px);
            max-height: calc(100vh - var(--toc-top, 50px) - 4rem);
            margin: 2rem 0;
            padding-top: 0;
            padding-bottom: 0;
            overflow-y: auto;
            direction: rtl;
            scrollbar-width: thin;
            scrollbar-color: transparent transparent;
            transition: scrollbar-color 0.3s;
          }
          .script-toc.is-scrolling {
            scrollbar-color: rgba(156, 163, 175, 0.5) transparent;
          }
          .script-toc > * {
            direction: ltr;
          }
        }
        @media print {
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
      <div ref={tocRef} className="w-full lg:w-auto lg:max-w-lg px-4 pt-4 pb-0 sm:px-8 lg:p-8 script-toc print-toc-container">
        <div className="print:hidden mb-4">
          <ProgramViews
            programId={programId}
            currentView="script"
            trailingControls={<ScriptFilterMenu options={[
              { label: 'Songs', checked: showSongs, onChange: setShowSongs },
              { label: 'Speeches', checked: showSpeeches, onChange: setShowSpeeches },
              { label: 'Activities', checked: showActivities, onChange: setShowActivities },
            ]} />}
          />
        </div>
        <button
          onClick={() => setIsMobileTocOpen(!isMobileTocOpen)}
          aria-expanded={isMobileTocOpen}
          className="lg:hidden print:hidden w-full flex items-center justify-between py-3 border-y border-white/15 text-gray-300"
        >
          <span className="font-georgia text-lg">Contents</span>
          <CaretDown className={isMobileTocOpen ? 'rotate-180' : ''} />
        </button>
        <div className={`font-georgia ${isMobileTocOpen ? '' : 'hidden'} lg:block print:block`}>
          {filteredTocEntries.length > 0 && (
            <TableOfContents entries={filteredTocEntries} programId={programId} />
          )}
        </div>
      </div>
      <div className="w-full min-w-0 lg:max-w-2xl px-4 py-6 sm:p-8 font-georgia print-content-container flex flex-col gap-8">
        {filteredContentEntries.map((entry) => {
          if (entry.type === 'program') {
            return (
              <h1
                key={`program-${entry.program.id}`}
                className="text-4xl sm:text-5xl my-4 sm:my-8 print-top-level-program-title text-center text-balance"
                id={`program-${entry.program.id}`}
              >
                <Link href={`/programs/${entry.program.id}`} className="hover:underline">
                  {entry.program.title}
                </Link>
              </h1>
            );
          }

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
            const audioLinkUrl = getAudioLinkUrl(version);

            return (
              <div 
                key={`song-${version.id}`} 
                className="mb-8 print-song-container sm:ml-4 min-w-0" 
                id={`song-${version.id}`}
              >
                <div className="print-song-content">
                  <div className="flex items-center justify-between gap-4 mb-4">
                    <h3 className="text-2xl sm:text-3xl group min-w-0">
                      <Link href={`/programs/${programId}/${version.id}`} className="flex items-center gap-2">
                        {version.songTitle} <span className="opacity-0 group-hover:opacity-100 ml-2 text-gray-400 print:hidden">
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 16 16" fill="currentColor">
                            <path d="M13.586 3.586a2 2 0 112.828 2.828l-.793.793-2.828-2.828.793-.793zM11.379 5.793L3 14.172V17h2.828l8.38-8.379-2.83-2.828z" />
                          </svg>
                        </span>
                      </Link>
                    </h3>
                    {audioLinkUrl && <div className="shrink-0 print:hidden"><AudioLink url={audioLinkUrl} showLabel labelText="Audio" /></div>}
                  </div>
                  <VersionContent version={version} print={true} hideAudioLink />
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
