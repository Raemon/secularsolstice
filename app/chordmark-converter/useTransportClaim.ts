import { useCallback, useRef } from 'react';

type Owner = { stop: () => void };

let owner: Owner | null = null;

// Tone.Transport is global. A player claims it before scheduling, which stops the player that had it,
// and a player may only stop or rewind the Transport while it owns it.
export const useTransportClaim = () => {
  const self = useRef<Owner>({ stop: () => {} });

  const claimTransport = useCallback((stop: () => void) => {
    if (owner !== self.current) owner?.stop();
    self.current.stop = stop;
    owner = self.current;
  }, []);

  const ownsTransport = useCallback(() => owner === self.current, []);

  return { claimTransport, ownsTransport };
};
