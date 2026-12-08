import { useEffect, RefObject } from 'react';

/**
 * Custom hook to highlight the active line in rendered chordmark content.
 * Updates DOM attributes to mark the current line for CSS styling.
 */
export const useLineHighlighting = (
  contentRef: RefObject<HTMLElement | null>,
  lineIndex: number | null
) => {
  useEffect(() => {
    const container = contentRef.current;
    if (!container) return;

    container.querySelectorAll('[data-line-active]').forEach(line => line.removeAttribute('data-line-active'));
    if (lineIndex === null) return;

    // Add active marker to current line
    const activeLine = container.querySelector(`[data-line-index="${lineIndex}"]`);
    if (activeLine) {
      activeLine.setAttribute('data-line-active', 'true');
    }
  }, [contentRef, lineIndex]);
};

