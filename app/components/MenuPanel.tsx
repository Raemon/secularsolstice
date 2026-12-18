import type { ComponentProps } from 'react';
import { menuPanelClass } from './menuClasses';

// A menu's popup. Position it with className; fill it with MenuItems. `skin` replaces the default colors and border.
const MenuPanel = ({ className = '', skin = menuPanelClass, ...props }: ComponentProps<'div'> & { skin?: string }) => (
  <div role="menu" {...props} className={`flex flex-col ${skin} ${className}`} />
);

export default MenuPanel;
