'use client';

import { useState } from 'react';

// Value is '' (no date), 'YYYY', or 'YYYY-MM-DD'.
const ProgramDateInput = ({ value, onChange, disabled }: { value: string; onChange: (value: string) => void; disabled?: boolean }) => {
  const [yearOnly, setYearOnly] = useState(value.length === 4);

  const toggleYearOnly = () => {
    if (disabled) return;
    setYearOnly(!yearOnly);
    // Keep the year when switching to year-only; a lone year can't fill a full date.
    onChange(yearOnly ? '' : value.slice(0, 4));
  };

  const inputClass = 'px-2 py-1 border border-gray-300 bg-transparent disabled:cursor-not-allowed';
  return (
    <div className="flex items-center gap-3">
      {yearOnly ? (
        <input type="number" min={1900} max={2200} placeholder="YYYY" value={value} disabled={disabled}
          onChange={(e) => onChange(e.target.value.slice(0, 4))} className={`${inputClass} w-24`}/>
      ) : (
        <input type="date" value={value} disabled={disabled} onChange={(e) => onChange(e.target.value)} className={`${inputClass} [color-scheme:dark]`}/>
      )}
      <label className={`flex items-center gap-1 text-sm text-gray-300 ${disabled ? 'cursor-not-allowed' : 'cursor-pointer'}`}>
        <input type="checkbox" checked={yearOnly} onChange={toggleYearOnly} disabled={disabled}/>
        Year only
      </label>
    </div>
  );
};

export default ProgramDateInput;
