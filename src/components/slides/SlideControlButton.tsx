'use client';

import type { ComponentProps, ReactNode } from 'react';
import Tooltip from '../../../app/components/Tooltip';

type SlideControlButtonProps = {
  label: string;
  onClick: () => void;
  disabled?: boolean;
  tooltipPlacement?: ComponentProps<typeof Tooltip>['placement'];
  children: ReactNode;
};

const SlideControlButton = ({ label, onClick, disabled, tooltipPlacement = 'bottom-end', children }: SlideControlButtonProps) => (
  <Tooltip content={<span className="whitespace-nowrap text-xs">{label}</span>} placement={tooltipPlacement} inlineBlock>
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className={`w-7 h-7 flex items-center justify-center rounded text-white opacity-40 hover:opacity-90 focus-visible:opacity-90 hover:bg-white/10 transition-opacity disabled:opacity-20 disabled:cursor-default`}
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
        {children}
      </svg>
    </button>
  </Tooltip>
);

export default SlideControlButton;
