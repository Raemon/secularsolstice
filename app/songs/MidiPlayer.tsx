'use client';

import type { ReactNode } from 'react';
import PlayerBar from '../components/PlayerBar';
import { useMidiPlayback } from './useMidiPlayback';

const formatTime = (seconds: number) => {
  const whole = Math.floor(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
};

// A player bar for MIDI. loadMidi must be stable (memoized): it runs on the first play.
const MidiPlayer = ({loadMidi, trailingControls, children}: {
  loadMidi: () => Promise<ArrayBuffer[]>;
  trailingControls?: ReactNode;
  children?: ReactNode;
}) => {
  const { isPlaying, isLoading, currentTime, duration, error, handlePlay, handleStop } = useMidiPlayback(loadMidi);
  return (
    <PlayerBar isPlaying={isPlaying} isLoading={isLoading} onToggle={isPlaying ? handleStop : handlePlay} trailingControls={trailingControls}>
      {children}
      {isPlaying && duration > 0 && (
        <span className="text-gray-400 tabular-nums"><span className="text-gray-100">{formatTime(currentTime)}</span> / {formatTime(duration)}</span>
      )}
      {error && <span className="text-red-400">{error}</span>}
    </PlayerBar>
  );
};

export const fetchMidiFile = async (url: string): Promise<ArrayBuffer[]> => {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Failed to load MIDI (${response.status})`);
  return [await response.arrayBuffer()];
};

export default MidiPlayer;
