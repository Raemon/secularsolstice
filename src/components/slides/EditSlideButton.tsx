'use client';

import SlideControlButton from './SlideControlButton';

const EditSlideButton = ({ onClick }: { onClick: () => void }) => (
  <SlideControlButton label="Edit" onClick={onClick}>
    <path d="M4 20h4L18.5 9.5a2.1 2.1 0 0 0-4-4L4 16v4zM13.5 6.5l4 4" />
  </SlideControlButton>
);

export default EditSlideButton;
