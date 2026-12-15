'use client';

import { useEffect, useState } from 'react';
import ViewModeSelect from '../components/ViewModeSelect';
import MidiPlayer from './MidiPlayer';
import { extractLyricsFromLilypond } from '@/lib/lyricsExtractor';
import { base64ToArrayBuffer, convertLilypondToMidi, convertLilypondToSvgs, getLilypondServerUrl } from '@/lib/lilypondServerClient';
import { convertOnce } from './savedConversion';

type ViewMode = 'svg' | 'raw' | 'lyrics' | 'lyrics-chords';

const LilypondViewer = ({lilypondContent, versionId, renderedContent, print}:{lilypondContent: string | undefined, versionId?: string, print?: boolean, renderedContent?: {lilypond?: string; legacy?: string; [key: string]: string | undefined} | null}) => {
  const [svgs, setSvgs] = useState<string[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<ViewMode>('svg');
  const [hasServer, setHasServer] = useState(false);

  useEffect(() => {
    getLilypondServerUrl().then(url => setHasServer(Boolean(url)));
  }, []);

  const extractChordsFromLilypond = (content: string): string[] => {
    const chords: string[] = [];
    const chordModeRegex = /\\chordmode\s*\{([^}]+)\}/g;
    let match;
    
    while ((match = chordModeRegex.exec(content)) !== null) {
      const chordBlock = match[1];
      const tokens = chordBlock.split(/\s+/).filter(t => t.length > 0);
      
      for (const token of tokens) {
        const cleaned = token
          .replace(/\\/g, '')
          .replace(/[{}]/g, '')
          .replace(/[0-9]+/g, '')
          .trim();
        
        if (cleaned && !cleaned.startsWith('%')) {
          chords.push(cleaned);
        }
      }
    }
    
    return chords;
  };

  // The legacy format stored the SVGs as the whole of renderedContent
  const savedSvgs = renderedContent?.lilypond ?? renderedContent?.legacy;
  const savedMidi = renderedContent?.lilypondMidi;

  useEffect(() => {
    if (!lilypondContent?.trim() || viewMode !== 'svg') return;
    let cancelled = false;
    setIsLoading(true);
    setError(null);

    const version = { id: versionId, renderedContent: { lilypond: savedSvgs } };
    convertOnce(version, 'lilypond', lilypondContent, () => convertLilypondToSvgs(lilypondContent))
      .then(converted => { if (!cancelled) setSvgs(converted); })
      .catch(err => { if (!cancelled) setError(err instanceof Error ? err.message : 'Unknown error'); })
      .finally(() => { if (!cancelled) setIsLoading(false); });

    return () => { cancelled = true; };
  }, [lilypondContent, versionId, savedSvgs, viewMode]);

  if (!lilypondContent || lilypondContent.trim() === '') {
    return <div className="text-gray-400 text-xs">No LilyPond content available</div>;
  }

  const loadMidi = async () => {
    const version = { id: versionId, renderedContent: { lilypondMidi: savedMidi } };
    const midis = await convertOnce(version, 'lilypondMidi', lilypondContent, () => convertLilypondToMidi(lilypondContent));
    return midis.map(base64ToArrayBuffer);
  };

  const viewModeOptions: { id: ViewMode; label: string }[] = [
    { id: 'svg', label: 'Sheet Music' },
    { id: 'raw', label: 'Raw Lilypond' },
    { id: 'lyrics', label: 'Lyrics Only' },
    { id: 'lyrics-chords', label: 'Lyrics + Chords' },
  ];

  const renderContent = () => {
    if (viewMode === 'raw') {
      return (
        <pre className="text-gray-400 text-xs overflow-x-auto whitespace-pre-wrap break-words font-mono">
          {lilypondContent}
        </pre>
      );
    }

    if (viewMode === 'lyrics') {
      const lyrics = extractLyricsFromLilypond(lilypondContent);
      return (
        <pre className="text-gray-400 text-sm whitespace-pre-wrap">
          {lyrics || 'No lyrics found'}
        </pre>
      );
    }

    if (viewMode === 'lyrics-chords') {
      const lyrics = extractLyricsFromLilypond(lilypondContent);
      const chords = extractChordsFromLilypond(lilypondContent);
      return (
        <div className="space-y-4">
          {chords.length > 0 && (
            <div>
              <div className="text-gray-200 text-xs font-semibold mb-1">Chords:</div>
              <div className="text-gray-400 text-sm">{chords.join(' | ')}</div>
            </div>
          )}
          <div>
            <div className="text-gray-200 text-xs font-semibold mb-1">Lyrics:</div>
            <pre className="text-gray-400 text-sm whitespace-pre-wrap">
              {lyrics || 'No lyrics found'}
            </pre>
          </div>
        </div>
      );
    }

    // SVG mode
    if (isLoading) {
      return <div className="text-gray-400 text-xs">Converting LilyPond to sheet music...</div>;
    }

    if (error) {
      return (
        <div className="text-red-600 text-xs">
          <div>Error rendering sheet music: {error}</div>
          <details className="mt-2">
            <summary className="cursor-pointer text-gray-400">Show LilyPond source</summary>
            <pre className="mt-2 text-gray-300 overflow-x-auto whitespace-pre-wrap break-words">{lilypondContent}</pre>
          </details>
        </div>
      );
    }

    if (svgs.length === 0) {
      return <div className="text-gray-400 text-xs">No sheet music generated</div>;
    }

    return (
      <div className="w-full space-y-4">
        {svgs.map((svg, index) => (
          <div 
            key={index} 
            className="w-full overflow-x-auto"
            dangerouslySetInnerHTML={{ __html: svg }}
          />
        ))}
      </div>
    );
  };

  return (
    <div className="w-full">
      {(hasServer || savedMidi) && !error && !print && <MidiPlayer key={lilypondContent} loadMidi={loadMidi} />}
      <div className="mb-2">
        <ViewModeSelect value={viewMode} options={viewModeOptions} onChange={setViewMode} />
      </div>
      {renderContent()}
    </div>
  );
};

export default LilypondViewer;
