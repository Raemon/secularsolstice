'use client';

import { usePathname } from 'next/navigation';
import Header from './Header';

// The room the header takes up: it's in flow on mobile, but overlaps the page on desktop.
export const SiteHeaderSpacer = () => <div className="h-14 lg:h-[45px]" />;

const ConditionalHeader = () => {
  const pathname = usePathname();

  if (pathname?.includes('/slides')) return null;
  return (
    <>
      <Header />
      <div className="hidden lg:block h-[45px]" />
    </>
  );
};

export default ConditionalHeader;
