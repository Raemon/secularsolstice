export const toolbarButtonClass = 'text-xs leading-tight px-3 py-2 md:py-1.5 border border-white/25 rounded-md text-gray-100 whitespace-nowrap transition-colors hover:border-white/50 hover:text-white';

/** One option in a row of mutually exclusive views. */
export const segmentButtonClass = (active: boolean) =>
  `text-xs leading-tight px-2.5 py-1.5 rounded-md whitespace-nowrap transition-colors ${active ? 'bg-white/15 text-white' : 'text-gray-400 hover:bg-white/5 hover:text-white'}`;

/** A filter that can be switched off. */
export const toggleButtonClass = (on: boolean) => `${toolbarButtonClass} ${on ? '' : 'opacity-60'}`;
