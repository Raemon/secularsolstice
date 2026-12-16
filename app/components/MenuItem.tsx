import type { ReactNode } from 'react';
import Tooltip from './Tooltip';
import { menuItemClass } from './menuClasses';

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
      className={`${menuItemClass} aria-checked:text-white ${checked ? 'bg-white/5' : ''}`}
    >
      {children}
    </button>
  );

  if (!tip) return row;
  return <Tooltip content={tip} placement={tipSide} maxWidth={tipMaxWidth} noMargin={false}>{row}</Tooltip>;
};

export default MenuItem;
