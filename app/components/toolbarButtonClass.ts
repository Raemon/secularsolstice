export const toolbarButtonClass = 'text-xs leading-tight px-3 py-2 md:py-1.5 border border-white/25 rounded-md text-gray-100 whitespace-nowrap transition-colors hover:border-white/50 hover:text-white';

/** The main action of a form: white on black. */
export const primaryButtonClass = 'text-sm px-4 py-1.5 rounded-md bg-white text-black font-medium hover:bg-gray-200 disabled:opacity-50 disabled:cursor-not-allowed transition-colors';

/** A secondary action: plain black. */
export const secondaryButtonClass = 'text-sm px-4 py-1.5 rounded-md bg-black text-white border border-white/15 hover:bg-gray-800 disabled:opacity-50 disabled:cursor-not-allowed transition-colors';

/** One option in a row of mutually exclusive views. */
export const segmentButtonClass = (active: boolean) =>
  `text-xs leading-tight px-2.5 py-1.5 rounded-md whitespace-nowrap transition-colors ${active ? 'bg-white/15 text-white' : 'text-gray-400 hover:bg-white/5 hover:text-white'}`;

/** A filter that can be switched off. */
export const toggleButtonClass = (on: boolean) => `${toolbarButtonClass} ${on ? '' : 'opacity-60'}`;
