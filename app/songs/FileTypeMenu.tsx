'use client';

import { autoUpdate, detectOverflow, flip, offset, shift, useFloating, type Middleware } from '@floating-ui/react-dom';
import CaretDown from '../components/CaretDown';
import MenuItem from '../components/MenuItem';
import MenuPanel from '../components/MenuPanel';
import Tooltip from '../components/Tooltip';
import { useMenu } from '../components/useMenu';
import { canonicalExtension, type MenuExtension } from './fileExtensions';

type RoomBeside = { left: number; right: number };

const measureRoomBeside: Middleware = {
  name: 'roomBeside',
  fn: async state => {
    const overflow = await detectOverflow(state);
    return { data: { left: -overflow.left, right: -overflow.right } };
  },
};

const useOnScreenMenuPosition = () => {
  const { refs, floatingStyles, middlewareData } = useFloating<HTMLButtonElement>({
    placement: 'bottom-end',
    transform: false, // a transformed menu still widens the page on phones
    middleware: [offset(6), flip({ padding: 8 }), shift({ padding: 8 }), measureRoomBeside],
    whileElementsMounted: autoUpdate,
  });

  return { refs, floatingStyles, roomBeside: middlewareData.roomBeside as RoomBeside | undefined };
};

const tipsWhereTheyFit = (room?: RoomBeside) => {
  if (!room) return { tipSide: 'right' as const, tipMaxWidth: 280 };
  const tipSide = room.right >= 296 || room.right >= room.left ? 'right' as const : 'left' as const;
  return { tipSide, tipMaxWidth: Math.max(120, Math.min(280, room[tipSide] - 16)) };
};

const FormatItem = ({ extension, name, tip, legacy, current, onPick, tipSide, tipMaxWidth }: {
  extension: MenuExtension;
  name: string;
  tip: string;
  legacy?: boolean;
  current?: MenuExtension;
  onPick: (extension: MenuExtension) => void;
  tipSide: 'left' | 'right';
  tipMaxWidth: number;
}) => {
  const selected = extension === current;

  return (
    <MenuItem checked={selected} onSelect={() => onPick(extension)} tip={tip} tipSide={tipSide} tipMaxWidth={tipMaxWidth}>
      <span className="flex items-baseline justify-between gap-6">
        <span className={legacy && !selected ? 'text-gray-400' : ''}>{name}</span>
        <span className={`font-mono text-xs ${selected ? 'text-gray-200' : 'text-gray-400'}`}>.{extension}</span>
      </span>
    </MenuItem>
  );
};

// A custom menu rather than a native <select> so each format can carry its name and a tooltip.
const FileTypeMenu = ({ extension, onChange }: { extension: string; onChange: (extension: string) => void }) => {
  const menu = useMenu();
  const { refs, floatingStyles, roomBeside } = useOnScreenMenuPosition();
  const tips = tipsWhereTheyFit(roomBeside);

  const pick = (picked: MenuExtension) => {
    onChange(picked);
    menu.close();
  };
  const item = { current: canonicalExtension(extension), onPick: pick, ...tips };

  return (
    <div ref={menu.rootRef} onKeyDown={menu.onKeyDown} className={`relative flex items-center ${menu.open ? 'z-20' : ''}`}>
      <Tooltip content={<span className="font-sans">File type</span>} placement="top-end" disabled={menu.open}>
        <button
          ref={refs.setReference}
          type="button"
          onClick={menu.toggle}
          aria-haspopup="menu"
          aria-expanded={menu.open}
          aria-label={extension ? `File type: .${extension}` : 'File type'}
          className="flex items-center gap-1.5 py-1 pl-1 pr-0.5 text-gray-300 hover:text-white outline-none focus-visible:underline"
        >
          {extension ? `.${extension}` : 'type'}
          <CaretDown className={`text-gray-400 transition-transform ${menu.open ? 'rotate-180' : ''}`} />
        </button>
      </Tooltip>
      {menu.open && (
        <MenuPanel ref={refs.setFloating} style={floatingStyles} aria-label="File type" className="w-max font-sans">
          <FormatItem {...item} extension="md" name="Markdown" tip="Rich text, for speeches" />
          <FormatItem {...item} extension="ugc" name="Ultimate Guitar Chords" tip="A simple format for showing chords above lyrics" />
          <FormatItem {...item} extension="chordmark" name="Chordmark" tip="A simple-ish format for showing chords & lyrics that includes timing info" />
          <FormatItem {...item} extension="ly" name="Lilypond" tip="A lightweight code for programming sheet music" />
          <FormatItem {...item} extension="mscx" name="MuseScore" tip="A heavy-duty sheet music format used by a program called MuseScore" />
          <FormatItem {...item} extension="musicxml" name="MusicXML" tip="A standard sheet music format that most notation programs can export" />
          <div role="separator" className="my-1 border-t border-white/15" />
          <Tooltip
            content="Formats that made more sense back in ye old days but probably you should use one of the above now"
            placement={tips.tipSide}
            maxWidth={tips.tipMaxWidth}
            noMargin={false}
          >
            <div className="cursor-default select-none px-3 pt-1 pb-0.5 text-xs italic text-gray-400">Legacy Formats</div>
          </Tooltip>
          <FormatItem {...item} legacy extension="csv" name="CSV" tip="A spreadsheet format, for people who make music charts in spreadsheets. Probably better to have an AI convert it to Chordmark" />
          <FormatItem {...item} legacy extension="txt" name="Text File" tip="A plain text format. It probably makes more sense to use Markdown (for speeches) or UGC or Chordmark (for music)" />
          <FormatItem {...item} legacy extension="cho" name="ChordPro" tip="Chords in [brackets] inside the lyrics, as imported from secularsolstice.github.io. Probably better to use Chordmark" />
          <FormatItem {...item} legacy extension="html" name="HTML" tip="Web page code. Probably better to use Markdown" />
        </MenuPanel>
      )}
    </div>
  );
};

export default FileTypeMenu;
