'use client';

import { useState, useMemo, useRef, useEffect, useCallback, type MouseEvent, type ReactNode } from 'react';
import { parseSong, renderSong } from 'chord-mark';
import { extractTextFromHTML, convertCustomFormatToChordmark, prepareSongForRendering, prepareSongForChordsWithMeta, removeRepeatBarIndicators } from './utils';
import ChordmarkPlayer from './ChordmarkPlayer';
import { useLineHighlighting } from './useLineHighlighting';
import { generateSlidesFromChordmark } from '../../src/components/slides/slideGenerators';
import TransposeControls from './TransposeControls';
import ChordmarkContent from './ChordmarkContent';
import { CHORDMARK_STYLES } from './chordmarkStyles';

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

type HtmlTransform = (doc: Document) => void;

const transformHtml = (html: string, ...transforms: HtmlTransform[]): string => {
  if (!html) return html;
  const parser = getDomParser();
  if (!parser) {
    return html;
  }
  const doc = parser.parseFromString(html, 'text/html');
  transforms.forEach(transform => transform(doc));
  return doc.body.innerHTML;
};

// Tags each rendered chord line with its source line index, so playback can highlight it
// and "play from here" buttons know where to start. Assumes chord lines render in source order.
const tagChordLineIndices = (chordLineIndices: number[]): HtmlTransform => (doc) => {
  doc.querySelectorAll('.cmChordLine, .cmChordLyricLine').forEach((element, renderIndex) => {
    if (renderIndex < chordLineIndices.length) {
      element.setAttribute('data-line-index', String(chordLineIndices[renderIndex]));
    }
  });
};

const tagBracketMetaLines: HtmlTransform = (doc) => {
  doc.querySelectorAll('.cmLyricLine').forEach((element) => {
    const text = (element.textContent || '').trim();
    if (text.startsWith('[') && text.endsWith(']')) {
      element.classList.add('cmBracketMeta');
    }
  });
};

const taggedLineIndex = (element: Element | null | undefined) => element?.querySelector('[data-line-index]')?.getAttribute('data-line-index') ?? null;

// A chord line plays from itself, the lyric line under it plays from those same chords,
// and a section label plays from the section's first chords. Other lines get no button.
const insertPlayFromLineButtons: HtmlTransform = (doc) => {
  const lines = Array.from(doc.querySelectorAll('.cmSong .cmLine'));
  lines.forEach((line, index) => {
    const ownLineIndex = taggedLineIndex(line);
    const isLyricLine = !ownLineIndex && Boolean(line.querySelector('.cmLyricLine'));
    const isSectionLabel = Boolean(line.querySelector('.cmSectionLabel'));
    const playFromLineIndex = ownLineIndex
      ?? (isLyricLine ? taggedLineIndex(lines[index - 1]) : null)
      ?? (isSectionLabel ? taggedLineIndex(line.closest('.cmSection')) : null);
    if (playFromLineIndex === null) return;

    const button = doc.createElement('button');
    button.type = 'button';
    button.className = 'cmPlayFromLine';
    button.setAttribute('data-play-from-line', playFromLineIndex);
    button.setAttribute('aria-label', 'Play from here');
    if (isLyricLine) button.setAttribute('data-repeats-line-above', '');
    line.prepend(button);
  });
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

      const tagChordLines = tagChordLineIndices(chordLineIndices);
      htmlFull = transformHtml(htmlFull, tagChordLines, tagBracketMetaLines);
      htmlChordsOnly = transformHtml(htmlChordsOnly, tagChordLines, tagBracketMetaLines);
      htmlLyricsOnly = transformHtml(htmlLyricsOnly, tagChordLines, tagBracketMetaLines);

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
    <div className="flex gap-1 flex-wrap monospace -ml-2">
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
  playerTrailingControls,
}: {
  content: string;
  defaultMode?: ChordmarkViewMode;
  activeLineIndex?: number | null;
  initialBpm?: number;
  initialTranspose?: number;
  print?: boolean;
  renderedContent?: {htmlFull?: string; htmlChordsOnly?: string; htmlLyricsOnly?: string; slides?: string; [key: string]: string | undefined} | null;
  playerTrailingControls?: ReactNode;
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
    let outputs = renderedOutputs;
    if (shouldUseCachedContent && renderedContent) {
      console.log('[ChordmarkRenderer] Using cached rendered content');
      // Cached content is stored undecorated, so tag it the same way as freshly rendered content
      const decorate = (html: string | undefined) => transformHtml(html || '', tagChordLineIndices(chordLineIndices), tagBracketMetaLines);
      outputs = {
        htmlFull: decorate(renderedContent.htmlFull),
        htmlChordsOnly: decorate(renderedContent.htmlChordsOnly),
        htmlLyricsOnly: decorate(renderedContent.htmlLyricsOnly),
        renderError: null,
      };
    }
    if (print) {
      return { ...outputs, slides };
    }
    return {
      ...outputs,
      htmlFull: transformHtml(outputs.htmlFull, insertPlayFromLineButtons),
      htmlChordsOnly: transformHtml(outputs.htmlChordsOnly, insertPlayFromLineButtons),
      slides,
    };
  }, [renderedContent, renderedOutputs, slides, shouldUseCachedContent, chordLineIndices, print]);
  
  const [currentLineIndex, setCurrentLineIndex] = useState<number | null>(null);
  const [bpm, setBpm] = useState<number>(initialBpm);
  const [playerStartLine, setPlayerStartLine] = useState(0);
  const [shouldAutoPlay, setShouldAutoPlay] = useState(false);
  const isSideBySide = mode === 'one-line';

  const contentRef = useRef<HTMLDivElement>(null);

  const error = parsedSong.error || finalOutputs.renderError;
  const hasPlayFromLineButtons = !print && !error && (mode === 'lyrics+chords' || mode === 'chords' || mode === 'one-line');

  const [isLineGutterRevealed, setIsLineGutterRevealed] = useState(false);
  const revealLineGutter = useCallback(() => setIsLineGutterRevealed(true), []);

  const handleContentClick = useCallback((event: MouseEvent<HTMLDivElement>) => {
    const button = (event.target as HTMLElement).closest<HTMLElement>('[data-play-from-line]');
    if (!button) return;
    setPlayerStartLine(Number(button.dataset.playFromLine));
    setShouldAutoPlay(true);
    setIsLineGutterRevealed(true);
  }, []);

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
        onPlay={revealLineGutter}
        transposeSteps={transposeSteps}
        trailingControls={playerTrailingControls}
      />}
      {error && mode !== 'raw' && (
        <div className="mb-2 p-1 bg-red-100 text-red-800 text-xs">{error}</div>
      )}
      <div className="flex items-center justify-between mb-2">
        <ChordmarkTabs mode={mode} onModeChange={setMode} />
        <TransposeControls value={transposeSteps} onChange={setTransposeSteps} />
      </div>
      <div
        ref={contentRef}
        onClick={handleContentClick}
        data-revealed={isLineGutterRevealed}
        className={`print:text-black text-gray-200 py-2 ${hasPlayFromLineButtons ? 'cmLineGutter' : ''}`}
        style={{ maxWidth: isSideBySide ? 'none' : '800px' }}
      >
        <ChordmarkContent error={error} content={content} mode={mode} finalOutputs={finalOutputs} />
      </div>
    </div>
  );
};

export default ChordmarkRenderer;
