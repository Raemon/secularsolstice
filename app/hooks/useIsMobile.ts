'use client';
import useMediaQuery from './useMediaQuery';

const MOBILE_BREAKPOINT = 1024;

const useIsMobile = (breakpoint: number = MOBILE_BREAKPOINT) => useMediaQuery(`not all and (min-width: ${breakpoint}px)`);

export default useIsMobile;