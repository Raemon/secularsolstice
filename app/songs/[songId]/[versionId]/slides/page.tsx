'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import SlideViewer from '../../../../../src/components/slides/SlideViewer';
import { generateSlidesFromHtml, lyricsToHtml } from '../../../../../src/components/slides/slideGenerators';
import type { Slide } from '../../../../../src/components/slides/types';
import SlideControlButton from '../../../../../src/components/slides/SlideControlButton';
import { detectFileType, extractLyrics } from '../../../../../lib/lyricsExtractor';
import { useUser } from '../../../../contexts/UserContext';
import type { SongVersion } from '../../../types';
import SlideChordmarkEditor from './SlideChordmarkEditor';

type SongSlideData = {
  versionId: string;
  songTitle: string;
  versionLabel: string;
  slides: Slide[];
  slidesMovieUrl?: string | null;
  slideMovieStart?: number | null;
  playMovieAudio?: boolean;
};

const SongSlidesPage = () => {
  const params = useParams();
  const router = useRouter();
  const { canEdit } = useUser();
  const versionId = params.versionId as string;
  const [version, setVersion] = useState<SongVersion | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [slideData, setSlideData] = useState<SongSlideData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [backgroundMovieUrl, setBackgroundMovieUrl] = useState<string | null>(null);

  useEffect(() => {
    const fetchVersion = async () => {
      try {
        const response = await fetch(`/api/songs/versions/${versionId}?includeContent=true`);
        if (!response.ok) {
          throw new Error('Failed to load version');
        }
        const data = await response.json();
        const version = data.version;
        setVersion(version);
        const songTitle = version.songTitle || 'Song';
        
        let slides: Slide[] = [];
        const linesPerSlide = 10;
        
        try {
          let contentToProcess = '';
          
          if (version.content) {
            const lyrics = extractLyrics(version.content, version.label);
            contentToProcess = lyricsToHtml(lyrics);
          } else if (version.renderedContent) {
            contentToProcess = version.renderedContent.htmlLyricsOnly || version.renderedContent.htmlFull || version.renderedContent.legacy || '';
          }
          
          if (contentToProcess) {
            slides = generateSlidesFromHtml(contentToProcess, { linesPerSlide });
            
            const titleSlide: Slide = [{ text: songTitle, isHeading: true, level: 1 }];
            slides.unshift(titleSlide);
          }
        } catch (err) {
          console.error(`Failed to parse content for ${versionId}:`, err);
        }
        
        setSlideData({
          versionId: version.id,
          songTitle: songTitle,
          versionLabel: version.label,
          slides: slides,
          slidesMovieUrl: version.slidesMovieUrl,
          slideMovieStart: version.slideMovieStart ?? null,
          playMovieAudio: version.playMovieAudio ?? false,
        });
        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load slides');
      } finally {
        setLoading(false);
      }
    };
    
    fetchVersion();
  }, [versionId]);

  const handleSlideChange = (currentSlide: number) => {
    if (!slideData) return;
    const startAt = slideData.slideMovieStart ?? 1;
    if (slideData.slidesMovieUrl && currentSlide >= startAt) {
      if (backgroundMovieUrl !== slideData.slidesMovieUrl) {
        setBackgroundMovieUrl(slideData.slidesMovieUrl);
      }
    } else {
      if (backgroundMovieUrl !== null) {
        setBackgroundMovieUrl(null);
      }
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

  if (!slideData || slideData.slides.length === 0) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-gray-400">No slides available</div>
      </div>
    );
  }

  const programTitleSlideIndices = new Set<number>([0]);
  const isChordmark = !!version?.content && detectFileType(version.label, version.content) === 'chordmark';

  if (isEditing && version) {
    return (
      <SlideChordmarkEditor
        version={version}
        onCancel={() => setIsEditing(false)}
        onSaved={(newVersionId) => router.push(`/songs/${version.songId}/${newVersionId}/slides`)}
      />
    );
  }

  const editControl = canEdit && isChordmark ? (
    <SlideControlButton label="Edit" onClick={() => setIsEditing(true)}>
      <path d="M4 20h4L18.5 9.5a2.1 2.1 0 0 0-4-4L4 16v4zM13.5 6.5l4 4" />
    </SlideControlButton>
  ) : undefined;

  return (
    <SlideViewer slides={slideData.slides} title={slideData.songTitle} backgroundMovieUrl={backgroundMovieUrl} playMovieAudio={slideData.playMovieAudio} hasAudioContent={slideData.playMovieAudio} programTitleSlideIndices={programTitleSlideIndices} showControls={true} onSlideChange={handleSlideChange} extraControls={editControl} />
  );
};

export default SongSlidesPage;
