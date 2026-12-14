'use client';

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import Tooltip from '../components/Tooltip';

const MIN_HEIGHT_PX = 300;

const lineTop = (line: number) => `calc(${line} * var(--chart-line-height))`;

// A textarea that grows with its content. On desktop, hovering a line shows a
// play arrow in the left margin, so the text itself stays flush-left.
const PlayableTextarea = ({ value, onChange, placeholder, onPlayLine, activeLine }: {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  onPlayLine: (line: number) => void;
  activeLine: number | null;
}) => {
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [hoverLine, setHoverLine] = useState<number | null>(null);
  const lineCount = value ? value.split('\n').length : 0;

  const fitHeight = useCallback(() => {
    const textarea = textareaRef.current;
    if (!textarea || !textarea.offsetWidth) return;
    textarea.style.height = 'auto';
    textarea.style.height = `${Math.max(textarea.scrollHeight, MIN_HEIGHT_PX)}px`;
  }, []);

  useLayoutEffect(fitHeight, [value, fitHeight]);

  // Re-fit when the width changes, including when a hidden tab becomes visible.
  useEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    let lastWidth = textarea.offsetWidth;
    const observer = new ResizeObserver(() => {
      if (textarea.offsetWidth === lastWidth) return;
      lastWidth = textarea.offsetWidth;
      fitHeight();
    });
    observer.observe(textarea);
    return () => observer.disconnect();
  }, [fitHeight]);

  const lineAt = (clientY: number) => {
    const textarea = textareaRef.current;
    if (!textarea) return null;
    const lineHeight = parseFloat(getComputedStyle(textarea).lineHeight);
    const line = Math.floor((clientY - textarea.getBoundingClientRect().top) / lineHeight);
    return line >= 0 && line < lineCount ? line : null;
  };

  return (
    <div
      className="relative md:-ml-7 md:pl-7"
      onMouseMove={(e) => setHoverLine(lineAt(e.clientY))}
      onMouseLeave={() => setHoverLine(null)}
    >
      {activeLine !== null && activeLine < lineCount && (
        <div aria-hidden="true" className="hidden md:block absolute left-3 w-1 rounded-full bg-blue-400/70" style={{ top: lineTop(activeLine), height: 'var(--chart-line-height)' }} />
      )}
      {hoverLine !== null && (
        <div className="hidden md:flex absolute left-0 w-6 items-center justify-center" style={{ top: lineTop(hoverLine), height: 'var(--chart-line-height)' }}>
          <Tooltip content="Play from here" placement="left">
            <button type="button" onClick={() => onPlayLine(hoverLine)} aria-label={`Play from line ${hoverLine + 1}`} className="text-[10px] text-gray-500 hover:text-blue-400">
              ▶
            </button>
          </Tooltip>
        </div>
      )}
      <textarea
        ref={textareaRef}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label="Chordmark"
        spellCheck={false}
        className="block w-full p-0 bg-transparent text-chart font-mono whitespace-pre border-0 outline-none resize-none overflow-x-auto overflow-y-hidden scrollbar-hide placeholder:text-gray-600"
        style={{ lineHeight: 'var(--chart-line-height)' }}
      />
    </div>
  );
};

export default PlayableTextarea;
