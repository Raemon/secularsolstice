import { useState, useRef, useCallback } from 'react';
import type { Midi } from '@tonejs/midi';
import { useNotePlayback, startAudioDuringClick, type TimedNote } from './useNotePlayback';

export type MidiNote = TimedNote & { midiNumber: number; track: number };

type ParsedMidi = { notes: MidiNote[]; trackNames: string[]; totalSeconds: number };

// General MIDI channel 10 is percussion, which a piano can't play
const PERCUSSION_CHANNEL = 9;

const pitchedTracksOf = (midi: Midi) => midi.tracks.filter(track => track.channel !== PERCUSSION_CHANNEL && track.notes.length > 0);

// LilyPond names its tracks "\\new:" plus the staff's name, if it has one
const trackNameOf = (track: Midi['tracks'][number], namesSoFar: string[]) => {
  const name = track.name.replace(/^\\new:/, '').trim() || track.instrument.name || 'Track';
  const sameNames = namesSoFar.filter(other => other === name || other.startsWith(`${name} `)).length;
  return sameNames === 0 ? name : `${name} ${sameNames + 1}`;
};

const appendMidi = (parsed: ParsedMidi, midi: Midi) => {
  for (const track of pitchedTracksOf(midi)) {
    const trackIndex = parsed.trackNames.push(trackNameOf(track, parsed.trackNames)) - 1;
    parsed.notes.push(...track.notes.map(note => ({
      pitch: note.name,
      midiNumber: note.midi,
      seconds: parsed.totalSeconds + note.time,
      durationSeconds: note.duration,
      velocity: note.velocity,
      track: trackIndex,
    })));
  }
  parsed.totalSeconds += midi.duration;
};

const parseMidiFilesBackToBack = async (files: ArrayBuffer[]): Promise<ParsedMidi> => {
  const { Midi } = await import('@tonejs/midi');
  const parsed: ParsedMidi = { notes: [], trackNames: [], totalSeconds: 0 };
  files.forEach(file => appendMidi(parsed, new Midi(file)));
  return parsed;
};

const NO_NOTES: MidiNote[] = [];
const NO_NAMES: string[] = [];

export const fetchMidiFile = async (url: string): Promise<ArrayBuffer[]> => {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Failed to load MIDI (${response.status})`);
  return [await response.arrayBuffer()];
};

// loadMidi runs once: on the first play, or sooner if loadNotes is called to show the notes before playing.
// Remount (change the key) to play a different source.
export type MidiPlayback = ReturnType<typeof useMidiPlayback>;

export const useMidiPlayback = (loadMidi: () => Promise<ArrayBuffer[]>) => {
  const [isLoadingMidi, setIsLoadingMidi] = useState(false);
  const [midiError, setMidiError] = useState<string | null>(null);
  const [midi, setMidi] = useState<ParsedMidi | null>(null);

  const { isPlaying, isLoadingPiano, pianoError, currentSeconds, play, stop } = useNotePlayback();
  const parsedRef = useRef<Promise<ParsedMidi> | null>(null);

  const loadParsedMidi = useCallback(async (): Promise<ParsedMidi | null> => {
    setIsLoadingMidi(true);
    setMidiError(null);
    try {
      parsedRef.current ??= loadMidi().then(parseMidiFilesBackToBack);
      const parsed = await parsedRef.current;
      if (parsed.notes.length === 0) throw new Error('No playable notes');
      setMidi(parsed);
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
    await play(parsed.notes, parsed.totalSeconds);
  }, [loadParsedMidi, play]);

  return {
    isPlaying,
    isLoading: isLoadingMidi || isLoadingPiano,
    currentSeconds,
    totalSeconds: midi?.totalSeconds ?? 0,
    notes: midi?.notes ?? NO_NOTES,
    trackNames: midi?.trackNames ?? NO_NAMES,
    loadNotes: loadParsedMidi,
    loadError: midiError || pianoError,
    handlePlay,
    handleStop: stop,
  };
};
