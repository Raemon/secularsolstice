// The checkbox that makes a new or existing song or program a draft, listed only for its creator and admins.
const DraftCheckbox = ({ checked, onChange, disabled = false, label = 'Save as draft', className = 'text-sm' }: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  disabled?: boolean;
  label?: string;
  className?: string;
}) => (
  <label className={`flex items-center gap-2 text-gray-300 ${disabled ? 'opacity-50' : 'cursor-pointer'} ${className}`}>
    <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
    {label} (only you and admins will see it listed)
  </label>
);

export default DraftCheckbox;
