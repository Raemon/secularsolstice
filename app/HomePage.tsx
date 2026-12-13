'use client';
import { useState } from 'react';
import { marked } from 'marked';
import RecentSongs from './RecentSongs';
import RecentPrograms from './RecentPrograms';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import CreateSongButton from './components/CreateSongButton';
import NewProgramButton from './programs/programBrowser/components/NewProgramButton';
import { GlobeBanner, type GlobeDataSource } from './solstice-banner';
import useIsMobile from './hooks/useIsMobile';
import type { Song } from './songs/types';
import type { Program } from './programs/types';

type HomePageProps = {
  initialSongs?: Song[];
  initialPrograms?: Program[];
  homeContent?: string;
  aboutContent?: string;
};

const newButtonClass = 'text-sm leading-tight px-3 py-2 md:py-1.5 border border-gray-600 rounded-md text-gray-300 hover:text-white hover:border-gray-400 whitespace-nowrap';

const HomePage = ({ initialSongs, initialPrograms, homeContent = '', aboutContent = '' }: HomePageProps) => {
  const isMobile = useIsMobile();
  const [globeDataSource, setGlobeDataSource] = useState<GlobeDataSource>('programs');
  const router = useRouter();

  return (
    <>
    <div className="md:bg-black fixed left-0 top-0 h-[100vh] w-full z-[-3]"/>
    <div className="max-lg:flex max-lg:flex-col">
      <div className="max-lg:order-1 z-[0] flex flex-col items-center px-5 pt-0 pb-2 sm:p-10 xl:p-0 lg:w-[50vw]">
        <div className="max-w-xl pt-4 lg:pt-12 mx-auto ">
          <style>
            {`
            .markdown-content h1 {
              margin-top: 0;
              margin-bottom: 50px;
              font-size: 4em;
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
                font-size: 2.2em;
              }
              .markdown-content p {
                font-size: 1em;
              }
            }
            @media (max-width: 1023px) {
              .home-intro h1 {
                display: none;
              }
              .home-intro {
                font-size: 16px;
                line-height: 1.35;
              }
              .home-intro p {
                margin-top: 0.5em;
                margin-bottom: 0.5em;
              }
            }
            `}
          </style>
          <div 
            className="markdown-content home-intro lg:pb-[30px]"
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
            className="max-lg:order-3 markdown-content px-5 sm:px-10 lg:px-0 mt-[30px] w-full max-w-xl mx-auto"
            dangerouslySetInnerHTML={{ __html: marked.parse(aboutContent, { breaks: true }) as string }}
          />
          <div className="max-lg:order-2 w-full max-w-xl flex flex-col gap-6 lg:pb-12 pt-4 lg:pt-8 lg:mt-[30px] mx-auto min-w-0">
            <div>
              <div className="flex items-center justify-between gap-3 mb-2 pb-2 px-3">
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
              <div className="flex items-center justify-between gap-3 mb-2 pb-2 px-3">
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
    {!isMobile && <GlobeBanner dataSource={globeDataSource} />}
    <div className="hidden lg:block fixed bottom-2 right-0 w-[50vw] z-[1] text-center text-gray-600">
      <button onClick={() => setGlobeDataSource('programs')} className={`${globeDataSource === 'programs' ? 'underline' : 'opacity-50'} text-[10px] mr-2`}>PROGRAMS</button>
      <button onClick={() => setGlobeDataSource('lesswrong-events')} className={`${globeDataSource === 'lesswrong-events' ? 'underline' : 'opacity-70'} text-[10px]`}>EVENTS</button>
    </div>
  </>
  );
};

export default HomePage;