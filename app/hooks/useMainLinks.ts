'use client';

import useIsClient from './useIsClient';
import { MAIN_LINKS, mainLinksFor } from '../navLinks';

// Pages may be prerendered on another day, so seasonal links are only picked after hydration.
export const useMainLinks = () => {
  const isClient = useIsClient();
  return isClient ? mainLinksFor(new Date()) : MAIN_LINKS.filter(link => !link.isVisible);
};
