'use client';

import { useState, useEffect, type ReactNode } from 'react';
import type { SongVersion, RenderedContent } from './types';
import ChordmarkRenderer from '../chordmark-converter/ChordmarkRenderer';
import LilypondViewer from './LilypondViewer';
import MarkdownRenderer from './MarkdownRenderer';
import UgcRenderer from './UgcRenderer';
import BlobAttachment from './BlobAttachment';
import CsvRenderer from './CsvRenderer';
import AudioLink from './AudioLink';
import DeferredRender from '../components/DeferredRender';
import { AUDIO_EXTENSIONS } from '../../lib/audioExtensions';
import { detectFileType } from '../../lib/lyricsExtractor';
import { SUPPORTED_EXTENSIONS } from './types';
import { createFallbackSongVersion } from './types';
import DOMPurify from 'isomorphic-dompurify';

const StandaloneAudioLink = ({audioLink}: {audioLink: ReactNode}) => {
  if (!audioLink) return null;
  return <div className="flex justify-end print:hidden">{audioLink}</div>;
};

// Renders a version's text content with the renderer for its file type. Chordmark shows the
// audio link in its player toolbar; other types have no toolbar, so it sits above the content.
const VersionTextContent = ({versionId, label, content, renderedContent, bpm, transpose, print, smallMarkdown, audioLink}: {
  versionId: string;
  label: string;
  content: string;
  renderedContent: RenderedContent | null;
  bpm: number | null;
  transpose: number | null;
  print?: boolean;
  smallMarkdown?: boolean;
  audioLink: ReactNode;
}) => {
  const fileType = content ? detectFileType(label, content) : null;

  if (fileType === 'chordmark') {
    return <ChordmarkRenderer content={content} initialBpm={bpm || 90} initialTranspose={transpose ?? 0} print={print} renderedContent={renderedContent} playerTrailingControls={audioLink} />;
  }

  return (
    <>
      <StandaloneAudioLink audioLink={audioLink} />
      {fileType === 'lilypond' && (
        <LilypondViewer lilypondContent={content} versionId={versionId} renderedContent={renderedContent} />
      )}
      {fileType === 'html' && (
        <div className="markdown-content text-sm" dangerouslySetInnerHTML={{ __html: DOMPurify.sanitize(content) }} />
      )}
      {(fileType === 'text' || fileType === 'unknown') && (
        <div className="text-content text-xs overflow-x-auto max-w-full">{content}</div>
      )}
      {fileType === 'markdown' && (
        <MarkdownRenderer content={content} smallText={smallMarkdown} />
      )}
      {fileType === 'ultimateguitar' && (
        <UgcRenderer content={content} initialTranspose={transpose ?? 0} />
      )}
      {fileType === 'csv' && (
        <CsvRenderer content={content} />
      )}
    </>
  );
};

// Component to lazy-load version content
const LazyVersionContentLoader = ({versionId, label, bpm, transpose, print, hasBlob, blobUrl, audioLink}: {
  versionId: string;
  label: string;
  bpm: number | null;
  transpose: number | null;
  print?: boolean;
  hasBlob: boolean;
  blobUrl: string | null;
  audioLink: ReactNode;
}) => {
  const [content, setContent] = useState<string | null>(null);
  const [renderedContent, setRenderedContent] = useState<RenderedContent | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const fetchContent = async () => {
      try {
        const res = await fetch(`/api/songs/versions/${versionId}/content`);
        if (!res.ok) throw new Error('Failed to load content');
        const data = await res.json();
        if (!cancelled) {
          setContent(data.content);
          setRenderedContent(data.renderedContent);
          setLoading(false);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load content');
          setLoading(false);
        }
      }
    };
    fetchContent();
    return () => { cancelled = true; };
  }, [versionId]);

  if (loading) return <div className="text-gray-500 text-xs">Loading content...</div>;
  if (error) return <><StandaloneAudioLink audioLink={audioLink} /><div className="text-red-400 text-xs">Error: {error}</div></>;
  if (!content && !hasBlob) return <><StandaloneAudioLink audioLink={audioLink} /><div className="text-gray-500 text-xs">No content available.</div></>;

  return (
    <>
      <VersionTextContent versionId={versionId} label={label} content={content || ''} renderedContent={renderedContent} bpm={bpm} transpose={transpose} print={print} audioLink={audioLink} />
      {hasBlob && blobUrl && (
        <BlobAttachment blobUrl={blobUrl} defaultExpanded={!content} version={{
          ...createFallbackSongVersion({ id: versionId, songId: '', label, createdAt: '' }),
          content, renderedContent, bpm, transpose, blobUrl,
        }} />
      )}
    </>
  );
};

const VersionContent = ({version, print}: {
  version: SongVersion;
  print?: boolean;
}) => {
  const hasAudio = Boolean(version.audioUrl);
  const hasSlidesMovie = Boolean(version.slidesMovieUrl);
  const hasBlob = Boolean(version.blobUrl);
  const hasContent = Boolean(version.content);
  // If content is null but we have a real version ID, we need to lazy load
  const needsLazyLoad = version.content === null && version.id && version.id !== 'new';
  const audioUrl = version.audioUrl || '';
  const normalizedAudioUrl = audioUrl.toLowerCase();
  const isAudioFile = normalizedAudioUrl ? AUDIO_EXTENSIONS.some(ext => normalizedAudioUrl.endsWith(ext)) : false;
  const movieUrl = version.slidesMovieUrl || '';
  const normalizedMovieUrl = movieUrl.toLowerCase();
  const isVideoFile = normalizedMovieUrl ? SUPPORTED_EXTENSIONS.video.some(ext => normalizedMovieUrl.endsWith(`.${ext}`)) : false;
  // Audio that can't be played inline is linked from an icon instead
  const audioLink = hasAudio && !isAudioFile && !print ? <AudioLink url={audioUrl} /> : null;

  if (!hasAudio && !hasSlidesMovie && !hasBlob && !hasContent && !needsLazyLoad) {
    return <p className="text-gray-500 text-xs">No stored content for this version.</p>;
  }

  const loadingFallback = <div className="text-gray-500 text-xs">Loading content...</div>;

  return (
    <div className="space-y-2 lg:max-w-4xl">
      {hasAudio && isAudioFile && (
        <audio controls src={version.audioUrl || undefined} className="w-full">
          Your browser does not support the audio element.
        </audio>
      )}
      {needsLazyLoad ? (
        <DeferredRender fallback={loadingFallback}>
          <LazyVersionContentLoader
            versionId={version.id}
            label={version.label}
            bpm={version.bpm}
            transpose={version.transpose}
            print={print}
            hasBlob={hasBlob}
            blobUrl={version.blobUrl}
            audioLink={audioLink}
          />
        </DeferredRender>
      ) : (
        <>
          <DeferredRender fallback={loadingFallback}>
            <VersionTextContent versionId={version.id} label={version.label} content={version.content || ''} renderedContent={version.renderedContent} bpm={version.bpm} transpose={version.transpose} print={print} smallMarkdown audioLink={audioLink} />
          </DeferredRender>
          {hasBlob && (
            <DeferredRender fallback={loadingFallback}>
              <BlobAttachment blobUrl={version.blobUrl!} defaultExpanded={!hasContent} version={version} />
            </DeferredRender>
          )}
        </>
      )}
      {hasSlidesMovie && (
        isVideoFile ? (
          <video controls src={version.slidesMovieUrl || undefined} className="w-full">
            Your browser does not support the video element.
          </video>
        ) : (
          <a href={version.slidesMovieUrl || undefined} target="_blank" rel="noreferrer" className="text-blue-400 underline text-xs">
            Open slides movie
          </a>
        )
      )}
    </div>
  );
};

export default VersionContent;
