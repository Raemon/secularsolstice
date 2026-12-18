'use client';

import InlineSelect from '../components/InlineSelect';
import CaretDown from '../components/CaretDown';
import { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { useChordmarkParser, useChordmarkRenderer, CHORDMARK_STYLES } from './ChordmarkRenderer';
import ChordmarkPlayer from './ChordmarkPlayer';
import ChordButtons from '../chord-player/ChordButtons';
import { useLineHighlighting } from './useLineHighlighting';
import Link from 'next/link';
import SlideDisplay from '../../src/components/slides/SlideDisplay';
import { generateSlidesFromChordmark } from '../../src/components/slides/slideGenerators';
import TransposeControls from './TransposeControls';
import ResizableSplit from './ResizableSplit';
import PlayableTextarea from './PlayableTextarea';
import { sanitizeHtml } from '@/lib/sanitizeHtml';

interface ChordmarkEditorProps {
  value: string;
  onChange: (value: string) => void;
  bpm?: number;
  autosaveKey?: string;
  versionCreatedAt?: string;
  initialTranspose?: number;
  onTransposeChange?: (transpose: number) => void;
  initialPreviewMode?: PreviewMode;
}

export type PreviewMode = 'full' | 'chords' | 'lyrics' | 'side-by-side' | 'slides';

const PREVIEW_MODE_CHOICES: { value: PreviewMode; label: string }[] = [
  { value: 'full', label: 'Full' },
  { value: 'side-by-side', label: 'Side-by-side' },
  { value: 'chords', label: 'Chords' },
  { value: 'lyrics', label: 'Lyrics' },
  { value: 'slides', label: 'Slides' },
];

const EXAMPLE_CHORDMARK = `#v
C G
_Here comes the _sun, and
Am F
_here comes the _light
#c
F G C
_Brighter _than to_day`;

const SyntaxHelp = () => (
  <div className="text-xs leading-relaxed text-gray-300 space-y-0.5">
    <div><strong>Chords:</strong> Use bars <code>|C|G|Am|F|</code> or chord names <code>C G Am F</code></div>
    <div><strong>Lyrics:</strong> Plain text lines. Use <code>_</code> to align chords with lyrics</div>
    <div><strong>Sections:</strong> <code>#v</code> (verse), <code>#c</code> (chorus), <code>#b</code> (bridge), <code>#i</code> (intro), <code>#o</code> (outro)</div>
    <div><Link className="text-link hover:underline" href="https://chordmark.netlify.app/docs/reference/chords">Chordmark syntax documentation</Link></div>
  </div>
);

type AutosaveSnapshot = {
  value: string;
  savedAt: string;
};

const ChordmarkEditor = ({ value, onChange, bpm, autosaveKey, versionCreatedAt, initialTranspose = 0, onTransposeChange, initialPreviewMode = 'full' }: ChordmarkEditorProps) => {
  const [debouncedValue, setDebouncedValue] = useState(value);
  const [error, setError] = useState<string | null>(null);
  const [previewMode, setPreviewMode] = useState<PreviewMode>(initialPreviewMode);
  const [currentLineIndex, setCurrentLineIndex] = useState<number | null>(null);
  const [pendingAutosave, setPendingAutosave] = useState<AutosaveSnapshot | null>(null);
  const [playerStartLine, setPlayerStartLine] = useState(0);
  const [shouldAutoPlay, setShouldAutoPlay] = useState(false);
  const [transposeSteps, setTransposeSteps] = useState(initialTranspose);
  const [showTools, setShowTools] = useState(false);
  const [isMounted, setIsMounted] = useState(false);
  useEffect(() => setIsMounted(true), []);
  const previewRef = useRef<HTMLDivElement>(null);
  const autosaveStorageKey = `chordmark-editor:${autosaveKey || 'default'}`;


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
  const exampleSong = useChordmarkParser(EXAMPLE_CHORDMARK);
  const exampleOutputs = useChordmarkRenderer(exampleSong.song);
  const examplePreview = (
    <div aria-hidden="true" className="styled-chordmark opacity-35 pointer-events-none select-none" dangerouslySetInnerHTML={{ __html: isMounted ? exampleOutputs.htmlFull || '' : '' }} />
  );
  
  // Generate slides separately (client-side only)
  const slides = useMemo(() => {
    if (!debouncedValue || !debouncedValue.trim()) return [];
    return generateSlidesFromChordmark(debouncedValue, { linesPerSlide: 10 });
  }, [debouncedValue]);

  useEffect(() => {
    setError(parsedSong.error || renderedOutputs.renderError);
  }, [parsedSong.error, renderedOutputs.renderError]);

  // Read the saved draft once, before the persist effect below can overwrite it.
  const loadedValueRef = useRef(value);
  const draftCheckedRef = useRef(false);
  useEffect(() => {
    if (draftCheckedRef.current) return;
    draftCheckedRef.current = true;
    if (!versionCreatedAt) return;
    const parsed = loadAutosaveSnapshot();
    if (!parsed?.savedAt) return;
    const savedAtMs = new Date(parsed.savedAt).getTime();
    const createdAtMs = new Date(versionCreatedAt).getTime();
    if (savedAtMs > createdAtMs && parsed.value !== loadedValueRef.current) {
      setPendingAutosave(parsed);
    }
  }, [versionCreatedAt, loadAutosaveSnapshot]);

  // Only persist after a real edit, so merely opening the editor keeps the old draft.
  const hasEditedRef = useRef(false);
  useEffect(() => {
    if (debouncedValue !== loadedValueRef.current) hasEditedRef.current = true;
    if (!hasEditedRef.current) return;
    persistAutosaveSnapshot({ value: debouncedValue, savedAt: new Date().toISOString() });
  }, [debouncedValue, persistAutosaveSnapshot]);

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
      
      {error && (
        <div className="p-2 bg-red-900/30 text-red-400 text-xs">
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

      <div className="flex items-center justify-between">
        <InlineSelect choices={PREVIEW_MODE_CHOICES} value={previewMode} onChange={setPreviewMode} ariaLabel="Preview mode" />
        <button
          type="button"
          onClick={() => setShowTools(!showTools)}
          aria-expanded={showTools}
          className={`flex items-center gap-1.5 text-xs py-1.5 ${showTools ? 'text-white' : 'text-gray-400 hover:text-white'}`}
        >
          Tools <CaretDown className={showTools ? 'rotate-180' : ''} />
        </button>
      </div>
      {showTools && (
        <div className="space-y-4 py-4 border-y border-white/10 text-xs">
          <TransposeControls value={transposeSteps} onChange={handleTransposeChange} />
          <ChordButtons />
          <SyntaxHelp />
        </div>
      )}

      <ResizableSplit
        storageKey="chordmark-editor:split"
        left={{
          label: 'Edit',
          content: (
            <PlayableTextarea
              value={value}
              onChange={onChange}
              placeholder={EXAMPLE_CHORDMARK}
              onPlayLine={handlePlayFromLine}
              activeLine={currentLineIndex}
            />
          ),
        }}
        right={{
          label: 'Preview',
          content: (
            <div ref={previewRef} className="overflow-x-auto scrollbar-hide text-chart font-mono">
              {previewMode === 'slides' && <SlideDisplay slides={slides} />}
              {previewMode === 'side-by-side' && (
                renderedOutputs.htmlChordsOnly || renderedOutputs.htmlLyricsOnly ? (
                  <div className="flex gap-4 h-full">
                    <div className="flex-0 min-w-0">
                      <div className="text-gray-400 mb-1 text-xs">Chords</div>
                      <div className="styled-chordmark" dangerouslySetInnerHTML={{ __html: sanitizeHtml(renderedOutputs.htmlChordsOnly || '') }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-gray-400 mb-1 text-xs">Lyrics</div>
                      <div className="styled-chordmark" dangerouslySetInnerHTML={{ __html: sanitizeHtml(renderedOutputs.htmlLyricsOnly || '') }} />
                    </div>
                  </div>
                ) : (
                  examplePreview
                )
              )}
              {(previewMode === 'full' || previewMode === 'chords' || previewMode === 'lyrics') && (
                <div className="styled-chordmark">
                  {previewContent ? (
                    <div dangerouslySetInnerHTML={{ __html: sanitizeHtml(previewContent) }} />
                  ) : (
                    examplePreview
                  )}
                </div>
              )}
            </div>
          ),
        }}
      />
    </div>
  );
};

export default ChordmarkEditor;

