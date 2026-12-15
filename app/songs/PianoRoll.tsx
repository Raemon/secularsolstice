'use client';

import { memo, useEffect, useMemo, useRef, useState } from 'react';
import { formatTime } from './MidiPlayer';
import type { MidiNote } from './useMidiPlayback';

const PIXELS_PER_SECOND = 48;
const MIN_HEIGHT = 96;
const MAX_HEIGHT = 320;
const IDEAL_ROW_HEIGHT = 7;
const MIN_ROWS = 12;
const SECONDS_TO_LEAVE_A_SCROLLING_USER_ALONE = 3;
const SEMITONES_PER_OCTAVE = 12;

// Categorical colours checked for colour-blind separation on the site's dark background, in a fixed order.
// Tracks past the last one share a neutral grey rather than a made-up hue.
const TRACK_COLORS = ['#338ced', '#e76624', '#00a888', '#d28e05', '#e24d8b', '#0aac23', '#9887ef', '#eb6263'];
const OTHER_TRACKS_COLOR = '#9c9c9c';

const trackColor = (track: number) => TRACK_COLORS[track] ?? OTHER_TRACKS_COLOR;

type Layout = { lowest: number; rows: number; rowHeight: number; width: number; height: number };

const layOut = (notes: MidiNote[], totalSeconds: number): Layout => {
  const pitches = notes.map(note => note.midiNumber);
  const highest = Math.max(...pitches) + 1;
  const rows = Math.max(MIN_ROWS, highest - Math.min(...pitches) + 2);
  const lowest = highest - rows + 1;
  const height = Math.min(MAX_HEIGHT, Math.max(MIN_HEIGHT, rows * IDEAL_ROW_HEIGHT));
  return { lowest, rows, rowHeight: height / rows, width: Math.ceil(totalSeconds * PIXELS_PER_SECOND), height };
};

const rowTop = ({ lowest, rows, rowHeight }: Layout, midiNumber: number) => (rows - 1 - (midiNumber - lowest)) * rowHeight;

const octaveLines = (layout: Layout) => {
  const firstC = Math.ceil(layout.lowest / SEMITONES_PER_OCTAVE) * SEMITONES_PER_OCTAVE;
  const count = Math.max(0, Math.ceil((layout.lowest + layout.rows - firstC) / SEMITONES_PER_OCTAVE));
  return Array.from({ length: count }, (_, octave) => rowTop(layout, firstC + octave * SEMITONES_PER_OCTAVE) + layout.rowHeight);
};

// Where tracks play the same note (a piano doubling the melody), the earlier track's note is the one left showing
const lastTrackFirst = (notes: MidiNote[]) => [...notes].sort((a, b) => b.track - a.track);

// Memoized so that the playhead moving doesn't redraw every note
const Notes = memo(({notes, trackNames, layout}: {notes: MidiNote[]; trackNames: string[]; layout: Layout}) => (
  <>
    {octaveLines(layout).map(y => <line key={y} x1={0} x2={layout.width} y1={y} y2={y} className="stroke-white/10" />)}
    {lastTrackFirst(notes).map((note, index) => (
      <rect
        key={index}
        data-note={[note.pitch, trackNames.length > 1 && trackNames[note.track], formatTime(note.seconds)].filter(Boolean).join(' · ')}
        x={note.seconds * PIXELS_PER_SECOND}
        y={rowTop(layout, note.midiNumber) + 0.5}
        width={Math.max(2, note.durationSeconds * PIXELS_PER_SECOND - 1)}
        height={Math.max(2, layout.rowHeight - 1)}
        rx={1.5}
        fill={trackColor(note.track)}
      />
    ))}
  </>
));
Notes.displayName = 'Notes';

// Scrolls just far enough to keep the playhead in view, leaving most of the width for what comes next.
// Someone scrolling the roll themselves is left alone for a few seconds.
const useFollowPlayhead = (playheadX: number, isPlaying: boolean) => {
  const scrollerRef = useRef<HTMLDivElement>(null);
  const userScrolledAtRef = useRef(0);

  useEffect(() => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    const userIsScrolling = Date.now() - userScrolledAtRef.current < SECONDS_TO_LEAVE_A_SCROLLING_USER_ALONE * 1000;
    const isInView = playheadX >= scroller.scrollLeft && playheadX <= scroller.scrollLeft + scroller.clientWidth * 0.8;
    if (!isPlaying) scroller.scrollLeft = 0;
    else if (!isInView && !userIsScrolling) scroller.scrollLeft = playheadX - scroller.clientWidth * 0.2;
  }, [playheadX, isPlaying]);

  const noteUserScroll = () => { userScrolledAtRef.current = Date.now(); };

  return { scrollerRef, noteUserScroll };
};

const PianoRoll = ({notes, trackNames, totalSeconds, currentSeconds, isPlaying}: {
  notes: MidiNote[];
  trackNames: string[];
  totalSeconds: number;
  currentSeconds: number;
  isPlaying: boolean;
}) => {
  const [hoveredNote, setHoveredNote] = useState<string | null>(null);
  const playheadX = currentSeconds * PIXELS_PER_SECOND;
  const { scrollerRef, noteUserScroll } = useFollowPlayhead(playheadX, isPlaying);

  const layout = useMemo(() => (notes.length > 0 ? layOut(notes, totalSeconds) : null), [notes, totalSeconds]);

  if (!layout) return null;

  return (
    <div>
      <div ref={scrollerRef} onWheel={noteUserScroll} onPointerDown={noteUserScroll} onTouchMove={noteUserScroll} className="overflow-x-auto rounded-md bg-white/5">
        <svg
          role="img"
          aria-label={`Piano roll: ${notes.length} ${notes.length === 1 ? 'note' : 'notes'} over ${formatTime(totalSeconds)}`}
          width={layout.width}
          height={layout.height}
          className="block"
          onMouseOver={event => setHoveredNote((event.target as SVGElement).dataset.note ?? null)}
          onMouseLeave={() => setHoveredNote(null)}
        >
          <Notes notes={notes} trackNames={trackNames} layout={layout} />
          {isPlaying && <line x1={playheadX} x2={playheadX} y1={0} y2={layout.height} className="stroke-white" strokeWidth={1.5} />}
        </svg>
      </div>
      <div className="mt-2 flex min-h-5 flex-wrap items-center gap-x-4 gap-y-1 text-xs text-gray-400">
        {trackNames.length > 1 && trackNames.map((name, track) => (
          <span key={track} className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: trackColor(track) }} />
            {name}
          </span>
        ))}
        {hoveredNote && <span className="ml-auto tabular-nums text-gray-100">{hoveredNote}</span>}
      </div>
    </div>
  );
};

export default PianoRoll;
