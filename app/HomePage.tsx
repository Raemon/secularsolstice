'use client';
import { useMemo, useState } from 'react';
import { marked } from 'marked';
import RecentSongs from './RecentSongs';
import RecentPrograms from './RecentPrograms';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import CreateSongButton from './components/CreateSongButton';
import NewProgramButton from './programs/programBrowser/components/NewProgramButton';
import { GlobeBanner, isSolsticeSeason, useSolsticeEvents, type GlobeDataSource, type SolsticeEvent } from './solstice-banner';
import UpcomingSolsticeEvents from './UpcomingSolsticeEvents';
import Tooltip from './components/Tooltip';
import { toProgramsWithLocations } from '@/lib/programLocations';
import type { Song } from './songs/types';
import type { Program } from './programs/types';

type HomePageProps = {
  initialSongs?: Song[];
  initialPrograms?: Program[];
  initialSolsticeEvents: SolsticeEvent[] | null;
  homeContent?: string;
  aboutContent?: string;
};

const newButtonClass = 'text-xs leading-tight px-3 py-2 md:py-1.5 border border-white/25 rounded-md text-gray-200 hover:text-white hover:border-white/50 whitespace-nowrap';

const HomePage = ({ initialSongs, initialPrograms, initialSolsticeEvents, homeContent = '', aboutContent = '' }: HomePageProps) => {
  const [inSolsticeSeason] = useState(() => isSolsticeSeason());
  const [globeDataSource, setGlobeDataSource] = useState<GlobeDataSource>(inSolsticeSeason ? 'lesswrong-events' : 'programs');
  const router = useRouter();

  const { events: solsticeEvents, loading: solsticeEventsLoading } = useSolsticeEvents(initialSolsticeEvents);
  const programLocations = useMemo(() => toProgramsWithLocations(initialPrograms ?? []), [initialPrograms]);

  return (
    <>
    <div className="bg-black fixed left-0 top-0 h-[100vh] w-full z-[-3]"/>
    <GlobeBanner layout="hero" dataSource={globeDataSource} events={solsticeEvents} programs={programLocations} />
    <div className="max-lg:flex max-lg:flex-col">
      <div className="max-lg:hidden z-[0] flex flex-col items-center px-5 pt-0 pb-2 sm:p-10 xl:p-0 lg:w-[50vw]">
        <div className="max-w-xl pt-4 lg:pt-12 mx-auto ">
          <style>
            {`
            .markdown-content h1 {
              margin-top: 0;
              margin-bottom: 70px;
              font-size: 3.5em;
              font-variant: small-caps;
              letter-spacing: 0.025em;
            }
            .markdown-content hr {
              margin-top: 75px;
              margin-bottom: 65px;
              width: 100px;
              opacity: 0.5;
            }
            // .markdown-content p {
              
            // }
            @media (max-width: 1200px) {
              .markdown-content h1 {
                font-size: 2em;
              }
              .markdown-content p {
                font-size: 1em;
              }
            }
            `}
          </style>
          <div 
            className="markdown-content home-markdown lg:pb-[30px]"
            dangerouslySetInnerHTML={{ __html: marked.parse(homeContent, { breaks: true }) as string }}
          />
        </div>
      </div>
      <div className="max-lg:contents bg-black w-full h-full z-[10] relative mt-10 lg:mt-20">
        <img 
          src="https://legacy.secularsolstice.com/wp-content/uploads/2013/08/folkatorium2.png" 
          alt="Solstice Folkatorium" 
          className="max-lg:order-4 w-full z-[3] relative my-10 lg:my-20 mx-auto lg:pl-12" 
        />
        <div className="max-lg:contents z-[0] flex flex-col lg:flex-row px-5 py-6 sm:p-10 xl:p-0 lg:w-full justify-between mx-auto">
          <div 
            className="max-lg:order-3 markdown-content home-markdown px-5 sm:px-10 lg:px-0 mt-[30px] w-full max-w-xl mx-auto"
            dangerouslySetInnerHTML={{ __html: marked.parse(aboutContent, { breaks: true }) as string }}
          />
          <div className="max-lg:order-2 w-full max-w-xl flex flex-col gap-6 lg:pb-12 pt-4 lg:pt-8 lg:mt-[30px] mx-auto min-w-0">
            {inSolsticeSeason && <div>
              <div className="flex items-center justify-between gap-3 mb-3 px-3 sm:px-4">
                <h2 className="font-georgia text-white text-3xl min-w-0">Upcoming Solstice Events</h2>
                <Tooltip
                  placement="bottom-end"
                  maxWidth={260}
                  content="Create an event on LessWrong. To appear here, include “Solstice” in the title and set a physical location (may take up to an hour)."
                >
                  <a
                    href="https://www.lesswrong.com/newPost?eventForm=true&SOLSTICE=true"
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Create a solstice event on LessWrong (opens in new tab)"
                    className={newButtonClass}
                  >
                    + New
                  </a>
                </Tooltip>
              </div>
              <UpcomingSolsticeEvents events={solsticeEvents} loading={solsticeEventsLoading} />
            </div>}
            <div>
              <div className="flex items-center justify-between gap-3 mb-3 px-3 sm:px-4">
                <Link href="/songs" className="font-georgia text-white hover:text-white/80 text-3xl">Songs/Speeches</Link>
                <CreateSongButton
                  buttonText="+ New"
                  buttonClassName={newButtonClass}
                  defaultTags={['song']}
                  onSongCreated={(data) => { if (data?.song?.id) router.push(`/songs/${data.song.id}`); }}
                />
              </div>
              <RecentSongs initialSongs={initialSongs} />
            </div>
            <div>
              <div className="flex items-center justify-between gap-3 mb-3 px-3 sm:px-4">
                <Link href="/programs" className="font-georgia text-white hover:text-white/80 text-3xl">Programs</Link>
                <NewProgramButton buttonText="+ New" className={newButtonClass} />
              </div>
              <RecentPrograms initialPrograms={initialPrograms} />
            </div>
            {/* Globe data source toggle (for testing) */}
          </div>
        </div>
      </div>
    </div>
    <GlobeBanner layout="sidebar" dataSource={globeDataSource} events={solsticeEvents} programs={programLocations} />
    <div className="hidden min-[1100px]:block fixed bottom-2 right-0 w-[50vw] z-[1] text-center text-gray-400">
      <button onClick={() => setGlobeDataSource('programs')} className={`${globeDataSource === 'programs' ? 'underline' : 'opacity-75'} text-2xs tracking-wider mr-3`}>PROGRAMS</button>
      <button onClick={() => setGlobeDataSource('lesswrong-events')} className={`${globeDataSource === 'lesswrong-events' ? 'underline' : 'opacity-75'} text-2xs tracking-wider`}>EVENTS</button>
    </div>
  </>
  );
};

export default HomePage;