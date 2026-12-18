import type { ReactNode } from 'react';

const PlayIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="currentColor" className="h-3.5 w-3.5 translate-x-px" aria-hidden="true">
    <path d="M4 2.6v10.8a.6.6 0 0 0 .92.5l8.3-5.4a.6.6 0 0 0 0-1L4.92 2.1A.6.6 0 0 0 4 2.6z" />
  </svg>
);

const StopIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="currentColor" className="h-3 w-3" aria-hidden="true">
    <rect x="3" y="3" width="10" height="10" rx="1.5" />
  </svg>
);

const LoadingSpinner = () => (
  <span className="h-3 w-3 rounded-full border-2 border-white/40 border-t-white animate-spin" aria-hidden="true" />
);

// The bar above a playable song. data-player-bar lets the version header drop its divider.
const PlayerBar = ({isPlaying, isLoading, onToggle, trailingControls, children}: {
  isPlaying: boolean;
  isLoading: boolean;
  onToggle: () => void;
  /** Shown at the end of the bar. */
  trailingControls?: ReactNode;
  children?: ReactNode;
}) => (
  <div data-player-bar className="flex items-center gap-x-4 gap-y-2 flex-wrap text-xs border border-white/25 rounded-xl p-1.5 mb-4 print:hidden">
    <button
      onClick={onToggle}
      disabled={isLoading}
      aria-label={isPlaying ? 'Stop' : 'Play'}
      className="flex h-9 w-9 sm:h-7 sm:w-7 shrink-0 items-center justify-center rounded-full bg-blue-600 text-white hover:bg-blue-500 disabled:bg-gray-600"
    >
      {isLoading ? <LoadingSpinner /> : isPlaying ? <StopIcon /> : <PlayIcon />}
    </button>
    {children}
    {trailingControls && <div className="ml-auto flex items-center gap-2">{trailingControls}</div>}
  </div>
);

export default PlayerBar;
