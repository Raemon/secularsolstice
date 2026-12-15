import type { ReactNode } from 'react';
import Tooltip from './Tooltip';

// A row in a MenuPanel. Pass `checked` to make it one of a pick-one set, `tip` to explain it on hover.
const MenuItem = ({ onSelect, checked, tip, tipSide = 'right', tipMaxWidth, children }: {
  onSelect: () => void;
  checked?: boolean;
  tip?: ReactNode;
  tipSide?: 'left' | 'right';
  tipMaxWidth?: number;
  children: ReactNode;
}) => {
  const row = (
    <button
      type="button"
      role={checked === undefined ? 'menuitem' : 'menuitemradio'}
      aria-checked={checked}
      onClick={onSelect}
      className={`block w-full px-3 py-1.5 text-left text-sm text-gray-200 outline-none hover:bg-white/10 focus-visible:bg-white/10 aria-checked:text-white ${checked ? 'bg-white/5' : ''}`}
    >
      {children}
    </button>
  );

  if (!tip) return row;
  return <Tooltip content={tip} placement={tipSide} maxWidth={tipMaxWidth} noMargin={false}>{row}</Tooltip>;
};

export default MenuItem;
