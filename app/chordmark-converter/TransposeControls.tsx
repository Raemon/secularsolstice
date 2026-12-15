'use client';

import Tooltip from '../components/Tooltip';

const TransposeControls = ({value, onChange}: {value: number; onChange: (value: number) => void}) => {
  const displayValue = value > 0 ? `+${value}` : `${value}`;
  const handleChange = (delta: number) => {
    onChange(value + delta);
  };

  const stepButtonClasses = 'px-2.5 py-1.5 sm:px-1.5 sm:py-0.5 text-gray-400 hover:bg-white/10 hover:text-gray-100';

  return (
    <div className='flex items-center print:hidden gap-1.5 font-sans text-xs text-gray-400'>
      <span>Transpose</span>
      <div className='flex items-center overflow-hidden rounded-md bg-white/5'>
        <Tooltip content="Transpose down a half step" placement="bottom-end">
          <button onClick={() => handleChange(-1)} className={stepButtonClasses} aria-label="Transpose down a half step">
            −
          </button>
        </Tooltip>
        <span className="min-w-[1.75rem] text-center text-gray-100 tabular-nums">{displayValue}</span>
        <Tooltip content="Transpose up a half step" placement="bottom-end">
          <button onClick={() => handleChange(1)} className={stepButtonClasses} aria-label="Transpose up a half step">
            +
          </button>
        </Tooltip>
      </div>
    </div>
  );
};

export default TransposeControls;
