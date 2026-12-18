'use client';

import { useEffect, useState } from 'react';
import { MAIN_LINKS, mainLinksFor } from './navLinks';

// Pages may be prerendered on another day, so the seasonal links are picked after mount to avoid a hydration mismatch.
export const useMainLinks = () => {
  const [links, setLinks] = useState(MAIN_LINKS);
  useEffect(() => setLinks(mainLinksFor(new Date())), []);
  return links;
};
