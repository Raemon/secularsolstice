'use client';

import { useEffect, useRef, useState, type ReactNode } from 'react';
import { segmentButtonClass } from '../components/toolbarButtonClass';

const DEFAULT_SPLIT = 50;
const MIN_SPLIT = 20;
const MAX_SPLIT = 80;

const clampSplit = (split: number) => Math.min(MAX_SPLIT, Math.max(MIN_SPLIT, split));

const useStoredSplit = (storageKey: string) => {
  const [split, setSplit] = useState(DEFAULT_SPLIT);
  useEffect(() => {
    const stored = Number(window.localStorage.getItem(storageKey));
    if (stored) setSplit(clampSplit(stored));
  }, [storageKey]);
  const saveSplit = (value: number) => {
    try { window.localStorage.setItem(storageKey, String(value)); } catch { /* storage unavailable */ }
  };
  return { split, setSplit, saveSplit };
};

type Tab = { label: string; content: ReactNode };

// Two panes side by side with a draggable divider on desktop; tabs on mobile.
const ResizableSplit = ({ left, right, storageKey }: { left: Tab; right: Tab; storageKey: string }) => {
  const { split, setSplit, saveSplit } = useStoredSplit(storageKey);
  const [mobileTab, setMobileTab] = useState<'left' | 'right'>('left');
  const containerRef = useRef<HTMLDivElement>(null);
  const isDragging = useRef(false);

  const splitAt = (clientX: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect) return split;
    return clampSplit(((clientX - rect.left) / rect.width) * 100);
  };

  const commit = (value: number) => {
    setSplit(value);
    saveSplit(value);
  };

  return (
    <div>
      <div className="md:hidden flex gap-1 mb-3">
        <button type="button" onClick={() => setMobileTab('left')} className={segmentButtonClass(mobileTab === 'left')}>{left.label}</button>
        <button type="button" onClick={() => setMobileTab('right')} className={segmentButtonClass(mobileTab === 'right')}>{right.label}</button>
      </div>
      <div ref={containerRef} className="md:flex" style={{ '--split': `${split}%` } as React.CSSProperties}>
        <div className={`${mobileTab === 'left' ? '' : 'hidden'} md:block md:w-[var(--split)] min-w-0 md:pr-4`}>
          {left.content}
        </div>
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize panes"
          aria-valuenow={Math.round(split)}
          aria-valuemin={MIN_SPLIT}
          aria-valuemax={MAX_SPLIT}
          tabIndex={0}
          onPointerDown={(e) => { e.preventDefault(); isDragging.current = true; e.currentTarget.setPointerCapture(e.pointerId); }}
          onPointerMove={(e) => { if (isDragging.current) setSplit(splitAt(e.clientX)); }}
          onPointerUp={(e) => { if (isDragging.current) commit(splitAt(e.clientX)); isDragging.current = false; }}
          onLostPointerCapture={() => { isDragging.current = false; }}
          onDoubleClick={() => commit(DEFAULT_SPLIT)}
          onKeyDown={(e) => {
            if (e.key === 'ArrowLeft') commit(clampSplit(split - 2));
            if (e.key === 'ArrowRight') commit(clampSplit(split + 2));
          }}
          className="hidden md:flex relative z-10 shrink-0 w-3 -mx-1.5 justify-center cursor-col-resize touch-none group outline-none"
        >
          <div className="w-px h-full bg-white/15 transition-colors group-hover:bg-white/40 group-focus-visible:bg-white/60 group-active:bg-white/60" />
        </div>
        <div className={`${mobileTab === 'right' ? '' : 'hidden'} md:block flex-1 min-w-0 md:pl-4`}>
          {right.content}
        </div>
      </div>
    </div>
  );
};

export default ResizableSplit;
