'use client';

import { useCallback, useEffect, useState, type ReactNode } from 'react';
import ViewModeSelect from '../components/ViewModeSelect';
import ConvertedSheetMusic from './ConvertedSheetMusic';
import { MidiPlayerBar } from './MidiPlayer';
import PianoRoll from './PianoRoll';
import { fetchMidiFile, useMidiPlayback } from './useMidiPlayback';
import type { SongVersion } from './types';

type MidiView = 'piano-roll' | 'sheet-music';

const MIDI_VIEWS: {id: MidiView, label: string}[] = [
  { id: 'piano-roll', label: 'Piano Roll' },
  { id: 'sheet-music', label: 'Sheet Music' },
];

// A MIDI file's player, over its notes as a piano roll or (converted on request) as sheet music.
// Give it a key that changes with the url.
const MidiViewer = ({url, filename, version, trailingControls, print}: {
  url: string;
  filename: string;
  version?: SongVersion | null;
  trailingControls?: ReactNode;
  /** On paper the piano roll would be cut off at the page's width, so print starts on sheet music. */
  print?: boolean;
}) => {
  const [view, setView] = useState<MidiView>(print ? 'sheet-music' : 'piano-roll');
  const loadMidi = useCallback(() => fetchMidiFile(url), [url]);
  const playback = useMidiPlayback(loadMidi);
  const { loadNotes, notes, trackNames, totalSeconds, currentSeconds, isPlaying } = playback;

  useEffect(() => {
    void loadNotes();
  }, [loadNotes]);

  return (
    <div>
      <MidiPlayerBar playback={playback} trailingControls={trailingControls} />
      <div className="mb-2"><ViewModeSelect value={view} options={MIDI_VIEWS} onChange={setView} /></div>
      {view === 'piano-roll' && <PianoRoll notes={notes} trackNames={trackNames} totalSeconds={totalSeconds} currentSeconds={currentSeconds} isPlaying={isPlaying} />}
      {view === 'sheet-music' && <ConvertedSheetMusic url={url} filename={filename} version={version} embedded />}
    </div>
  );
};

export default MidiViewer;
