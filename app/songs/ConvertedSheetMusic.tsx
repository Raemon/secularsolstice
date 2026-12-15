'use client';

import type { ReactNode } from 'react';
import SheetMusicViewer from './SheetMusicViewer';
import { convertUrlToMusicXml } from '@/lib/lilypondServerClient';
import { loadConversion, readText, useConversion } from './savedConversion';
import type { SongVersion } from './types';

// Sheet music for files that MuseScore converts to MusicXML: .mscz and MIDI
const ConvertedSheetMusic = ({ url, filename, version, trailingControls, embedded }: {
  url: string;
  filename: string;
  version?: SongVersion | null;
  trailingControls?: ReactNode;
  /** The host has its own player and view switch. */
  embedded?: boolean;
}) => {
  const { value: musicXml, error, isConverting } = useConversion(url, () => loadConversion({
    versionId: version?.id,
    kind: 'musicXml',
    renderedContent: version?.renderedContent,
    read: readText,
    convertInBrowser: () => convertUrlToMusicXml(url, filename),
  }));

  return (
    <>
      {isConverting && <div className="flex items-center justify-between gap-4 text-gray-400 text-xs py-2">Converting to sheet music... {trailingControls}</div>}
      {error && <div className="flex items-center justify-between gap-4 text-red-400 text-xs py-2">Conversion error: {error} {trailingControls}</div>}
      {musicXml && <SheetMusicViewer musicXml={musicXml} version={version} trailingControls={trailingControls} embedded={embedded} />}
    </>
  );
};

export default ConvertedSheetMusic;
