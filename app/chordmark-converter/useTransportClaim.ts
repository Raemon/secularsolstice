import { useCallback, useEffect, useRef } from 'react';

type Owner = { stop: () => void };

let owner: Owner | null = null;

// Tone.Transport is global, so a player claims it before scheduling, which stops the player that had it
export const useTransportClaim = (stop: () => void) => {
  const self = useRef<Owner>({ stop });

  useEffect(() => {
    self.current.stop = stop;
  }, [stop]);

  useEffect(() => () => {
    if (owner === self.current) owner = null;
  }, []);

  return useCallback(() => {
    if (owner !== self.current) owner?.stop();
    owner = self.current;
  }, []);
};
