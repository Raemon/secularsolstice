'use client';

import type { ReactNode } from 'react';

type SlideControlButtonProps = {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  children: ReactNode;
};

const SlideControlButton = ({ label, onClick, disabled, children }: SlideControlButtonProps) => (
  <div className="relative group">
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className="w-7 h-7 flex items-center justify-center rounded text-white opacity-40 hover:opacity-90 focus-visible:opacity-90 hover:bg-white/10 transition-opacity disabled:opacity-20 disabled:cursor-default"
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
        {children}
      </svg>
    </button>
    <div
      role="tooltip"
      className="pointer-events-none absolute top-full right-0 mt-1 whitespace-nowrap rounded bg-black/80 px-2 py-1 text-xs text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-within:opacity-100"
    >
      {label}
    </div>
  </div>
);

export default SlideControlButton;
