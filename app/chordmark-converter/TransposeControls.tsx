'use client';

import Tooltip from '../components/Tooltip';

const TransposeControls = ({value, onChange}: {value: number; onChange: (value: number) => void}) => {
  const displayValue = value > 0 ? `+${value}` : `${value}`;
  const handleChange = (delta: number) => {
    onChange(value + delta);
  };

  return (
    <div className='flex items-center print:hidden justify-center gap-1.5 text-xs text-gray-500 flex-wrap'>
      <span>Transpose</span>
      <div className='flex items-center gap-1'>
        <Tooltip content="Transpose down a half step" placement="bottom-end">
          <button
            onClick={() => handleChange(-1)}
            className="rounded-sm px-3 py-1.5 sm:px-2 sm:py-0.5 bg-white/5 text-gray-100 hover:bg-white/10"
            aria-label="Transpose down a half step"
          >
            -
          </button>
        </Tooltip>
        <span className="min-w-[1.5rem] text-center text-gray-100 tabular-nums">{displayValue}</span>
        <Tooltip content="Transpose up a half step" placement="bottom-end">
          <button
            onClick={() => handleChange(1)}
            className="rounded-sm px-3 py-1.5 sm:px-2 sm:py-0.5 bg-white/5 text-gray-100 hover:bg-white/10"
            aria-label="Transpose up a half step"
          >
            +
          </button>
        </Tooltip>
      </div>
    </div>
  );
};

export default TransposeControls;
