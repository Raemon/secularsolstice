'use client';

import { segmentButtonClass } from '../components/toolbarButtonClass';
import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useChordmarkParser, useChordmarkRenderer, CHORDMARK_STYLES } from './ChordmarkRenderer';
import ChordmarkPlayer from './ChordmarkPlayer';
import ChordButtons from '../chord-player/ChordButtons';
import { useLineHighlighting } from './useLineHighlighting';
import Link from 'next/link';
import SlideDisplay from '../../src/components/slides/SlideDisplay';
import { generateSlidesFromChordmark } from '../../src/components/slides/slideGenerators';
import TransposeControls from './TransposeControls';

interface ChordmarkEditorProps {
  value: string;
  onChange: (value: string) => void;
  showSyntaxHelp?: boolean;
  bpm?: number;
  autosaveKey?: string;
  versionCreatedAt?: string;
  initialTranspose?: number;
  onTransposeChange?: (transpose: number) => void;
  initialPreviewMode?: PreviewMode;
}

export type PreviewMode = 'full' | 'chords' | 'lyrics' | 'side-by-side' | 'slides';

type AutosaveSnapshot = {
  value: string;
  savedAt: string;
};

const ChordmarkEditor = ({ value, onChange, showSyntaxHelp = false, bpm, autosaveKey, versionCreatedAt, initialTranspose = 0, onTransposeChange, initialPreviewMode = 'full' }: ChordmarkEditorProps) => {
  const [debouncedValue, setDebouncedValue] = useState(value);
  const [error, setError] = useState<string | null>(null);
  const [previewMode, setPreviewMode] = useState<PreviewMode>(initialPreviewMode);
  const [currentLineIndex, setCurrentLineIndex] = useState<number | null>(null);
  const [pendingAutosave, setPendingAutosave] = useState<AutosaveSnapshot | null>(null);
  const [playerStartLine, setPlayerStartLine] = useState(0);
  const [shouldAutoPlay, setShouldAutoPlay] = useState(false);
  const [transposeSteps, setTransposeSteps] = useState(initialTranspose);
  const previewRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const autosaveStorageKey = `chordmark-editor:${autosaveKey || 'default'}`;
  
  const lineCount = useMemo(() => value.split('\n').length, [value]);

  const persistAutosaveSnapshot = useCallback((snapshot: AutosaveSnapshot) => {
    if (typeof window === 'undefined') {
      return;
    }
    try {
      window.localStorage.setItem(autosaveStorageKey, JSON.stringify(snapshot));
    } catch {
      // ignore storage errors
    }
  }, [autosaveStorageKey]);

  const loadAutosaveSnapshot = useCallback((): AutosaveSnapshot | null => {
    if (typeof window === 'undefined') {
      return null;
    }
    try {
      const storedValue = window.localStorage.getItem(autosaveStorageKey);
      if (!storedValue) {
        return null;
      }
      return JSON.parse(storedValue) as AutosaveSnapshot;
    } catch {
      return null;
    }
  }, [autosaveStorageKey]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedValue(value);
    }, 500);

    return () => clearTimeout(timer);
  }, [value]);

  useEffect(() => {
    setTransposeSteps(initialTranspose);
  }, [initialTranspose]);

  const handleTransposeChange = (newTranspose: number) => {
    setTransposeSteps(newTranspose);
    onTransposeChange?.(newTranspose);
  };

  const parsedSong = useChordmarkParser(debouncedValue);
  const renderedOutputs = useChordmarkRenderer(parsedSong.song, transposeSteps);
  
  // Generate slides separately (client-side only)
  const slides = useMemo(() => {
    if (!debouncedValue || !debouncedValue.trim()) return [];
    return generateSlidesFromChordmark(debouncedValue, { linesPerSlide: 10 });
  }, [debouncedValue]);

  useEffect(() => {
    setError(parsedSong.error || renderedOutputs.renderError);
  }, [parsedSong.error, renderedOutputs.renderError]);

  useEffect(() => {
    const payload: AutosaveSnapshot = {
      value: debouncedValue,
      savedAt: new Date().toISOString(),
    };
    persistAutosaveSnapshot(payload);
  }, [debouncedValue, persistAutosaveSnapshot]);

  useEffect(() => {
    if (!versionCreatedAt) {
      setPendingAutosave(null);
      return;
    }
    const parsed = loadAutosaveSnapshot();
    if (!parsed?.savedAt) {
      setPendingAutosave(null);
      return;
    }
    const savedAtMs = new Date(parsed.savedAt).getTime();
    const createdAtMs = new Date(versionCreatedAt).getTime();
    if (Number.isNaN(savedAtMs) || Number.isNaN(createdAtMs)) {
      setPendingAutosave(null);
      return;
    }
    if (savedAtMs > createdAtMs && parsed.value !== value) {
      setPendingAutosave(parsed);
    } else {
      setPendingAutosave(null);
    }
  }, [versionCreatedAt, value, loadAutosaveSnapshot]);

  const handleRestoreAutosave = () => {
    if (!pendingAutosave) {
      return;
    }
    onChange(pendingAutosave.value);
    setPendingAutosave(null);
  };

  const handleDismissAutosave = () => {
    setPendingAutosave(null);
  };

  const handlePlayFromLine = useCallback((lineIndex: number) => {
    setPlayerStartLine(lineIndex);
    setShouldAutoPlay(true);
  }, []);

  // Memoized line numbers to avoid re-rendering on every keystroke
  const lineNumbers = useMemo(() => {
    return Array.from({ length: lineCount }, (_, index) => (
      <div
        key={index}
        className="relative group flex items-center"
        style={{ height: 'var(--chart-line-height)', lineHeight: 'var(--chart-line-height)' }}
      >
        <button
          onClick={() => handlePlayFromLine(index)}
          className="absolute left-0 opacity-0 group-hover:opacity-100 transition-opacity px-1 text-blue-400 hover:text-blue-300 text-xs"
          title={`Play from line ${index + 1}`}
        >
          ▶
        </button>
        <span className="text-gray-400 text-xs pr-1 pl-5 select-none" style={{ minWidth: '40px', textAlign: 'right' }}>
          {index + 1}
        </span>
      </div>
    ));
  }, [lineCount, handlePlayFromLine]);

  // Apply line highlighting to preview
  useLineHighlighting(previewRef, currentLineIndex);

  const getPreviewContent = () => {
    if (previewMode === 'side-by-side') {
      return null; // Side-by-side uses custom layout
    }
    
    switch (previewMode) {
      case 'chords':
        return renderedOutputs.htmlChordsOnly;
      case 'lyrics':
        return renderedOutputs.htmlLyricsOnly;
      case 'full':
      default:
        return renderedOutputs.htmlFull;
    }
  };

  const previewContent = getPreviewContent();

  return (
    <div className="space-y-2">
      <style dangerouslySetInnerHTML={{ __html: CHORDMARK_STYLES }} />
      
      {showSyntaxHelp && (
        <div className="pb-2 text-xs leading-relaxed text-gray-300">
          <div className="font-semibold mb-1 text-white">Chordmark Syntax:</div>
          <div className="space-y-0.5">
            <div><strong>Chords:</strong> Use bars <code>|C|G|Am|F|</code> or chord names <code>C G Am F</code></div>
            <div><strong>Lyrics:</strong> Plain text lines. Use <code>_</code> to align chords with lyrics</div>
            <div><strong>Sections:</strong> <code>#v</code> (verse), <code>#c</code> (chorus), <code>#b</code> (bridge), <code>#i</code> (intro), <code>#o</code> (outro)</div>
          </div>
          <div><Link className="text-link hover:underline" href="https://chordmark.netlify.app/docs/reference/chords">Chordmark Syntax Documentation</Link></div>
        </div>
      )}

      {error && (
        <div className="p-2 bg-red-100 text-red-800 text-xs">
          {error}
        </div>
      )}

      {pendingAutosave && (
        <div className="flex items-center gap-4 p-2 text-xs ">
          <div onClick={handleRestoreAutosave} className="cursor-pointer">
            Restore changes from {new Date(pendingAutosave.savedAt).toLocaleString()}?
          </div>
          <div onClick={handleDismissAutosave} className="cursor-pointer text-gray-400">X</div>
        </div>
      )}

        <ChordmarkPlayer 
          parsedSong={parsedSong.song}
          onLineChange={setCurrentLineIndex}
          bpm={bpm}
          startLine={playerStartLine}
          onStartLineChange={setPlayerStartLine}
          autoPlay={shouldAutoPlay}
          onAutoPlayComplete={() => setShouldAutoPlay(false)}
          transposeSteps={transposeSteps}
        />

      <ChordButtons startCollapsed />
      <div className="flex w-full items-center justify-between">
          <h3 className="text-xs font-semibold mb-1 text-gray-400 hidden sm:block">Chordmark Input</h3>
          <div className="flex items-center justify-between mb-1">
          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex gap-1 flex-wrap">
              <button
                onClick={() => setPreviewMode('full')}
                className={segmentButtonClass(previewMode === 'full')}
              >
                Full
              </button>
              <button
                onClick={() => setPreviewMode('side-by-side')}
                className={segmentButtonClass(previewMode === 'side-by-side')}
              >
                Side-by-Side
              </button>
              <button
                onClick={() => setPreviewMode('chords')}
                className={segmentButtonClass(previewMode === 'chords')}
              >
                Chords
              </button>
              <button
                onClick={() => setPreviewMode('lyrics')}
                className={segmentButtonClass(previewMode === 'lyrics')}
              >
                Lyrics
              </button>
              <button
                onClick={() => setPreviewMode('slides')}
                className={segmentButtonClass(previewMode === 'slides')}
              >
                Slides
              </button>
              </div>
              <TransposeControls value={transposeSteps} onChange={handleTransposeChange} />
            </div>
          </div>
        </div>

      <div className="flex flex-col md:flex-row gap-3 max-w-full overflow-hidden">
        <div className="flex-1 min-w-0">
          <div className="flex flex-1 border border-white/15 rounded-md overflow-hidden relative" style={{ maxWidth: '800px' }}>
            <div className="flex flex-col bg-white/5 border-r border-white/10 pt-2">
              {lineNumbers}
            </div>
            <textarea
              ref={textareaRef}
              value={value}
              onChange={(e) => onChange(e.target.value)}
              placeholder="Enter chordmark notation..."
              className="flex-1 pt-2 px-2 pb-0 bg-black text-chart font-mono min-h-[300px] whitespace-pre flex-grow border-0 outline-none scrollbar-hide"
              style={{ lineHeight: 'var(--chart-line-height)', resize: 'none' }}
            />
          </div>
        </div>

        <div className="flex-1 min-w-0">
          <div ref={previewRef} className="flex-1 p-2 border border-white/15 rounded-md overflow-auto min-h-[120px] scrollbar-hide text-chart font-mono h-full">
            {previewMode === 'slides' && <SlideDisplay slides={slides} />}
            {previewMode === 'side-by-side' && (
              renderedOutputs.htmlChordsOnly || renderedOutputs.htmlLyricsOnly ? (
                <div className="flex gap-4 h-full">
                  <div className="flex-0 min-w-0">
                    <div className="text-gray-400 mb-1 text-xs">Chords</div>
                    <div className="styled-chordmark" dangerouslySetInnerHTML={{ __html: renderedOutputs.htmlChordsOnly || '' }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-gray-400 mb-1 text-xs">Lyrics</div>
                    <div className="styled-chordmark" dangerouslySetInnerHTML={{ __html: renderedOutputs.htmlLyricsOnly || '' }} />
                  </div>
                </div>
              ) : (
                <div className="text-gray-400">Enter chordmark to see preview</div>
              )
            )}
            {previewMode === 'full' && (
              <div className="styled-chordmark">
                {previewContent ? (
                  <div dangerouslySetInnerHTML={{ __html: previewContent }} />
                ) : (
                  <div className="text-gray-400">Enter chordmark to see preview</div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ChordmarkEditor;

