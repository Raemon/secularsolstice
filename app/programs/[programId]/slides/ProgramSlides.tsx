'use client';

import { useEffect, useMemo, useState, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import SlideViewer, { isTypingTarget } from '../../../../src/components/slides/SlideViewer';
import { generateSlidesFromHtml, versionContentToSlideHtml } from '../../../../src/components/slides/slideGenerators';
import { extractFrames } from '../../../../src/components/slides/slideUtils';
import type { Slide } from '../../../../src/components/slides/types';
import EditSlideButton from '../../../../src/components/slides/EditSlideButton';
import SlideVersionEditor from '../../../songs/SlideVersionEditor';
import { getSlideEditDisabledReason } from '../../../songs/slideEditing';
import type { SongSlideData } from '../../types';
import { walkPrograms } from '../../programTree';
import type { SongVersion } from '../../../songs/types';
import { ProgramViewActions } from '../ProgramViews';
import DownloadSlidesButton from './DownloadSlidesButton';
import { useProgram, useProgramData } from '../../ProgramDataProvider';
import useProgramFullVersions from '../../../hooks/useProgramFullVersions';
import useIsClient from '../../../hooks/useIsClient';

type ProgramSlidesProps = {
  programId: string;
};

type DeckItem = SongSlideData & { programId: string; isProgramTitle?: boolean };

/** One slide of the flattened deck: each item's slides, then a blank separator. */
type DeckSlide = {
  slide: Slide;
  item: DeckItem;
  /** Index among all deck slides belonging to item.programId. */
  positionInProgram: number;
  /** Background movie for this slide, if any. */
  movie: { url: string; playAudio: boolean } | null;
};

const LINES_PER_SLIDE = 10;

/** The frame for `position` of `count` slides, spread evenly over `frames`. */
const pickFrame = (frames: string[], position: number, count: number) =>
  frames[Math.min(Math.floor((position / Math.max(count, 1)) * frames.length), frames.length - 1)];

const ProgramSlides = ({ programId }: ProgramSlidesProps) => {
  const router = useRouter();
  const { programMap, versionMap, replaceVersionInPrograms, refreshVersions } = useProgramData();
  const selectedProgram = useProgram(programId);
  const { versionIds, fullVersions, isLoaded: isFullyLoaded, failed } = useProgramFullVersions(programId, { waitForServer: true });
  const isClient = useIsClient();
  const [currentSlide, setCurrentSlide] = useState(0);
  /** Frames per program id; [] means extraction was tried and produced nothing (not retried). */
  const [programFrames, setProgramFrames] = useState<Record<string, string[]>>({});
  const [extractingProgramId, setExtractingProgramId] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [editingSong, setEditingSong] = useState<{ version: SongVersion; programId: string; showsTitleOnly: boolean } | null>(null);

  const handleEscape = useCallback((e: KeyboardEvent) => {
    if (e.key === 'Escape' && !editingSong && !isTypingTarget(e.target)) {
      router.push(`/programs/${programId}`);
    }
  }, [router, programId, editingSong]);

  useEffect(() => {
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [handleEscape]);

  const loadedVersionsCount = versionIds.filter((id) => id in fullVersions).length;

  const items = useMemo<DeckItem[]>(() => {
    if (!selectedProgram || !isClient) return [];

    const buildSongItem = (versionId: string, programId: string): DeckItem | null => {
      const version = versionMap[versionId];
      if (!version) return null;
      const fullVersion = fullVersions[versionId];
      let slides: Slide[] = [];
      if (fullVersion) {
        try {
          const contentToProcess = fullVersion.content
            ? versionContentToSlideHtml(fullVersion.content, version.label)
            : fullVersion.renderedContent?.htmlLyricsOnly || fullVersion.renderedContent?.htmlFull || fullVersion.renderedContent?.legacy || '';
          if (contentToProcess) {
            slides = [[{ text: version.songTitle, isHeading: true, level: 1 }], ...generateSlidesFromHtml(contentToProcess, { linesPerSlide: LINES_PER_SLIDE })];
          }
        } catch (err) {
          console.error(`Failed to parse content for ${versionId}:`, err);
        }
      }
      const tags = version.tags || [];
      return {
        versionId: version.id,
        songTitle: version.songTitle,
        versionLabel: version.label,
        // Items not tagged "song" show only their title slide.
        slides: tags.includes('song') ? slides : slides.slice(0, 1),
        tags,
        slidesMovieUrl: fullVersion?.slidesMovieUrl,
        slideMovieStart: fullVersion?.slideMovieStart ?? null,
        playMovieAudio: fullVersion?.playMovieAudio ?? false,
        programId,
      };
    };

    // 'path': a subprogram shared by two siblings gets its slides under each.
    const result: DeckItem[] = [];
    for (const { program, depth } of walkPrograms(selectedProgram, programMap, 'path')) {
      if (depth > 0) {
        result.push({
          versionId: `program-${program.id}`,
          songTitle: program.title,
          versionLabel: '',
          slides: [[{ text: program.title, isHeading: true, level: 1 }]],
          tags: [],
          programId: program.id,
          isProgramTitle: true,
        });
      }
      for (const versionId of program.elementIds) {
        const item = buildSongItem(versionId, program.id);
        if (item) result.push(item);
      }
    }
    return result;
  }, [selectedProgram, isClient, versionMap, fullVersions, programMap]);

  const deck = useMemo(() => {
    const records: DeckSlide[] = [];
    const programSlideCounts: Record<string, number> = {};
    const programTitleSlideIndices = new Set<number>();
    const push = (item: DeckItem, slide: Slide, movie: DeckSlide['movie']) => {
      const positionInProgram = programSlideCounts[item.programId] ?? 0;
      programSlideCounts[item.programId] = positionInProgram + 1;
      records.push({ slide, item, positionInProgram, movie });
    };
    for (const item of items) {
      if (item.isProgramTitle) programTitleSlideIndices.add(records.length);
      // The movie starts at the item's slideMovieStart-th slide (1-based) and stops at its separator.
      const startAt = item.slideMovieStart ?? 1;
      item.slides.forEach((slide, i) => push(item, slide,
        item.slidesMovieUrl && i + 1 >= startAt ? { url: item.slidesMovieUrl, playAudio: item.playMovieAudio ?? false } : null));
      push(item, [], null);
    }
    return {
      records,
      slides: records.map((r) => r.slide),
      programSlideCounts,
      programTitleSlideIndices,
      programIds: Array.from(new Set(items.map((item) => item.programId))),
      hasAudioContent: items.some((item) => item.playMovieAudio),
    };
  }, [items]);

  const slideCount = deck.slides.length;
  const current = deck.records[Math.max(0, Math.min(currentSlide, slideCount - 1))];
  const rootProgramId = selectedProgram?.id;

  useEffect(() => {
    if (slideCount === 0 || extractingProgramId || !isFullyLoaded) return;
    const video = videoRef.current;
    if (!video) return;

    const nextProgramId = deck.programIds.find((id) => programMap[id]?.videoUrl && !programFrames[id]);
    const videoUrl = nextProgramId && programMap[nextProgramId]?.videoUrl;
    if (!nextProgramId || !videoUrl) return;

    setExtractingProgramId(nextProgramId);
    video.src = videoUrl;
    // Root program's video is the fallback for all slides (including subprograms),
    // so extract enough frames for the entire slideshow
    const framesNeeded = nextProgramId === rootProgramId ? slideCount : (deck.programSlideCounts[nextProgramId] || slideCount);
    extractFrames(video, Math.min(Math.max(framesNeeded, 1), 100))
      .catch((error) => {
        console.error(`Error extracting frames from video for program ${nextProgramId}:`, error);
        return []; // record the failure so it isn't retried
      })
      .then((frames) => setProgramFrames((prev) => ({ ...prev, [nextProgramId]: frames })))
      .finally(() => setExtractingProgramId(null));
  }, [deck, programMap, programFrames, slideCount, extractingProgramId, isFullyLoaded, rootProgramId]);

  const getBackgroundForSlide = (slideIndex: number): string | undefined => {
    const record = deck.records[slideIndex];
    const programIdForSlide = record?.item.programId ?? rootProgramId;
    const ownFrames = programIdForSlide ? programFrames[programIdForSlide] : undefined;
    if (programIdForSlide && ownFrames?.length) {
      return pickFrame(ownFrames, record?.positionInProgram ?? slideIndex, deck.programSlideCounts[programIdForSlide] || slideCount);
    }
    const fallbackFrames = rootProgramId && programIdForSlide !== rootProgramId ? programFrames[rootProgramId] : undefined;
    return fallbackFrames?.length ? pickFrame(fallbackFrames, slideIndex, slideCount) : undefined;
  };

  if (!isClient) return <div className="min-h-screen" />;

  if (failed) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-red-400">Error: Failed to load songs</div>
      </div>
    );
  }

  if (!selectedProgram) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-gray-400">Program not found</div>
      </div>
    );
  }

  if (items.length === 0 || slideCount === 0) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-gray-400">No slides available</div>
      </div>
    );
  }

  const currentSongData = current?.item;
  const currentVersion = currentSongData ? fullVersions[currentSongData.versionId] ?? undefined : undefined;
  const editDisabledReason = (() => {
    if (!currentSongData || currentSongData.isProgramTitle) return 'Section title slides can\'t be edited';
    if (!currentVersion) return 'Song is still loading';
    if (programMap[currentSongData.programId]?.locked) return 'This program is locked, so its songs can\'t be edited here';
    return getSlideEditDisabledReason(currentVersion);
  })();

  const startEditing = () => {
    if (!currentSongData || !currentVersion || editDisabledReason) return;
    setEditingSong({ version: currentVersion, programId: currentSongData.programId, showsTitleOnly: !currentSongData.tags.includes('song') });
  };

  const pointProgramAtNewVersion = async (oldVersionId: string, newVersionId: string) => {
    try {
      await replaceVersionInPrograms(programId, oldVersionId, newVersionId);
    } catch (err) {
      window.alert(`Saved a new version, but the program still uses the old one: ${err instanceof Error ? err.message : err}`);
    }
  };

  return (
    <>
      <video ref={videoRef} style={{display: 'none'}} crossOrigin="anonymous" />
      {editingSong && (
        <SlideVersionEditor
          version={editingSong.version}
          notice={editingSong.showsTitleOnly ? 'This slideshow only shows the title slide for items not tagged "song", so this text won\'t appear in it.' : undefined}
          onCancel={() => setEditingSong(null)}
          onSaved={async (newVersionId) => {
            await Promise.all([pointProgramAtNewVersion(editingSong.version.id, newVersionId), refreshVersions()]);
            setEditingSong(null);
          }}
        />
      )}
      
      {!isFullyLoaded && versionIds.length > 0 && (
        <ProgramViewActions>
          <span className="text-xs sm:text-sm opacity-65">Loading {loadedVersionsCount}/{versionIds.length}</span>
        </ProgramViewActions>
      )}
      {extractingProgramId && (
        <div className="fixed top-4 left-1/2 transform -translate-x-1/2 text-white text-sm bg-black bg-opacity-50 px-3 py-1 rounded">
          Extracting frames from video{programMap[extractingProgramId]?.title ? ` (${programMap[extractingProgramId].title})` : ''}...
        </div>
      )}
      <SlideViewer backHref={`/programs/${programId}`} keyboardEnabled={!editingSong} slides={deck.slides} title={selectedProgram.title} backgroundMovieUrl={current?.movie?.url ?? null} playMovieAudio={current?.movie?.playAudio ?? false} hasAudioContent={deck.hasAudioContent} programTitleSlideIndices={deck.programTitleSlideIndices} getBackgroundForSlide={getBackgroundForSlide} showControls={true} currentSlide={currentSlide} onSlideChange={setCurrentSlide} extraControls={
        <>
          <EditSlideButton onClick={startEditing} disabledReason={editDisabledReason} />
          <DownloadSlidesButton slides={deck.slides} programTitle={selectedProgram.title} getBackgroundForSlide={getBackgroundForSlide} programTitleSlideIndices={deck.programTitleSlideIndices} />
        </>
      } />
    </>
  );
};

export default ProgramSlides;
