'use client';

import Link from 'next/link';
import { useUser } from '../contexts/UserContext';

// The signed-in account's menu items, shared by the desktop and mobile account menus.
const AccountMenuItems = ({ close, itemClassName }: { close: () => void; itemClassName: string }) => {
  const { logout } = useUser();
  return <>
    <Link role="menuitem" href="/my-content" onClick={close} className={itemClassName}>My content</Link>
    <button type="button" role="menuitem" onClick={() => { close(); logout(); }} className={`${itemClassName} w-full text-left`}>Log out</button>
  </>;
};

export default AccountMenuItems;
