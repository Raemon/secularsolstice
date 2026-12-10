'use client';

import type { ReactNode } from 'react';

type SlideControlButtonProps = {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  dimmed?: boolean;
  children: ReactNode;
};

const SlideControlButton = ({ label, onClick, disabled, dimmed, children }: SlideControlButtonProps) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    title={label}
    aria-label={label}
    className={`w-7 h-7 flex items-center justify-center rounded text-white ${dimmed ? 'opacity-20 hover:opacity-50' : 'opacity-40 hover:opacity-90'} hover:bg-white/10 transition-opacity disabled:opacity-20 disabled:cursor-default`}
  >
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      {children}
    </svg>
  </button>
);

export default SlideControlButton;
