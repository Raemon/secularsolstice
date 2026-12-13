'use client';

import Tooltip from '../components/Tooltip';

const TransposeControls = ({value, onChange, className}: {value: number; onChange: (value: number) => void; className?: string}) => {
  const displayValue = value > 0 ? `+${value}` : `${value}`;
  const handleChange = (delta: number) => {
    onChange(value + delta);
  };

  return (
    <div className='flex items-center print:hidden justify-center gap-1 text-xs text-gray-400 flex-wrap'>
      <span>Transpose</span>
      <div className='flex items-center gap-1'>
        <Tooltip content="Transpose down a half step" placement="bottom-end">
          <button
            onClick={() => handleChange(-1)}
            className="px-3 py-1.5 sm:px-2 sm:py-0.5 bg-gray-800 text-gray-200"
            aria-label="Transpose down a half step"
          >
            -
          </button>
        </Tooltip>
        <span className="min-w-[1.5rem] text-center text-gray-200">{displayValue}</span>
        <Tooltip content="Transpose up a half step" placement="bottom-end">
          <button
            onClick={() => handleChange(1)}
            className="px-3 py-1.5 sm:px-2 sm:py-0.5 bg-gray-800 text-gray-200"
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
