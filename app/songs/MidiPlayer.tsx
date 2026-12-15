'use client';

import type { ReactNode } from 'react';
import PlayerBar from '../components/PlayerBar';
import { useMidiPlayback } from './useMidiPlayback';

const formatTime = (seconds: number) => {
  const whole = Math.floor(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
};

// Give it a key that changes with the MIDI source: loadMidi's result is kept for the player's lifetime
const MidiPlayer = ({loadMidi, trailingControls}: {
  loadMidi: () => Promise<ArrayBuffer[]>;
  trailingControls?: ReactNode;
}) => {
  const { isPlaying, isLoading, currentSeconds, totalSeconds, loadError, handlePlay, handleStop } = useMidiPlayback(loadMidi);

  return (
    <PlayerBar isPlaying={isPlaying} isLoading={isLoading} onToggle={isPlaying ? handleStop : handlePlay} trailingControls={trailingControls}>
      {isPlaying && totalSeconds > 0 && (
        <span className="text-gray-400 tabular-nums"><span className="text-gray-100">{formatTime(currentSeconds)}</span> / {formatTime(totalSeconds)}</span>
      )}
      {loadError && <span className="text-red-400">{loadError}</span>}
    </PlayerBar>
  );
};

export default MidiPlayer;
