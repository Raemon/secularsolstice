import type { ButtonHTMLAttributes } from 'react';

const ProgramActionButton = ({ className = '', ...buttonProps }: ButtonHTMLAttributes<HTMLButtonElement>) => (
  <button type="button" {...buttonProps} className={`text-sm italic py-1 text-gray-400 hover:text-white transition-colors ${className}`} />
);

export default ProgramActionButton;
