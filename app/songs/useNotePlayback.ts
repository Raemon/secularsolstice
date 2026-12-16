import { useState, useRef, useCallback, useEffect } from 'react';
import { usePianoPlayback } from '../chordmark-converter/usePianoPlayback';
import { useTransportClaim } from '../chordmark-converter/useTransportClaim';

export type TimedNote = { pitch: string; seconds: number; durationSeconds: number; velocity: number };

// Safari only starts audio soon after a click, so call this before awaiting anything slow
export const startAudioDuringClick = () => void import('tone').then(Tone => Tone.start());

type ToneModule = typeof import('tone');

export type PlayOptions = {
  // Set before scheduling: numeric times become ticks at the current BPM
  bpm?: number;
  // Schedules extra Transport events (e.g. a metronome) just before the Transport starts
  beforeStart?: (Tone: ToneModule) => void;
};

// Plays timed notes on the piano, tracking progress. onStop runs on every stop, including
// another player claiming the Transport, so extra events scheduled in beforeStart can be cleared.
export const useNotePlayback = (onStop?: (Tone: ToneModule | null) => void) => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentSeconds, setCurrentSeconds] = useState(0);

  const { isLoading, loadError, loadPiano, getSampler, getTone } = usePianoPlayback();

  const scheduledIdsRef = useRef<number[]>([]);
  const progressTimerRef = useRef<number | null>(null);
  const isUnmountedRef = useRef(false);
  const onStopRef = useRef(onStop);
  onStopRef.current = onStop;

  const stopProgressTimer = useCallback(() => {
    if (progressTimerRef.current) clearInterval(progressTimerRef.current);
    progressTimerRef.current = null;
  }, []);

  const { claimTransport, ownsTransport } = useTransportClaim();

  const stop = useCallback(() => {
    stopProgressTimer();
    const Tone = getTone();
    scheduledIdsRef.current.forEach(id => Tone?.Transport.clear(id));
    scheduledIdsRef.current = [];
    onStopRef.current?.(Tone);
    if (Tone && ownsTransport()) {
      Tone.Transport.stop();
      Tone.Transport.position = 0;
    }
    getSampler()?.releaseAll();
    setIsPlaying(false);
    setCurrentSeconds(0);
  }, [stopProgressTimer, getTone, getSampler, ownsTransport]);

  const startProgressTimer = useCallback((totalSeconds: number) => {
    progressTimerRef.current = window.setInterval(() => {
      const seconds = getTone()?.Transport.seconds ?? 0;
      setCurrentSeconds(seconds);
      if (totalSeconds > 0 && seconds >= totalSeconds) stop();
    }, 50);
  }, [getTone, stop]);

  const play = useCallback(async (notes: TimedNote[], totalSeconds: number, { bpm, beforeStart }: PlayOptions = {}) => {
    const loaded = await loadPiano();
    const sampler = getSampler();
    const Tone = getTone();
    if (!loaded || !sampler || !Tone) return;
    if (Tone.context.state !== 'running') await Tone.start();
    if (isUnmountedRef.current) return;

    stop();
    claimTransport(stop);
    Tone.Transport.stop();
    Tone.Transport.position = 0;
    if (bpm !== undefined) Tone.Transport.bpm.value = bpm;
    scheduledIdsRef.current = notes.map(note => Tone.Transport.schedule(time => {
      sampler.triggerAttackRelease(note.pitch, note.durationSeconds, time, note.velocity);
    }, note.seconds));
    beforeStart?.(Tone);
    Tone.Transport.start();

    setIsPlaying(true);
    startProgressTimer(totalSeconds);
  }, [loadPiano, getSampler, getTone, stop, claimTransport, startProgressTimer]);

  useEffect(() => {
    isUnmountedRef.current = false;
    return () => {
      isUnmountedRef.current = true;
      stop();
    };
  }, [stop]);

  return { isPlaying, isLoadingPiano: isLoading, pianoError: loadError, currentSeconds, play, stop, getTone };
};
