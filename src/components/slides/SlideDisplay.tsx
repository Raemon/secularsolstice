'use client';

import type { Slide } from './types';
import SlideItem from './SlideItem';

/**
 * Displays a collection of slides as a preview/thumbnail view
 * Used in editors and viewers to show all slides at once
 */
const SlideDisplay = ({slides}:{slides: Slide[]}) => {
  if (!slides || slides.length === 0) {
    return <div className="text-xs text-gray-400">No slides generated</div>;
  }

  return (
    <div className="space-y-2">
      {slides.map((slide, slideIndex) => (
        <SlideItem
          key={slideIndex}
          slide={slide}
        />
      ))}
    </div>
  );
};

export default SlideDisplay;

