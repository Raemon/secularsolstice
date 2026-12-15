import type { ComponentProps } from 'react';

// A menu's popup. Position it with className; fill it with MenuItems.
const MenuPanel = ({ className = '', ...props }: ComponentProps<'div'>) => (
  <div role="menu" {...props} className={`flex flex-col bg-[#1b1a28] border border-white/15 rounded-md shadow-xl py-1 z-10 ${className}`} />
);

export default MenuPanel;
