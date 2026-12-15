'use client';

// Picks how a version is shown: lyrics, sheet music, raw source...
const ViewModeSelect = <T extends string>({value, options, onChange}: {value: T; options: {id: T; label: string}[]; onChange: (value: T) => void}) => (
  <select
    value={value}
    onChange={(e) => onChange(e.target.value as T)}
    aria-label="View"
    className="print:hidden cursor-pointer rounded-md border-0 bg-transparent py-1 pl-0 pr-1 font-sans text-xs text-gray-100 outline-none hover:bg-white/10 focus-visible:bg-white/10 focus-visible:ring-1 focus-visible:ring-white/40 [color-scheme:dark] [field-sizing:content]"
  >
    {options.map(option => <option key={option.id} value={option.id}>{option.label}</option>)}
  </select>
);

export default ViewModeSelect;
