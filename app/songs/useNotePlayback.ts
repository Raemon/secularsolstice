import { useState, useRef, useCallback, useEffect } from 'react';
import { usePianoPlayback } from '../chordmark-converter/usePianoPlayback';

export type TimedNote = { pitch: string; seconds: number; durationSeconds: number; velocity: number };

type Player = { stop: () => void };

// Tone.Transport is global, so only one player's notes may be scheduled on it at a time
let activePlayer: Player | null = null;

// Safari only starts audio during the click, so call this before awaiting anything slow
export const startAudioDuringClick = () => void import('tone').then(Tone => Tone.start());

// Plays timed notes on the piano, tracking progress and stopping whichever other player was active
export const useNotePlayback = () => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentSeconds, setCurrentSeconds] = useState(0);

  const { isLoading, loadError, loadPiano, getSampler, getTone } = usePianoPlayback();

  const self = useRef<Player>({ stop: () => {} });
  const scheduledIdsRef = useRef<number[]>([]);
  const progressTimerRef = useRef<number | null>(null);
  const isUnmountedRef = useRef(false);

  const stopProgressTimer = useCallback(() => {
    if (progressTimerRef.current) clearInterval(progressTimerRef.current);
    progressTimerRef.current = null;
  }, []);

  const releaseTransport = useCallback(() => {
    const Tone = getTone();
    if (!Tone || activePlayer !== self.current) return;
    scheduledIdsRef.current.forEach(id => Tone.Transport.clear(id));
    Tone.Transport.stop();
    Tone.Transport.position = 0;
    activePlayer = null;
  }, [getTone]);

  const stop = useCallback(() => {
    stopProgressTimer();
    releaseTransport();
    scheduledIdsRef.current = [];
    getSampler()?.releaseAll();
    setIsPlaying(false);
    setCurrentSeconds(0);
  }, [stopProgressTimer, releaseTransport, getSampler]);

  const startProgressTimer = useCallback((totalSeconds: number) => {
    progressTimerRef.current = window.setInterval(() => {
      const seconds = getTone()?.Transport.seconds ?? 0;
      setCurrentSeconds(seconds);
      if (seconds >= totalSeconds) stop();
    }, 50);
  }, [getTone, stop]);

  const play = useCallback(async (notes: TimedNote[], totalSeconds: number) => {
    startAudioDuringClick();
    const loaded = await loadPiano();
    const sampler = getSampler();
    const Tone = getTone();
    if (!loaded || !sampler || !Tone) return;
    if (Tone.context.state !== 'running') await Tone.start();
    if (isUnmountedRef.current) return;

    activePlayer?.stop();
    activePlayer = self.current;
    scheduledIdsRef.current = notes.map(note => Tone.Transport.schedule(time => {
      sampler.triggerAttackRelease(note.pitch, note.durationSeconds, time, note.velocity);
    }, note.seconds));
    Tone.Transport.start();

    setIsPlaying(true);
    startProgressTimer(totalSeconds);
  }, [loadPiano, getSampler, getTone, startProgressTimer]);

  useEffect(() => {
    self.current.stop = stop;
    isUnmountedRef.current = false;
    return () => {
      isUnmountedRef.current = true;
      stop();
    };
  }, [stop]);

  return { isPlaying, isLoadingPiano: isLoading, pianoError: loadError, currentSeconds, play, stop };
};
