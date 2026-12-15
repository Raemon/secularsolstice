'use client';

import { useState, useMemo, useRef, useEffect, useCallback, type MouseEvent, type ReactNode } from 'react';
import { parseSong } from 'chord-mark';
import { extractTextFromHTML, convertCustomFormatToChordmark, prepareSongForRendering, prepareSongForChordsWithMeta, removeRepeatBarIndicators, renderSongWithoutMutating } from './utils';
import ChordmarkPlayer from './ChordmarkPlayer';
import { useLineHighlighting } from './useLineHighlighting';
import { generateSlidesFromChordmark } from '../../src/components/slides/slideGenerators';
import TransposeControls from './TransposeControls';
import { extractChordEvents } from './chordUtils';
import ChordmarkContent from './ChordmarkContent';
import { CHORDMARK_STYLES } from './chordmarkStyles';
import ViewModeSelect from '../components/ViewModeSelect';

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

type RenderedChordLine = { lineIndex: number; repeatedLineIndices: number[] };

// chord-mark keeps every pass of a multiplied section ("#c x2") in allLines but renders the
// section once, so each hidden repeat is attached to the rendered chord line it replays.
const buildRenderedChordLines = (parsedSong: ReturnType<typeof parseSong> | null): RenderedChordLine[] => {
  const renderedChordLines: RenderedChordLine[] = [];
  let sectionStart = 0;
  let positionInRepeat = 0;
  (parsedSong?.allLines ?? []).forEach((line, lineIndex) => {
    if (line.type === 'sectionLabel') {
      if (line.isFromSectionMultiply) {
        positionInRepeat = 0;
      } else {
        sectionStart = renderedChordLines.length;
      }
      return;
    }
    if (line.type !== 'chord') return;
    if (line.isFromSectionMultiply) {
      renderedChordLines[sectionStart + positionInRepeat]?.repeatedLineIndices.push(lineIndex);
      positionInRepeat++;
    } else {
      renderedChordLines.push({ lineIndex, repeatedLineIndices: [] });
    }
  });
  return renderedChordLines;
};

type HtmlTransform = (doc: Document) => void;

const CHORD_LINE_SELECTOR = '.cmChordLine, .cmChordLyricLine';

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
const tagChordLines = (chordLines: RenderedChordLine[]): HtmlTransform => (doc) => {
  doc.querySelectorAll(CHORD_LINE_SELECTOR).forEach((element, renderIndex) => {
    const chordLine = chordLines[renderIndex];
    if (!chordLine) return;
    element.setAttribute('data-line-index', String(chordLine.lineIndex));
    if (chordLine.repeatedLineIndices.length > 0) {
      element.setAttribute('data-repeated-line-indices', chordLine.repeatedLineIndices.join(' '));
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

// A lone measure renders as "|C |"; the bars only help when they separate measures.
const tagSingleMeasureLines: HtmlTransform = (doc) => {
  doc.querySelectorAll(CHORD_LINE_SELECTOR).forEach((element) => {
    if (element.querySelectorAll('.cmBarSeparator').length <= 2) {
      element.classList.add('cmSingleMeasure');
    }
  });
};

const decorateRenderedHtml = (html: string, chordLines: RenderedChordLine[]) => transformHtml(html, tagChordLines(chordLines), tagBracketMetaLines, tagSingleMeasureLines);

const taggedLineIndex = (element: Element | null | undefined) => element?.querySelector('[data-line-index]')?.getAttribute('data-line-index') ?? null;

const lineText = (line: Element) => (line.textContent || '').replace(/\s+/g, ' ').trim();

// A chord line plays from itself, the lyric line under it plays from those same chords,
// and a section label plays from the section's first chords. Other lines get no button.
const insertPlayFromLineButtons: HtmlTransform = (doc) => {
  const lines = Array.from(doc.querySelectorAll('.cmSong .cmLine'));
  lines.forEach((line, index) => {
    const ownLineIndex = taggedLineIndex(line);
    const isLyricLine = (candidate: Element | undefined) => Boolean(candidate?.querySelector('.cmLyricLine')) && !taggedLineIndex(candidate);
    const isSectionLabel = Boolean(line.querySelector('.cmSectionLabel'));
    const repeatsLineAbove = isLyricLine(line) && Boolean(taggedLineIndex(lines[index - 1]));
    const playFromLineIndex = ownLineIndex
      ?? (repeatsLineAbove ? taggedLineIndex(lines[index - 1]) : null)
      ?? (isSectionLabel ? taggedLineIndex(line.closest('.cmSection')) : null);
    if (playFromLineIndex === null) return;

    const button = doc.createElement('button');
    button.type = 'button';
    button.className = 'cmPlayFromLine';
    button.setAttribute('data-play-from-line', playFromLineIndex);
    if (repeatsLineAbove) {
      // Same action as the chord line's own button, so keep it out of the tab order and the accessibility tree
      button.setAttribute('data-repeats-line-above', '');
      button.setAttribute('tabindex', '-1');
      button.setAttribute('aria-hidden', 'true');
    } else {
      const lyricsBelow = !isSectionLabel && isLyricLine(lines[index + 1]) ? lineText(lines[index + 1]) : '';
      button.setAttribute('aria-label', isSectionLabel ? `Play from ${lineText(line)}` : `Play from "${lyricsBelow || lineText(line)}"`);
    }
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

  const chordLines = useMemo(() => buildRenderedChordLines(parsedSong), [parsedSong]);

  return useMemo(() => {
    if (!songForRendering) {
      return { htmlFull: '', htmlChordsOnly: '', htmlLyricsOnly: '', renderError: null };
    }

    try {
      let htmlFull = renderSongWithoutMutating(songForRendering, { chartType: 'all', accidentalsType: 'auto', transposeValue });
      let htmlChordsOnly = songForChordsWithMeta 
        ? renderSongWithoutMutating(songForChordsWithMeta, { chartType: 'all', alignChordsWithLyrics: false, accidentalsType: 'auto', transposeValue })
        : renderSongWithoutMutating(songForRendering, { chartType: 'chords', alignChordsWithLyrics: false, accidentalsType: 'auto', transposeValue });
      let htmlLyricsOnly = renderSongWithoutMutating(songForRendering, { chartType: 'lyrics', accidentalsType: 'auto', transposeValue });

      htmlFull = decorateRenderedHtml(htmlFull, chordLines);
      htmlChordsOnly = decorateRenderedHtml(htmlChordsOnly, chordLines);
      htmlLyricsOnly = decorateRenderedHtml(htmlLyricsOnly, chordLines);

      return { htmlFull, htmlChordsOnly, htmlLyricsOnly, renderError: null };
    } catch (err) {
      const errorMsg = err instanceof Error ? err.message : 'An error occurred during rendering';
      return { htmlFull: '', htmlChordsOnly: '', htmlLyricsOnly: '', renderError: errorMsg };
    }
  }, [songForRendering, songForChordsWithMeta, chordLines, transposeValue]);
};

const VIEW_MODES: {id: ChordmarkViewMode, label: string}[] = [
  { id: 'lyrics+chords', label: 'Lyrics + Chords' },
  { id: 'lyrics', label: 'Lyrics' },
  { id: 'chords', label: 'Chords' },
  { id: 'one-line', label: 'Side-by-Side' },
  { id: 'slides', label: 'Slides' },
  { id: 'raw', label: 'Raw' },
];

const ChordmarkRenderer = ({
  content,
  defaultMode = 'lyrics+chords',
  activeLineIndex = null,
  initialBpm = 90,
  initialTranspose = 0,
  print = false,
  renderedContent = null,
  playerTrailingControls,
  withoutPlayer,
  leadingViewControls,
}: {
  content: string;
  defaultMode?: ChordmarkViewMode;
  activeLineIndex?: number | null;
  initialBpm?: number;
  initialTranspose?: number;
  print?: boolean;
  renderedContent?: {htmlFull?: string; htmlChordsOnly?: string; htmlLyricsOnly?: string; slides?: string; [key: string]: string | undefined} | null;
  /** Shown at the end of the player bar. */
  playerTrailingControls?: ReactNode;
  /** Shown instead when there is no player bar: next to transpose in print mode, in the bar's place for a song with no chords. */
  withoutPlayer?: ReactNode;
  /** Shown before the view dropdown, when chordmark is itself one view of something else. */
  leadingViewControls?: ReactNode;
}) => {
  const [mode, setMode] = useState<ChordmarkViewMode>(() => {
    if (typeof window === 'undefined') return defaultMode;
    const saved = localStorage.getItem('chordmark-view-mode');
    if (saved && VIEW_MODES.some(viewMode => viewMode.id === saved)) {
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
  
  // Use cached content if available
  const finalOutputs = useMemo(() => {
    let outputs = renderedOutputs;
    if (shouldUseCachedContent && renderedContent) {
      console.log('[ChordmarkRenderer] Using cached rendered content');
      // Cached content is stored undecorated, so tag it the same way as freshly rendered content
      const chordLines = buildRenderedChordLines(parsedSong.song);
      outputs = {
        htmlFull: decorateRenderedHtml(renderedContent.htmlFull || '', chordLines),
        htmlChordsOnly: decorateRenderedHtml(renderedContent.htmlChordsOnly || '', chordLines),
        htmlLyricsOnly: decorateRenderedHtml(renderedContent.htmlLyricsOnly || '', chordLines),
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
  }, [renderedContent, renderedOutputs, slides, shouldUseCachedContent, parsedSong.song, print]);
  
  const [currentLineIndex, setCurrentLineIndex] = useState<number | null>(null);
  const [bpm, setBpm] = useState<number>(initialBpm);
  const [playerStartLine, setPlayerStartLine] = useState(0);
  const [shouldAutoPlay, setShouldAutoPlay] = useState(false);
  const isSideBySide = mode === 'one-line';
  const hasPlayerBar = useMemo(() => !print && extractChordEvents(parsedSong.song).length > 0, [print, parsedSong.song]);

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

  const transposeControls = <TransposeControls value={transposeSteps} onChange={setTransposeSteps} />;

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
        extraControls={transposeControls}
        trailingControls={playerTrailingControls}
        withoutChords={withoutPlayer}
      />}
      {error && mode !== 'raw' && (
        <div className="mb-2 p-1 bg-red-100 text-red-800 text-xs">{error}</div>
      )}
      <div className="flex items-start sm:items-center justify-between gap-2 mb-2">
        <div className="flex flex-wrap items-center gap-2">
          {leadingViewControls}
          <ViewModeSelect value={mode} options={VIEW_MODES} onChange={setMode} />
        </div>
        {!hasPlayerBar && (
          <div className="flex items-center gap-4">
            {transposeControls}
            {print && withoutPlayer}
          </div>
        )}
      </div>
      <div
        ref={contentRef}
        onClick={handleContentClick}
        data-revealed={isLineGutterRevealed}
        className={`print:text-black text-gray-200 py-2 max-lg:overflow-x-auto print:overflow-visible ${hasPlayFromLineButtons ? 'cmLineGutter' : ''}`}
        style={{ maxWidth: isSideBySide ? 'none' : '800px' }}
      >
        <ChordmarkContent error={error} content={content} mode={mode} finalOutputs={finalOutputs} />
      </div>
    </div>
  );
};

export default ChordmarkRenderer;
