import { useState, useRef, useCallback, useEffect } from 'react';
import { usePianoPlayback } from '../chordmark-converter/usePianoPlayback';

type ToneModule = typeof import('tone');

type MidiNote = { name: string; time: number; duration: number; velocity: number };

// General MIDI channel 10 is percussion, which a piano can't play
const PERCUSSION_CHANNEL = 9;

// Parses MIDI files into one list of notes, playing each file after the one before it
const parseMidiFiles = async (files: ArrayBuffer[]): Promise<{notes: MidiNote[]; duration: number}> => {
  const { Midi } = await import('@tonejs/midi');
  const notes: MidiNote[] = [];
  let offset = 0;
  for (const file of files) {
    const midi = new Midi(file);
    for (const track of midi.tracks) {
      if (track.channel === PERCUSSION_CHANNEL) continue;
      for (const {name, time, duration, velocity} of track.notes) {
        notes.push({ name, time: offset + time, duration, velocity });
      }
    }
    offset += midi.duration;
  }
  return { notes, duration: offset };
};

/**
 * Plays MIDI files, one after another, on the shared piano sampler. loadMidi is called on the first play
 * (and again after it changes), so MIDI that has to be fetched or generated costs nothing until someone presses play.
 */
export const useMidiPlayback = (loadMidi: () => Promise<ArrayBuffer[]>) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isLoadingMidi, setIsLoadingMidi] = useState(false);
  const [midiError, setMidiError] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const { isLoading: isLoadingPiano, loadError, loadPiano, getSampler, getTone } = usePianoPlayback();
  const parsedRef = useRef<Promise<{notes: MidiNote[]; duration: number}> | null>(null);
  const scheduledIdsRef = useRef<number[]>([]);
  const intervalRef = useRef<number | null>(null);

  useEffect(() => {
    parsedRef.current = null;
    setDuration(0);
    setMidiError(null);
  }, [loadMidi]);

  const handleStop = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    const Tone: ToneModule | null = getTone();
    if (Tone) {
      scheduledIdsRef.current.forEach(id => Tone.Transport.clear(id));
      Tone.Transport.stop();
      Tone.Transport.position = 0;
    }
    scheduledIdsRef.current = [];
    getSampler()?.releaseAll();
    setIsPlaying(false);
    setCurrentTime(0);
  }, [getTone, getSampler]);

  const handlePlay = useCallback(async () => {
    setMidiError(null);
    let parsed;
    setIsLoadingMidi(true);
    try {
      parsedRef.current ??= loadMidi().then(parseMidiFiles);
      parsed = await parsedRef.current;
    } catch (err) {
      parsedRef.current = null;
      setMidiError(err instanceof Error ? err.message : 'Failed to load MIDI');
      return;
    } finally {
      setIsLoadingMidi(false);
    }
    if (parsed.notes.length === 0) {
      setMidiError('No playable notes');
      return;
    }
    setDuration(parsed.duration);

    const loaded = await loadPiano();
    const sampler = getSampler();
    const Tone = getTone();
    if (!loaded || !sampler || !Tone) return;
    if (Tone.context.state !== 'running') await Tone.start();

    handleStop();
    scheduledIdsRef.current = parsed.notes.map(note => Tone.Transport.schedule(time => {
      sampler.triggerAttackRelease(note.name, note.duration, time, note.velocity);
    }, note.time));
    Tone.Transport.start();
    setIsPlaying(true);
    intervalRef.current = window.setInterval(() => {
      const seconds = Tone.Transport.seconds;
      setCurrentTime(seconds);
      if (seconds >= parsed.duration) handleStop();
    }, 100);
  }, [loadMidi, loadPiano, getSampler, getTone, handleStop]);

  useEffect(() => handleStop, [handleStop]);

  return {
    isPlaying,
    isLoading: isLoadingMidi || isLoadingPiano,
    currentTime,
    duration,
    error: midiError || loadError,
    handlePlay,
    handleStop,
  };
};
