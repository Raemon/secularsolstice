import { useState, useRef, useCallback, useEffect, useMemo } from 'react';
import type { ChordEvent } from './types';
import { useNotePlayback, type TimedNote } from '../songs/useNotePlayback';

type ToneModule = typeof import('tone');
type MetronomePlayer = import('tone').Player & {
  _highBuffer?: import('tone').ToneAudioBuffer;
  _lowBuffer?: import('tone').ToneAudioBuffer;
};

export type MetronomeMode = 'off' | '2/4' | '3/4' | '4/4' | '6/4' | 'quarter' | 'triplet';

interface ChordPlaybackResult {
  isPlaying: boolean;
  isLoading: boolean;
  currentChord: string | null;
  currentLineIndex: number | null;
  loadError: string | null;
  handlePlay: () => Promise<void>;
  handleStop: () => void;
}

// Metronome audio configuration - adjust these to change the click sound
const METRONOME_CONFIG = {
  duration: 0.02,           // Click duration in seconds (0.02 = 20ms)
  decayRate: 150,           // How fast the sound fades (higher = faster fade)
  noiseAmount: 0.7,         // Amount of noise/white noise (0-1)
  bodyFrequency: 200,       // Frequency of the tonal "body" in Hz (lower = deeper)
  bodyAmount: 0.3,          // Amount of tonal body mixed in (0-1)
  highAmplitude: 0.8,       // Volume of the high tick (0-1)
  lowAmplitude: 0.3,        // Volume of the low tick (0-1)
  volume: -10,              // Overall volume in dB (negative = quieter)
};

// One beat is a quarter note (Transport.bpm counts quarters). Meter modes click every beat and
// accent each measure's first beat; 'quarter' clicks every beat with no meter; 'triplet' clicks
// three times per beat and accents the beat.
const METRONOME_GRID: Record<Exclude<MetronomeMode, 'off'>, { interval: string; accentEvery: number }> = {
  '2/4': { interval: '4n', accentEvery: 2 },
  '3/4': { interval: '4n', accentEvery: 3 },
  '4/4': { interval: '4n', accentEvery: 4 },
  '6/4': { interval: '4n', accentEvery: 6 },
  quarter: { interval: '4n', accentEvery: 1 },
  triplet: { interval: '8t', accentEvery: 3 },
};

const createMetronomeBuffer = (Tone: ToneModule, isHigh: boolean) => {
  const sampleRate = Tone.context.sampleRate;
  const length = Math.floor(sampleRate * METRONOME_CONFIG.duration);
  const buffer = Tone.context.createBuffer(1, length, sampleRate);
  const data = buffer.getChannelData(0);

  const amplitude = isHigh ? METRONOME_CONFIG.highAmplitude : METRONOME_CONFIG.lowAmplitude;
  for (let i = 0; i < length; i++) {
    const t = i / sampleRate;
    const envelope = Math.exp(-t * METRONOME_CONFIG.decayRate);
    const noise = (Math.random() * 2 - 1) * METRONOME_CONFIG.noiseAmount;
    const body = Math.sin(2 * Math.PI * METRONOME_CONFIG.bodyFrequency * t) * METRONOME_CONFIG.bodyAmount;
    data[i] = (noise + body) * envelope * amplitude;
  }

  return new Tone.ToneAudioBuffer(buffer);
};

const eventsEndBeat = (events: ChordEvent[]) => {
  const last = events[events.length - 1];
  return last ? last.startBeat + last.durationBeats : 0;
};

// Plays chord events through useNotePlayback, adding a metronome on the same Transport
export const useChordPlayback = (chordEvents: ChordEvent[], bpm: number, metronomeMode: MetronomeMode): ChordPlaybackResult => {
  const metronomeIdRef = useRef<number | null>(null);
  const metronomePlayerRef = useRef<MetronomePlayer | null>(null);

  const clearMetronome = useCallback((Tone: ToneModule | null) => {
    if (!Tone) return;
    if (metronomeIdRef.current !== null) {
      Tone.Transport.clear(metronomeIdRef.current);
      metronomeIdRef.current = null;
    }
  }, []);

  const { isPlaying, isLoadingPiano, pianoError, currentSeconds, play, stop, getTone } = useNotePlayback(clearMetronome);

  // Events and BPM the current playback was scheduled with; positions must be converted with
  // these, not the live props, or a mid-play edit desyncs highlighting.
  const [played, setPlayed] = useState<{ events: ChordEvent[]; bpm: number } | null>(null);

  const getMetronomePlayer = useCallback((Tone: ToneModule) => {
    if (!metronomePlayerRef.current) {
      const player = new Tone.Player().toDestination() as MetronomePlayer;
      player.volume.value = METRONOME_CONFIG.volume;
      player._highBuffer = createMetronomeBuffer(Tone, true);
      player._lowBuffer = createMetronomeBuffer(Tone, false);
      metronomePlayerRef.current = player;
    }
    return metronomePlayerRef.current;
  }, []);

  const scheduleMetronome = useCallback((Tone: ToneModule, mode: MetronomeMode) => {
    if (mode === 'off') return;
    const player = getMetronomePlayer(Tone);
    clearMetronome(Tone);

    const { interval, accentEvery } = METRONOME_GRID[mode];
    const intervalTicks = Tone.Time(interval).toTicks();
    // Start at 0 so clicks stay on the beat grid even when (re)scheduled mid-play;
    // the click index comes from the transport position, not a local counter.
    metronomeIdRef.current = Tone.Transport.scheduleRepeat((time) => {
      const clickIndex = Math.round(Tone.Transport.getTicksAtTime(time) / intervalTicks);
      const buffer = clickIndex % accentEvery === 0 ? player._highBuffer : player._lowBuffer;
      if (buffer) {
        player.buffer = buffer;
        player.start(time);
      }
    }, interval, 0);
  }, [clearMetronome, getMetronomePlayer]);

  const handlePlay = useCallback(async () => {
    if (chordEvents.length === 0) return;
    const secondsPerBeat = 60 / bpm;
    const notes: TimedNote[] = chordEvents.flatMap(event => event.notes.map(pitch => ({
      pitch,
      seconds: event.startBeat * secondsPerBeat,
      durationSeconds: event.durationBeats * secondsPerBeat * 0.9,
      velocity: 0.7,
    })));
    setPlayed({ events: chordEvents, bpm });
    await play(notes, eventsEndBeat(chordEvents) * secondsPerBeat, {
      bpm,
      beforeStart: Tone => scheduleMetronome(Tone, metronomeMode),
    });
  }, [chordEvents, bpm, metronomeMode, play, scheduleMetronome]);

  const currentEvent = useMemo(() => {
    if (!isPlaying || !played) return undefined;
    const currentBeat = currentSeconds * (played.bpm / 60);
    return played.events.find(e => currentBeat >= e.startBeat && currentBeat < e.startBeat + e.durationBeats);
  }, [isPlaying, played, currentSeconds]);

  // Reschedule the metronome when the mode changes mid-play
  useEffect(() => {
    if (!isPlaying) return;
    const Tone = getTone();
    if (!Tone) return;
    clearMetronome(Tone);
    scheduleMetronome(Tone, metronomeMode);
  }, [metronomeMode, isPlaying, getTone, scheduleMetronome, clearMetronome]);

  // useNotePlayback stops (and so clears the metronome) on unmount
  useEffect(() => () => {
    metronomePlayerRef.current?.dispose();
    metronomePlayerRef.current = null;
  }, []);

  return {
    isPlaying,
    isLoading: isLoadingPiano,
    currentChord: currentEvent?.chordSymbol || null,
    currentLineIndex: currentEvent?.lineIndex ?? null,
    loadError: pianoError,
    handlePlay,
    handleStop: stop,
  };
};
