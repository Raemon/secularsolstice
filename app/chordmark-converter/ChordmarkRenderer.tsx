'use client';

import { useState, useMemo, useRef, useEffect, useCallback } from 'react';
import { parseSong, renderSong } from 'chord-mark';
import { extractTextFromHTML, convertCustomFormatToChordmark, prepareSongForRendering, prepareSongForChordsWithMeta, removeRepeatBarIndicators } from './utils';
import ChordmarkPlayer from './ChordmarkPlayer';
import { useLineHighlighting } from './useLineHighlighting';
import { generateSlidesFromChordmark } from '../../src/components/slides/slideGenerators';
import TransposeControls from './TransposeControls';
import ChordmarkContent from './ChordmarkContent';
import { CHORDMARK_STYLES } from './chordmarkStyles';
import { sourceLineToSongLineIndex } from './chordUtils';

export { CHORDMARK_STYLES } from './chordmarkStyles';

export type ChordmarkViewMode = 'lyrics+chords' | 'lyrics' | 'chords' | 'one-line' | 'slides' | 'raw';

export const useChordmarkParser = (content: string) => {
  return useMemo<{ song: ReturnType<typeof parseSong> | null; error: string | null }>(() => {
    if (!content.trim()) {
      return { song: null, error: null };
    }

    try {
      let textToParse = content.trim();
      
      if (textToParse.startsWith('<') && textToParse.includes('>')) {
        textToParse = extractTextFromHTML(textToParse);
      }

      if (!textToParse) {
        return { song: null, error: null };
      }

      try {
        const parsed = parseSong(textToParse);
        return { song: removeRepeatBarIndicators(parsed), error: null };
      } catch (parseErr) {
        const firstError = parseErr instanceof Error ? parseErr.message : 'Unknown parsing error';
        const customResult = convertCustomFormatToChordmark(textToParse);
        if (customResult !== textToParse) {
          try {
            const parsedCustom = parseSong(customResult);
            return { song: removeRepeatBarIndicators(parsedCustom), error: null };
          } catch (customErr) {
            const customError = customErr instanceof Error ? customErr.message : 'Unknown parsing error';
            return { song: null, error: `Could not parse input. Original error: ${firstError}. After format conversion: ${customError}` };
          }
        }
        return { song: null, error: `Could not parse input as valid chordmark: ${firstError}` };
      }
    } catch (err) {
      return { song: null, error: err instanceof Error ? err.message : 'An error occurred during parsing' };
    }
  }, [content]);
};

let sharedDomParser: DOMParser | null = null;

const getDomParser = () => {
  if (sharedDomParser) {
    return sharedDomParser;
  }
  if (typeof window === 'undefined') {
    return null;
  }
  sharedDomParser = new DOMParser();
  return sharedDomParser;
};

const buildChordLineIndices = (parsedSong: ReturnType<typeof parseSong> | null): number[] => {
  if (!parsedSong?.allLines) {
    return [];
  }
  const indices: number[] = [];
  for (let i = 0; i < parsedSong.allLines.length; i++) {
    if (parsedSong.allLines[i].type === 'chord') {
      indices.push(i);
    }
  }
  return indices;
};

// Helper to add line index data attributes to rendered HTML
const addLineIndexAttributes = (html: string, chordLineIndices: number[]): string => {
  if (!html || chordLineIndices.length === 0) return html;
  
  const parser = getDomParser();
  if (!parser) {
    return html;
  }
  const doc = parser.parseFromString(html, 'text/html');
  
  // Get chord line elements only - these are the only ones we want to highlight
  const chordLineElements = doc.querySelectorAll('.cmChordLine, .cmChordLyricLine');
  
  // Map rendered chord elements to their source line indices
  // This assumes chord lines are rendered in order
  chordLineElements.forEach((element, renderIndex) => {
    if (renderIndex < chordLineIndices.length) {
      element.setAttribute('data-line-index', String(chordLineIndices[renderIndex]));
    }
  });
  
  return doc.body.innerHTML;
};

// Helper to add CSS class to bracket meta lines
const addBracketMetaClasses = (html: string): string => {
  if (!html) return html;
  
  const parser = getDomParser();
  if (!parser) {
    return html;
  }
  const doc = parser.parseFromString(html, 'text/html');
  
  // Find all lyric line elements and check by text content
  const lyricElements = doc.querySelectorAll('.cmLyricLine');
  lyricElements.forEach((element) => {
    const text = (element.textContent || '').trim();
    if (text.startsWith('[') && text.endsWith(']')) {
      element.classList.add('cmBracketMeta');
    }
  });
  
  return doc.body.innerHTML;
};

export const useChordmarkRenderer = (parsedSong: ReturnType<typeof parseSong> | null, transposeValue: number = 0) => {
  const songForRendering = useMemo(() => {
    if (!parsedSong) return null;
    return prepareSongForRendering(parsedSong);
  }, [parsedSong]);

  const songForChordsWithMeta = useMemo(() => {
    if (!parsedSong) return null;
    return prepareSongForChordsWithMeta(parsedSong);
  }, [parsedSong]);

  const chordLineIndices = useMemo(() => buildChordLineIndices(parsedSong), [parsedSong]);

  return useMemo(() => {
    if (!songForRendering) {
      return { htmlFull: '', htmlChordsOnly: '', htmlLyricsOnly: '', renderError: null };
    }

    try {
      let htmlFull = renderSong(songForRendering, { chartType: 'all', accidentalsType: 'auto', transposeValue });
      let htmlChordsOnly = songForChordsWithMeta 
        ? renderSong(songForChordsWithMeta, { chartType: 'all', alignChordsWithLyrics: false, accidentalsType: 'auto', transposeValue })
        : renderSong(songForRendering, { chartType: 'chords', alignChordsWithLyrics: false, accidentalsType: 'auto', transposeValue });
      let htmlLyricsOnly = renderSong(songForRendering, { chartType: 'lyrics', accidentalsType: 'auto', transposeValue });

      // Add line index attributes for highlighting
      htmlFull = addLineIndexAttributes(htmlFull, chordLineIndices);
      htmlChordsOnly = addLineIndexAttributes(htmlChordsOnly, chordLineIndices);
      htmlLyricsOnly = addLineIndexAttributes(htmlLyricsOnly, chordLineIndices);

      // Add bracket meta classes
      htmlFull = addBracketMetaClasses(htmlFull);
      htmlChordsOnly = addBracketMetaClasses(htmlChordsOnly);
      htmlLyricsOnly = addBracketMetaClasses(htmlLyricsOnly);

      return { htmlFull, htmlChordsOnly, htmlLyricsOnly, renderError: null };
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'An error occurred during rendering';
      return { htmlFull: '', htmlChordsOnly: '', htmlLyricsOnly: '', renderError: errorMsg };
    }
  }, [songForRendering, songForChordsWithMeta, chordLineIndices, transposeValue]);
};

const ChordmarkTabs = ({mode, onModeChange}: {mode: ChordmarkViewMode, onModeChange: (mode: ChordmarkViewMode) => void}) => {
  const tabs: {id: ChordmarkViewMode, label: string}[] = [
    { id: 'lyrics+chords', label: 'Lyrics + Chords' },
    { id: 'lyrics', label: 'Lyrics' },
    { id: 'chords', label: 'Chords' },
    { id: 'one-line', label: 'Side-by-Side' },
    { id: 'slides', label: 'Slides' },
    { id: 'raw', label: 'Raw' },
  ];

  return (
    <div className="flex gap-1 flex-wrap monospace">
      {tabs.map(tab => (
        <button
          key={tab.id}
          onClick={() => onModeChange(tab.id)}
          className={`px-2 py-0.5 text-xs ${mode === tab.id ? 'font-medium' : 'text-gray-500'}`}
        >
          {tab.label}
        </button>
      ))}
    </div>
  );
};

const ChordmarkRenderer = ({
  content,
  defaultMode = 'lyrics+chords',
  activeLineIndex = null,
  initialBpm = 90,
  initialTranspose = 0,
  print = false,
  renderedContent = null,
}: {
  content: string;
  defaultMode?: ChordmarkViewMode;
  activeLineIndex?: number | null;
  initialBpm?: number;
  initialTranspose?: number;
  print?: boolean;
  renderedContent?: {htmlFull?: string; htmlChordsOnly?: string; htmlLyricsOnly?: string; slides?: string; [key: string]: string | undefined} | null;
}) => {
  const [mode, setMode] = useState<ChordmarkViewMode>(() => {
    if (typeof window === 'undefined') return defaultMode;
    const saved = localStorage.getItem('chordmark-view-mode');
    if (saved && ['lyrics+chords', 'lyrics', 'chords', 'one-line', 'slides', 'raw'].includes(saved)) {
      return saved as ChordmarkViewMode;
    }
    return defaultMode;
  });
  const [transposeSteps, setTransposeSteps] = useState(initialTranspose);
  
  useEffect(() => {
    localStorage.setItem('chordmark-view-mode', mode);
  }, [mode]);
  
  useEffect(() => {
    setTransposeSteps(initialTranspose);
  }, [initialTranspose]);
  
  // Always parse for the player, but only render if we don't have cached content
  const parsedSong = useChordmarkParser(content);
  // Only use cached content if both initialTranspose and current transposeSteps are 0
  // (cached content is always rendered with transposeValue: 0)
  const shouldUseCachedContent = useMemo(() => Boolean(renderedContent) && initialTranspose === 0 && transposeSteps === 0, [renderedContent, initialTranspose, transposeSteps]);
  // Always render with current transposeSteps, even if we might use cached content (for when transposeSteps changes)
  const renderedOutputs = useChordmarkRenderer(parsedSong.song, transposeSteps);
  
  // Always generate slides client-side (they're cheap and can't be generated server-side easily)
  const slides = useMemo(() => {
    if (!content || !content.trim()) return [];
    return generateSlidesFromChordmark(content, { linesPerSlide: 10 });
  }, [content]);
  
  const chordLineIndices = useMemo(() => buildChordLineIndices(parsedSong.song), [parsedSong.song]);
  // Use cached content if available
  const finalOutputs = useMemo(() => {
    if (shouldUseCachedContent && renderedContent) {
      console.log('[ChordmarkRenderer] Using cached rendered content');
      return {
        htmlFull: addBracketMetaClasses(addLineIndexAttributes(renderedContent.htmlFull || '', chordLineIndices)),
        htmlChordsOnly: addBracketMetaClasses(addLineIndexAttributes(renderedContent.htmlChordsOnly || '', chordLineIndices)),
        htmlLyricsOnly: addBracketMetaClasses(addLineIndexAttributes(renderedContent.htmlLyricsOnly || '', chordLineIndices)),
        slides,
        renderError: null,
      };
    }
    return {
      ...renderedOutputs,
      slides,
    };
  }, [renderedContent, renderedOutputs, slides, shouldUseCachedContent, chordLineIndices]);
  
  const [currentLineIndex, setCurrentLineIndex] = useState<number | null>(null);
  const [bpm, setBpm] = useState<number>(initialBpm);
  const [playerStartLine, setPlayerStartLine] = useState(0);
  const [shouldAutoPlay, setShouldAutoPlay] = useState(false);
  const isSideBySide = mode === 'one-line';

  const contentRef = useRef<HTMLDivElement>(null);

  const error = parsedSong.error || finalOutputs.renderError;

  const lineCount = useMemo(() => content.split('\n').length, [content]);

  const handlePlayFromLine = useCallback((lineIndex: number) => {
    setPlayerStartLine(sourceLineToSongLineIndex(parsedSong.song, content, lineIndex));
    setShouldAutoPlay(true);
  }, [parsedSong.song, content]);

  // Memoized line numbers to avoid re-rendering on every content change
  const lineNumbers = useMemo(() => {
    return Array.from({ length: lineCount }, (_, index) => (
      <div
        key={index}
        className="relative group flex items-center"
        style={{ height: '16px', lineHeight: '16px' }}
      >
          <button
            onClick={() => handlePlayFromLine(index)}
            className="absolute left-0 w-4 opacity-0 group-hover:opacity-100 transition-opacity px-1 text-blue-400 hover:text-blue-300 text-xs"
            title={`Play from line ${index + 1}`}
            style={{ fontSize: '12px' }}
          >
            ▶
          </button>
      </div>
    ));
  }, [lineCount, handlePlayFromLine]);

  // Apply line highlighting
  const lineToHighlight = activeLineIndex ?? currentLineIndex;
  useLineHighlighting(contentRef, lineToHighlight);

  return (
    <div>
      <style dangerouslySetInnerHTML={{ __html: CHORDMARK_STYLES }} />
      {!print && <ChordmarkPlayer 
        parsedSong={parsedSong.song} 
        onLineChange={setCurrentLineIndex}
        bpm={bpm}
        onBpmChange={setBpm}
        startLine={playerStartLine}
        onStartLineChange={setPlayerStartLine}
        autoPlay={shouldAutoPlay}
        onAutoPlayComplete={() => setShouldAutoPlay(false)}
        transposeSteps={transposeSteps}
      />}
      {error && mode !== 'raw' && (
        <div className="mb-2 p-1 bg-red-100 text-red-800 text-xs">{error}</div>
      )}
      <div className="flex items-center justify-between mb-2">
        <ChordmarkTabs mode={mode} onModeChange={setMode} />
        <TransposeControls value={transposeSteps} onChange={setTransposeSteps} />
      </div>
      <div className="flex relative" style={{ maxWidth: isSideBySide ? 'none' : '800px' }}>
        {!print && <div className="flex flex-col w-6">
          {lineNumbers}
        </div>}
        <div ref={contentRef} className={`print:text-black text-gray-200 p-2 flex-1`}>
          <ChordmarkContent error={error} content={content} mode={mode} finalOutputs={finalOutputs} />
        </div>
      </div>
    </div>
  );
};

export default ChordmarkRenderer;
