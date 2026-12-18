'use client';
import React, { ReactNode, useEffect } from "react";
import { useFloating, autoUpdate, offset, flip, shift } from '@floating-ui/react-dom';

const BG_COLOR = '#22212c';

// Triangle pointing back at the anchor, per resolved placement side
const TRIANGLE_STYLES: Record<string, React.CSSProperties> = {
  right: {
    left: 0,
    top: '50%',
    transform: 'translateX(-100%) translateY(-50%)',
    borderWidth: '8px 10px 8px 0',
    borderColor: `transparent ${BG_COLOR} transparent transparent`,
  },
  left: {
    left: '100%',
    top: '50%',
    transform: 'translateY(-50%)',
    borderWidth: '8px 0 8px 10px',
    borderColor: `transparent transparent transparent ${BG_COLOR}`,
  },
};

/** Dark popup floated beside a screen point on the globe, with a triangle pointing at it. */
export const GlobePopupShell = ({screenCoords, className, children}: {
  screenCoords: { x: number; y: number };
  /** Extra classes, e.g. max width. */
  className: string;
  children: ReactNode;
}) => {
  const { refs, floatingStyles, placement } = useFloating({
    placement: 'right',
    middleware: [offset(25), flip({ fallbackPlacements: ['left'] }), shift({ padding: 8 })],
    whileElementsMounted: autoUpdate,
  });

  useEffect(() => {
    refs.setReference({
      getBoundingClientRect: () => ({
        width: 0,
        height: 0,
        x: screenCoords.x,
        y: screenCoords.y,
        top: screenCoords.y,
        left: screenCoords.x,
        right: screenCoords.x,
        bottom: screenCoords.y,
      }),
    });
  }, [refs, screenCoords.x, screenCoords.y]);

  return (
    <div
      ref={refs.setFloating}
      style={floatingStyles}
      className={`bg-[#22212c] text-white z-[10000000000] relative rounded-md shadow-xl p-2.5 ${className}`}
    >
      <div className="absolute" style={{ width: 0, height: 0, borderStyle: 'solid', ...TRIANGLE_STYLES[placement.split('-')[0]] }} />
      {children}
    </div>
  );
};
