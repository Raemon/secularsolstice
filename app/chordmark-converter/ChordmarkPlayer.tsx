'use client';

import { useMemo, useEffect, useState, type ReactNode } from 'react';
import type { ParsedSong } from 'chord-mark';
import { extractChordEvents } from './chordUtils';
import { useChordPlayback, type MetronomeMode } from './useChordPlayback';

interface ChordmarkPlayerProps {
  parsedSong: ParsedSong | null;
  onLineChange?: (lineIndex: number | null) => void;
  bpm?: number;
  onBpmChange?: (bpm: number) => void;
  startLine?: number;
  onStartLineChange?: (line: number) => void;
  autoPlay?: boolean;
  onAutoPlayComplete?: () => void;
  onPlay?: () => void;
  transposeSteps?: number;
  /** Shown after the playback controls, before the trailing controls. */
  extraControls?: ReactNode;
  /** Shown at the end of the player bar. */
  trailingControls?: ReactNode;
  /** Shown instead of the player bar when the song has no chords to play. */
  withoutChords?: ReactNode;
}

const MIN_BPM = 1;
const MAX_BPM = 500;

const PlayIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="currentColor" className="h-3.5 w-3.5 translate-x-px" aria-hidden="true">
    <path d="M4 2.6v10.8a.6.6 0 0 0 .92.5l8.3-5.4a.6.6 0 0 0 0-1L4.92 2.1A.6.6 0 0 0 4 2.6z" />
  </svg>
);

const StopIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="currentColor" className="h-3 w-3" aria-hidden="true">
    <rect x="3" y="3" width="10" height="10" rx="1.5" />
  </svg>
);

const LoadingSpinner = () => (
  <span className="h-3 w-3 rounded-full border-2 border-white/40 border-t-white animate-spin" aria-hidden="true" />
);

const inlineFieldClasses = 'rounded-sm border-0 bg-white/5 py-0.5 text-gray-100 outline-none hover:bg-white/10 focus-visible:bg-white/10 focus-visible:ring-1 focus-visible:ring-white/40';

const ToolbarField = ({label, children}: {label: string; children: ReactNode}) => (
  <label className="flex items-center gap-1.5 text-gray-400">
    {label}
    {children}
  </label>
);

// Edits a draft and applies it on blur or Enter, so half-typed values never reach playback
const BpmInput = ({bpm, onBpmChange}: {bpm: number; onBpmChange: (bpm: number) => void}) => {
  const [draft, setDraft] = useState(String(bpm));

  useEffect(() => {
    setDraft(String(bpm));
  }, [bpm]);

  const commit = () => {
    const parsed = parseInt(draft, 10);
    const nextBpm = Number.isNaN(parsed) ? bpm : Math.min(MAX_BPM, Math.max(MIN_BPM, parsed));
    setDraft(String(nextBpm));
    if (nextBpm !== bpm) onBpmChange(nextBpm);
  };

  return (
    <input
      type="text"
      inputMode="numeric"
      value={draft}
      onChange={(e) => setDraft(e.target.value.replace(/\D/g, '').slice(0, String(MAX_BPM).length))}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === 'Enter') e.currentTarget.blur();
      }}
      style={{ width: `calc(${Math.max(draft.length, 2)}ch + 0.5rem)` }}
      className={`${inlineFieldClasses} px-1 tabular-nums`}
    />
  );
};

const ChordmarkPlayer = ({
  parsedSong,
  onLineChange,
  bpm = 90,
  onBpmChange,
  startLine: controlledStartLine,
  onStartLineChange,
  autoPlay,
  onAutoPlayComplete,
  onPlay,
  transposeSteps = 0,
  extraControls,
  trailingControls,
  withoutChords = null,
}: ChordmarkPlayerProps) => {
  const chordEvents = useMemo(() => extractChordEvents(parsedSong, transposeSteps), [parsedSong, transposeSteps]);
  const hasChords = chordEvents.length > 0;
  const lineOptions = useMemo(() => {
    if (!parsedSong?.allLines) return [];
    return parsedSong.allLines.map((line, index) => {
      const trimmed = (line.string || '').trim();
      const label = trimmed === '' ? `[${line.type}]` : trimmed;
      return { value: index, label: `${index + 1}: ${label}` };
    });
  }, [parsedSong]);
  const [internalStartLine, setInternalStartLine] = useState(0);
  const startLine = controlledStartLine !== undefined ? controlledStartLine : internalStartLine;
  const [metronomeMode, setMetronomeMode] = useState<MetronomeMode>('4/4');
  const filteredChordEvents = useMemo(() => {
    if (chordEvents.length === 0) return [];
    const firstIndex = chordEvents.findIndex(event => event.lineIndex >= startLine);
    if (firstIndex === -1) return [];
    const startOffset = chordEvents[firstIndex].startBeat;
    return chordEvents.slice(firstIndex).map(event => ({
      ...event,
      startBeat: event.startBeat - startOffset,
    }));
  }, [chordEvents, startLine]);
  
  const {
    isPlaying,
    isLoading,
    currentChord,
    currentLineIndex,
    loadError,
    handlePlay,
    handleStop,
    setMetronomeMode: setPlaybackMetronomeMode,
  } = useChordPlayback(filteredChordEvents, bpm);
  
  // Notify parent of line changes
  useEffect(() => {
    if (onLineChange) {
      onLineChange(currentLineIndex);
    }
  }, [currentLineIndex, onLineChange]);
  
  useEffect(() => {
    setPlaybackMetronomeMode(metronomeMode);
  }, [metronomeMode, setPlaybackMetronomeMode]);
  
  useEffect(() => {
    if (!autoPlay || isLoading) return;
    if (isPlaying) {
      // Stop first; this effect re-runs once stopped and restarts from the newly chosen line
      handleStop();
      return;
    }
    handlePlay();
    if (onAutoPlayComplete) {
      onAutoPlayComplete();
    }
  }, [autoPlay, isPlaying, isLoading, handlePlay, handleStop, onAutoPlayComplete]);

  const togglePlayback = () => {
    if (isPlaying) {
      handleStop();
      return;
    }
    onPlay?.();
    handlePlay();
  };

  if (!hasChords) return withoutChords;
  
  return (
    <div data-player-bar className="flex items-center gap-x-4 gap-y-2 flex-wrap text-xs border border-gray-500 rounded-xl p-1.5 mb-4">
      <button
        onClick={togglePlayback}
        disabled={isLoading}
        aria-label={isPlaying ? 'Stop' : 'Play'}
        className="flex h-9 w-9 sm:h-7 sm:w-7 shrink-0 items-center justify-center rounded-full bg-blue-600 text-white hover:bg-blue-500 disabled:bg-gray-600"
      >
        {isLoading ? <LoadingSpinner /> : isPlaying ? <StopIcon /> : <PlayIcon />}
      </button>
      <ToolbarField label="BPM">
        {onBpmChange ? <BpmInput bpm={bpm} onBpmChange={onBpmChange} /> : <span className="py-0.5 text-gray-100 tabular-nums">{bpm}</span>}
      </ToolbarField>
      <ToolbarField label="Tick">
        <select
          value={metronomeMode}
          onChange={(e) => setMetronomeMode(e.target.value as MetronomeMode)}
          className={`${inlineFieldClasses} cursor-pointer [color-scheme:dark] [field-sizing:content]`}
        >
          <option value="off">Off</option>
          <option value="2/4">2/4</option>
          <option value="3/4">3/4</option>
          <option value="4/4">4/4</option>
          <option value="6/4">6/4</option>
          <option value="quarter">Quarter</option>
          <option value="triplet">Triplet</option>
        </select>
      </ToolbarField>
      {extraControls}
      {currentChord && <span className="text-blue-400 font-medium">{currentChord}</span>}
      {loadError && <span className="text-red-600">{loadError}</span>}
      {trailingControls && <div className="ml-auto flex items-center gap-2">{trailingControls}</div>}
    </div>
  );
};

export default ChordmarkPlayer;
