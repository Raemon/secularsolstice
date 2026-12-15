import { useState, useRef, useCallback, useEffect } from 'react';
import { usePianoPlayback } from '../chordmark-converter/usePianoPlayback';
import { useTransportClaim } from '../chordmark-converter/useTransportClaim';

export type TimedNote = { pitch: string; seconds: number; durationSeconds: number; velocity: number };

// Safari only starts audio soon after a click, so call this before awaiting anything slow
export const startAudioDuringClick = () => void import('tone').then(Tone => Tone.start());

// Plays timed notes on the piano, tracking progress
export const useNotePlayback = () => {
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentSeconds, setCurrentSeconds] = useState(0);

  const { isLoading, loadError, loadPiano, getSampler, getTone } = usePianoPlayback();

  const isPlayingRef = useRef(false);
  const scheduledIdsRef = useRef<number[]>([]);
  const progressTimerRef = useRef<number | null>(null);
  const isUnmountedRef = useRef(false);

  const stopProgressTimer = useCallback(() => {
    if (progressTimerRef.current) clearInterval(progressTimerRef.current);
    progressTimerRef.current = null;
  }, []);

  // Only the playing player may reset the Transport: an idle one would cut off whoever is playing
  const stop = useCallback(() => {
    stopProgressTimer();
    const Tone = getTone();
    scheduledIdsRef.current.forEach(id => Tone?.Transport.clear(id));
    scheduledIdsRef.current = [];
    if (Tone && isPlayingRef.current) {
      Tone.Transport.stop();
      Tone.Transport.position = 0;
    }
    getSampler()?.releaseAll();
    isPlayingRef.current = false;
    setIsPlaying(false);
    setCurrentSeconds(0);
  }, [stopProgressTimer, getTone, getSampler]);

  const claimTransport = useTransportClaim(stop);

  const startProgressTimer = useCallback((totalSeconds: number) => {
    progressTimerRef.current = window.setInterval(() => {
      const seconds = getTone()?.Transport.seconds ?? 0;
      setCurrentSeconds(seconds);
      if (totalSeconds > 0 && seconds >= totalSeconds) stop();
    }, 50);
  }, [getTone, stop]);

  const play = useCallback(async (notes: TimedNote[], totalSeconds: number) => {
    const loaded = await loadPiano();
    const sampler = getSampler();
    const Tone = getTone();
    if (!loaded || !sampler || !Tone) return;
    if (Tone.context.state !== 'running') await Tone.start();
    if (isUnmountedRef.current) return;

    stop();
    claimTransport();
    Tone.Transport.stop();
    Tone.Transport.position = 0;
    scheduledIdsRef.current = notes.map(note => Tone.Transport.schedule(time => {
      sampler.triggerAttackRelease(note.pitch, note.durationSeconds, time, note.velocity);
    }, note.seconds));
    Tone.Transport.start();

    isPlayingRef.current = true;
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

  return { isPlaying, isLoadingPiano: isLoading, pianoError: loadError, currentSeconds, play, stop };
};
