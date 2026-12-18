'use client';

import { useRouter } from 'next/navigation';
import SlideControlButton from './SlideControlButton';

// Opened straight from a link there's nothing to go back to, so fall back to `href`.
const SlideBackButton = ({ href }: { href: string }) => {
  const router = useRouter();
  const goBack = () => window.history.length > 1 ? router.back() : router.push(href);

  return (
    <SlideControlButton label="Back" onClick={goBack} tooltipPlacement="bottom-start">
      <path d="M15 18l-6-6 6-6" />
    </SlideControlButton>
  );
};

export default SlideBackButton;
