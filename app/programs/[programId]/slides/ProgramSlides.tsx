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
import { useUser } from '../../../contexts/UserContext';
import type { Program, VersionOption, SongSlideData } from '../../types';
import type { SongVersion } from '../../../songs/types';
import DownloadSlidesButton from './DownloadSlidesButton';
import ProgramViews from '../../programBrowser/ProgramViews';

type ProgramSlidesProps = {
  programId: string;
};

type SongSlideDataWithMovie = SongSlideData & { slidesMovieUrl?: string | null; slideMovieStart?: number | null; playMovieAudio?: boolean; programId: string };

const ProgramSlides = ({ programId }: ProgramSlidesProps) => {
  const router = useRouter();
  const { userId } = useUser();
  const [programs, setPrograms] = useState<Program[]>([]);
  const [versions, setVersions] = useState<VersionOption[]>([]);
  const [fullVersions, setFullVersions] = useState<Record<string, SongVersion>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [currentSlide, setCurrentSlide] = useState(0);
  const [totalVersionsToLoad, setTotalVersionsToLoad] = useState<number | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [programFrames, setProgramFrames] = useState<Record<string, string[]>>({});
  const [isExtractingFrames, setIsExtractingFrames] = useState(false);
  const [extractingProgramId, setExtractingProgramId] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const [backgroundMovieUrl, setBackgroundMovieUrl] = useState<string | null>(null);
  const [backgroundMovieAudio, setBackgroundMovieAudio] = useState(false);
  const [editingSong, setEditingSong] = useState<{ version: SongVersion; programId: string; showsTitleOnly: boolean } | null>(null);
  const [reloadCount, setReloadCount] = useState(0);

  const handleEscape = useCallback((e: KeyboardEvent) => {
    if (e.key === 'Escape' && !editingSong && !isTypingTarget(e.target)) {
      router.push(`/programs/${programId}`);
    }
  }, [router, programId, editingSong]);

  useEffect(() => {
    window.addEventListener('keydown', handleEscape);
    return () => window.removeEventListener('keydown', handleEscape);
  }, [handleEscape]);

  useEffect(() => {
    const loadData = async () => {
      if (reloadCount === 0) setLoading(true);
      try {
        const [programsResponse, versionsResponse] = await Promise.all([
          fetch('/api/programs'),
          fetch('/api/song-versions'),
        ]);

        if (!programsResponse.ok || !versionsResponse.ok) {
          throw new Error('Failed to load data');
        }

        const programsData = await programsResponse.json();
        const versionsData = await versionsResponse.json();

        setPrograms(programsData.programs || []);
        setVersions(versionsData.versions || []);
        setError(null);
      } catch (err) {
        console.error('Failed to load data:', err);
        setError(err instanceof Error ? err.message : 'Failed to load slides');
      } finally {
        setLoading(false);
      }
    };

    loadData();
  }, [programId, reloadCount]);

  const programMap = useMemo(() => {
    const map: Record<string, Program> = {};
    programs.forEach((program) => {
      map[program.id] = program;
    });
    return map;
  }, [programs]);

  const versionMap = useMemo(() => {
    const map: Record<string, VersionOption> = {};
    versions.forEach((version) => {
      map[version.id] = version;
    });
    return map;
  }, [versions]);

  const selectedProgram = programId ? programMap[programId] ?? null : null;

  const programVideoMap = useMemo(() => {
    const map: Record<string, string | null> = {};
    programs.forEach((program) => {
      if (program.videoUrl !== undefined) {
        map[program.id] = program.videoUrl ?? null;
      }
    });
    if (selectedProgram?.id && videoUrl !== null && videoUrl !== undefined) {
      map[selectedProgram.id] = videoUrl;
    }
    return map;
  }, [programs, selectedProgram?.id, videoUrl]);

  useEffect(() => {
    if (selectedProgram?.id) {
      fetch(`/api/programs/${selectedProgram.id}`)
        .then(res => res.json())
        .then(data => {
          if (data.program?.videoUrl) {
            setVideoUrl(data.program.videoUrl);
          }
        })
        .catch(err => console.error('Failed to fetch program details:', err));
    }
  }, [selectedProgram?.id]);

  useEffect(() => {
    if (!selectedProgram) return;

    const collectVersionIds = (program: Program | null, visited: Set<string> = new Set()): string[] => {
      if (!program || visited.has(program.id)) {
        return [];
      }
      visited.add(program.id);
      let ids: string[] = [...program.elementIds];
      for (const childId of program.programIds) {
        const childProgram = programMap[childId] || null;
        ids = ids.concat(collectVersionIds(childProgram, visited));
      }
      visited.delete(program.id);
      return ids;
    };

    const versionIdArray = Array.from(new Set<string>(collectVersionIds(selectedProgram)));
    setTotalVersionsToLoad(versionIdArray.length);
    
    if (versionIdArray.length > 0) {
      fetch('/api/songs/versions/batch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ versionIds: versionIdArray })
      })
        .then((response) => {
          if (!response.ok) {
            throw new Error('Failed to fetch versions batch');
          }
          return response.json();
        })
        .then((data) => {
          if (data && data.versions) {
            setFullVersions(data.versions);
          }
        })
        .catch((err) => {
          console.error('Failed to fetch versions batch:', err);
        });
    }
  }, [selectedProgram, programMap]);

  const loadedVersionsCount = Object.keys(fullVersions).length;
  const isFullyLoaded = totalVersionsToLoad !== null && loadedVersionsCount >= totalVersionsToLoad;

  const allSlides = useMemo<SongSlideDataWithMovie[]>(() => {
    if (!selectedProgram) return [];
    
    const linesPerSlide = 10;

    const buildSongSlides = (versionId: string, programId: string): SongSlideDataWithMovie | null => {
      const version = versionMap[versionId];
      if (!version) {
        return null;
      }
      const fullVersion = fullVersions[versionId];
      let slides: Slide[] = [];
      if (fullVersion) {
        try {
          let contentToProcess = '';
          
          if (fullVersion.content) {
            contentToProcess = versionContentToSlideHtml(fullVersion.content, version.label);
          } else if (fullVersion.renderedContent) {
            contentToProcess = fullVersion.renderedContent.htmlLyricsOnly || fullVersion.renderedContent.htmlFull || fullVersion.renderedContent.legacy || '';
          }
          
          if (contentToProcess) {
            slides = generateSlidesFromHtml(contentToProcess, { linesPerSlide });
            
            const titleSlide: Slide = [{ text: version.songTitle, isHeading: true, level: 1 }];
            slides.unshift(titleSlide);
          }
        } catch (err) {
          console.error(`Failed to parse content for ${versionId}:`, err);
        }
      }
      return {
        versionId: version.id,
        songTitle: version.songTitle,
        versionLabel: version.label,
        slides,
        tags: version.tags || [],
        slidesMovieUrl: fullVersion?.slidesMovieUrl,
        slideMovieStart: fullVersion?.slideMovieStart ?? null,
        playMovieAudio: fullVersion?.playMovieAudio ?? false,
        programId,
      };
    };

    const collectSlides = (program: Program | null, visited: Set<string> = new Set(), isSubprogram: boolean = false): SongSlideDataWithMovie[] => {
      if (!program || visited.has(program.id)) {
        return [];
      }
      visited.add(program.id);
      const result: SongSlideDataWithMovie[] = [];
      
      if (isSubprogram) {
        const programTitleSlide: Slide = [{ text: program.title, isHeading: true, level: 1 }];
        const programTitleData: SongSlideDataWithMovie = {
          versionId: `program-${program.id}`,
          songTitle: program.title,
          versionLabel: '',
          slides: [programTitleSlide],
          tags: [],
          programId: program.id,
        };
        result.push(programTitleData);
      }
      
      for (const versionId of program.elementIds) {
        const songSlides = buildSongSlides(versionId, program.id);
        if (songSlides) {
          result.push(songSlides);
        }
      }
      
      for (const childId of program.programIds) {
        const childProgram = programMap[childId] || null;
        result.push(...collectSlides(childProgram, visited, true));
      }
      
      visited.delete(program.id);
      return result;
    };
    
    return collectSlides(selectedProgram, new Set());
  }, [selectedProgram, versionMap, fullVersions, programMap]);

  const processedSlides = useMemo(() => {
    return allSlides.map(songData => {
      if (!songData.tags.includes('song')) {
        return {
          ...songData,
          slides: songData.slides.slice(0, 1)
        };
      }
      return songData;
    });
  }, [allSlides]);

  const hasAudioContent = useMemo(() => {
    return processedSlides.some(songData => songData.playMovieAudio);
  }, [processedSlides]);

  const flattenedSlides = useMemo(() => {
    const slides: Slide[] = [];
    for (const songData of processedSlides) {
      slides.push(...songData.slides);
      slides.push([]);
    }
    return slides;
  }, [processedSlides]);

  const programTitleSlideIndices = useMemo(() => {
    const indices = new Set<number>();
    let currentIndex = 0;
    for (const songData of processedSlides) {
      if (songData.versionId.startsWith('program-')) {
        indices.add(currentIndex);
      }
      currentIndex += songData.slides.length + 1;
    }
    return indices;
  }, [processedSlides]);

  const slideToSongIndex = useMemo(() => {
    const indices: number[] = [];
    processedSlides.forEach((songData, songIndex) => {
      songData.slides.forEach(() => indices.push(songIndex));
      indices.push(songIndex);
    });
    return indices;
  }, [processedSlides]);

  const slideToProgramId = useMemo(() => {
    const ids: string[] = [];
    processedSlides.forEach((songData) => {
      songData.slides.forEach(() => ids.push(songData.programId));
      ids.push(songData.programId);
    });
    return ids;
  }, [processedSlides]);

  const programSlideCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    slideToProgramId.forEach((programId) => {
      if (!programId) return;
      counts[programId] = (counts[programId] || 0) + 1;
    });
    return counts;
  }, [slideToProgramId]);

  const slidePositionInProgram = useMemo(() => {
    const counters: Record<string, number> = {};
    return slideToProgramId.map((programId) => {
      if (!programId) {
        return 0;
      }
      counters[programId] = (counters[programId] || 0) + 1;
      return counters[programId] - 1;
    });
  }, [slideToProgramId]);

  const programIdsInSlides = useMemo(() => {
    const ids = new Set<string>();
    processedSlides.forEach((songData) => {
      ids.add(songData.programId);
    });
    return Array.from(ids);
  }, [processedSlides]);

  const songSlideRanges = useMemo(() => {
    const ranges: { start: number; length: number }[] = [];
    let currentIndex = 0;
    processedSlides.forEach((songData) => {
      ranges.push({ start: currentIndex, length: songData.slides.length });
      currentIndex += songData.slides.length + 1;
    });
    return ranges;
  }, [processedSlides]);

  useEffect(() => {
    if (flattenedSlides.length === 0 || isExtractingFrames || !isFullyLoaded) return;
    const video = videoRef.current;
    if (!video) return;

    const nextProgramId = programIdsInSlides.find((programId) => {
      const videoForProgram = programVideoMap[programId];
      return videoForProgram && !programFrames[programId];
    });

    if (!nextProgramId) return;
    const videoForProgram = programVideoMap[nextProgramId];
    if (!videoForProgram) return;

    const extractFramesFromVideo = async () => {
      setIsExtractingFrames(true);
      setExtractingProgramId(nextProgramId);
      video.src = videoForProgram;

      try {
        // Root program's video is the fallback for all slides (including subprograms),
        // so extract enough frames for the entire slideshow
        const slideCount = nextProgramId === selectedProgram?.id
          ? flattenedSlides.length
          : (programSlideCounts[nextProgramId] || flattenedSlides.length);
        const numFrames = Math.min(Math.max(slideCount, 1), 100);
        const frames = await extractFrames(video, numFrames);
        setProgramFrames(prev => ({ ...prev, [nextProgramId]: frames }));
      } catch (error) {
        console.error(`Error extracting frames from video for program ${nextProgramId}:`, error);
      } finally {
        setIsExtractingFrames(false);
        setExtractingProgramId(null);
      }
    };

    extractFramesFromVideo();
  }, [programIdsInSlides, programVideoMap, programFrames, flattenedSlides.length, isExtractingFrames, isFullyLoaded, programSlideCounts]);

  const getBackgroundForSlide = (slideIndex: number): string | undefined => {
    const programIdForSlide = slideToProgramId[slideIndex] || selectedProgram?.id || null;
    const framesForProgram = programIdForSlide ? programFrames[programIdForSlide] : undefined;
    const fallbackProgramId = selectedProgram?.id && programIdForSlide !== selectedProgram.id ? selectedProgram.id : null;
    const fallbackFrames = fallbackProgramId ? programFrames[fallbackProgramId] : undefined;
    const chosenFrames = framesForProgram && framesForProgram.length > 0 ? framesForProgram : fallbackFrames;
    if (!chosenFrames || chosenFrames.length === 0) return undefined;
    const slideCount = framesForProgram && framesForProgram.length > 0 ? programSlideCounts[programIdForSlide as string] || flattenedSlides.length : flattenedSlides.length;
    const positionInProgram = framesForProgram && framesForProgram.length > 0 ? slidePositionInProgram[slideIndex] ?? slideIndex : slideIndex;
    const frameIndex = Math.floor((positionInProgram / Math.max(slideCount, 1)) * chosenFrames.length);
    return chosenFrames[Math.min(frameIndex, chosenFrames.length - 1)];
  };

  useEffect(() => {
    setBackgroundMovieUrl(null);
    setBackgroundMovieAudio(false);
  }, [flattenedSlides.length, selectedProgram?.id]);

  const handleSlideChange = (newSlideIndex: number) => {
    setCurrentSlide(newSlideIndex);
    if (slideToSongIndex.length === 0) return;
    
    let activeVideoUrl: string | null = null;
    let activePlayAudio = false;

    for (let i = processedSlides.length - 1; i >= 0; i--) {
      const songData = processedSlides[i];
      const range = songSlideRanges[i];

      if (!songData?.slidesMovieUrl || !range) continue;

      if (newSlideIndex >= range.start && newSlideIndex < range.start + range.length) {
        const positionInSong = newSlideIndex - range.start + 1;
        const startAt = songData.slideMovieStart ?? 1;

        if (positionInSong >= startAt) {
          activeVideoUrl = songData.slidesMovieUrl;
          activePlayAudio = songData.playMovieAudio ?? false;
          break;
        }
      }
    }

    if (backgroundMovieUrl !== activeVideoUrl) {
      setBackgroundMovieUrl(activeVideoUrl);
    }
    if (backgroundMovieAudio !== activePlayAudio) {
      setBackgroundMovieAudio(activePlayAudio);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-gray-400">Loading slides...</div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-red-600">Error: {error}</div>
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

  if (processedSlides.length === 0 || flattenedSlides.length === 0) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-gray-400">No slides available</div>
      </div>
    );
  }

  const currentSongData = processedSlides[slideToSongIndex[currentSlide]];
  const currentVersion = currentSongData ? fullVersions[currentSongData.versionId] : undefined;
  const editDisabledReason = (() => {
    if (!currentSongData || currentSongData.versionId.startsWith('program-')) return 'Section title slides can\'t be edited';
    if (!currentVersion) return 'Song is still loading';
    if (programMap[currentSongData.programId]?.locked) return 'This program is locked, so its songs can\'t be edited here';
    return getSlideEditDisabledReason(currentVersion);
  })();

  const startEditing = () => {
    if (!currentSongData || !currentVersion || editDisabledReason) return;
    setEditingSong({ version: currentVersion, programId: currentSongData.programId, showsTitleOnly: !currentSongData.tags.includes('song') });
  };

  const pointProgramAtNewVersion = async (oldVersionId: string, newVersionId: string, targetProgramId: string) => {
    const program = programMap[targetProgramId];
    if (!program) return;
    try {
      const response = await fetch(`/api/programs/${program.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          elementIds: program.elementIds.map(id => (id === oldVersionId ? newVersionId : id)),
          programIds: program.programIds,
          userId,
        }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || 'Failed to update program');
      }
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
            await pointProgramAtNewVersion(editingSong.version.id, newVersionId, editingSong.programId);
            setEditingSong(null);
            setReloadCount(count => count + 1);
          }}
        />
      )}
      
      <div className="fixed opacity-0 hover:opacity-100 top-4 left-4 z-10 text-white text-sm bg-black bg-opacity-50 px-3 py-1 rounded">
        {!isFullyLoaded && totalVersionsToLoad !== null && totalVersionsToLoad > 0 && (<div>Loading: {loadedVersionsCount}/{totalVersionsToLoad} songs</div>)}
        <ProgramViews programId={programId} currentView="slides" />
      </div>
      {isExtractingFrames && (
        <div className="fixed top-4 left-1/2 transform -translate-x-1/2 text-white text-sm bg-black bg-opacity-50 px-3 py-1 rounded">
          Extracting frames from video{extractingProgramId && programMap[extractingProgramId]?.title ? ` (${programMap[extractingProgramId].title})` : ''}...
        </div>
      )}
      <SlideViewer keyboardEnabled={!editingSong} slides={flattenedSlides} title={selectedProgram.title} backgroundMovieUrl={backgroundMovieUrl} playMovieAudio={backgroundMovieAudio} hasAudioContent={hasAudioContent} programTitleSlideIndices={programTitleSlideIndices} getBackgroundForSlide={getBackgroundForSlide} showControls={true} onSlideChange={handleSlideChange} extraControls={
        <>
          <EditSlideButton onClick={startEditing} disabledReason={editDisabledReason} />
          <DownloadSlidesButton slides={flattenedSlides} programTitle={selectedProgram.title} getBackgroundForSlide={getBackgroundForSlide} programTitleSlideIndices={programTitleSlideIndices} />
        </>
      } />
    </>
  );
};

export default ProgramSlides;
