'use client';

import { useEffect, useMemo, useState } from 'react';
import SlideDisplay from '../../src/components/slides/SlideDisplay';
import { generateSlidesFromHtml, versionContentToSlideHtml } from '../../src/components/slides/slideGenerators';

const PREVIEW_DEBOUNCE_MS = 300;
const LINES_PER_SLIDE = 10;

type PlainTextSlideEditorProps = {
  value: string;
  onChange: (value: string) => void;
  label: string;
};

const PlainTextSlideEditor = ({ value, onChange, label }: PlainTextSlideEditorProps) => {
  const [previewValue, setPreviewValue] = useState(value);

  useEffect(() => {
    const timer = setTimeout(() => setPreviewValue(value), PREVIEW_DEBOUNCE_MS);
    return () => clearTimeout(timer);
  }, [value]);

  const slides = useMemo(() => {
    if (!previewValue.trim()) return [];
    try {
      return generateSlidesFromHtml(versionContentToSlideHtml(previewValue, label), { linesPerSlide: LINES_PER_SLIDE });
    } catch (err) {
      console.error('Failed to preview slides:', err);
      return [];
    }
  }, [previewValue, label]);

  return (
    <div className="space-y-2">
      <div className="text-xs text-gray-400">
        A blank line starts a new stanza, <code>---</code> starts a new slide, <code>[text]</code> is hidden from slides and <code>[[text]]</code> shows as a note.
      </div>
      <div className="flex flex-col md:flex-row gap-2">
        <textarea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          aria-label={`Text of ${label}`}
          placeholder="Enter text..."
          className="w-full h-64 md:h-[calc(100vh-7rem)] md:flex-1 md:min-w-0 md:sticky md:top-14 md:self-start p-2 bg-black text-sm font-mono border outline-none resize-none"
        />
        <div className="md:flex-1 min-w-0 p-2 border">
          <SlideDisplay slides={slides} />
        </div>
      </div>
    </div>
  );
};

export default PlainTextSlideEditor;
