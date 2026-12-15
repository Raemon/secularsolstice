import { useState, useRef, useCallback } from 'react';
import type { Midi } from '@tonejs/midi';
import { useNotePlayback, startAudioDuringClick, type TimedNote } from './useNotePlayback';

type ParsedMidi = { notes: TimedNote[]; totalSeconds: number };

// General MIDI channel 10 is percussion, which a piano can't play
const PERCUSSION_CHANNEL = 9;

const pianoNotesOf = (midi: Midi, startSeconds: number): TimedNote[] => midi.tracks
  .filter(track => track.channel !== PERCUSSION_CHANNEL)
  .flatMap(track => track.notes.map(note => ({
    pitch: note.name,
    seconds: startSeconds + note.time,
    durationSeconds: note.duration,
    velocity: note.velocity,
  })));

const parseMidiFilesBackToBack = async (files: ArrayBuffer[]): Promise<ParsedMidi> => {
  const { Midi } = await import('@tonejs/midi');
  const parsed: ParsedMidi = { notes: [], totalSeconds: 0 };
  for (const file of files) {
    const midi = new Midi(file);
    parsed.notes.push(...pianoNotesOf(midi, parsed.totalSeconds));
    parsed.totalSeconds += midi.duration;
  }
  return parsed;
};

export const fetchMidiFile = async (url: string): Promise<ArrayBuffer[]> => {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Failed to load MIDI (${response.status})`);
  return [await response.arrayBuffer()];
};

// loadMidi runs once, on the first play. Remount (change the key) to play a different source.
export const useMidiPlayback = (loadMidi: () => Promise<ArrayBuffer[]>) => {
  const [isLoadingMidi, setIsLoadingMidi] = useState(false);
  const [midiError, setMidiError] = useState<string | null>(null);
  const [totalSeconds, setTotalSeconds] = useState(0);

  const { isPlaying, isLoadingPiano, pianoError, currentSeconds, play, stop } = useNotePlayback();
  const parsedRef = useRef<Promise<ParsedMidi> | null>(null);

  const loadParsedMidi = useCallback(async (): Promise<ParsedMidi | null> => {
    setIsLoadingMidi(true);
    setMidiError(null);
    try {
      parsedRef.current ??= loadMidi().then(parseMidiFilesBackToBack);
      const parsed = await parsedRef.current;
      if (parsed.notes.length === 0) throw new Error('No playable notes');
      return parsed;
    } catch (err) {
      parsedRef.current = null;
      setMidiError(err instanceof Error ? err.message : 'Failed to load MIDI');
      return null;
    } finally {
      setIsLoadingMidi(false);
    }
  }, [loadMidi]);

  const handlePlay = useCallback(async () => {
    startAudioDuringClick();
    const parsed = await loadParsedMidi();
    if (!parsed) return;
    setTotalSeconds(parsed.totalSeconds);
    await play(parsed.notes, parsed.totalSeconds);
  }, [loadParsedMidi, play]);

  return {
    isPlaying,
    isLoading: isLoadingMidi || isLoadingPiano,
    currentSeconds,
    totalSeconds,
    loadError: midiError || pianoError,
    handlePlay,
    handleStop: stop,
  };
};
