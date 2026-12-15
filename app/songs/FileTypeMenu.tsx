'use client';

import { useEffect, useRef, useState } from 'react';
import { autoUpdate, offset, shift, useFloating } from '@floating-ui/react-dom';
import CaretDown from '../components/CaretDown';
import { menuItemClass, menuPanelClass } from '../components/menuClasses';
import Tooltip from '../components/Tooltip';
import { useCloseOnOutsideClick } from '../components/useCloseOnOutsideClick';
import { FILE_FORMATS, LEGACY_FILE_FORMATS, LEGACY_FILE_FORMATS_NOTE, findFileFormat, type FileFormat } from './fileFormats';

const TOOLTIP_WIDTH = 280;

const itemsIn = (menu: HTMLElement | null) => Array.from(menu?.querySelectorAll<HTMLElement>('[role="menuitemradio"]') ?? []);

const FormatItem = ({ format, selected, legacy, onSelect }: {
  format: FileFormat;
  selected: boolean;
  legacy?: boolean;
  onSelect: () => void;
}) => (
  <Tooltip content={format.description} placement="right" maxWidth={TOOLTIP_WIDTH} noMargin={false}>
    <button
      type="button"
      role="menuitemradio"
      aria-checked={selected}
      onClick={onSelect}
      className={`${menuItemClass} outline-none focus-visible:bg-white/10 ${selected ? 'bg-white/5' : ''}`}
    >
      <span className="flex items-baseline justify-between gap-6">
        <span className={selected ? 'text-white' : legacy ? 'text-gray-400' : ''}>{format.name}</span>
        <span className={`font-mono text-xs ${selected ? 'text-gray-200' : 'text-gray-500'}`}>.{format.extension}</span>
      </span>
    </button>
  </Tooltip>
);

// Picks a file's type by format name, with a tooltip on each saying when to use it.
const FileTypeMenu = ({ extension, onChange }: { extension: string; onChange: (extension: string) => void }) => {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  // Keeps the menu on screen where the filename field is narrower than the menu, as on a phone.
  // Positioned by left/top: a transform would leave the menu's own box past the right edge, which widens the page on phones.
  const { refs, floatingStyles } = useFloating<HTMLButtonElement>({
    placement: 'bottom-end',
    transform: false,
    middleware: [offset(6), shift({ padding: 8 })],
    whileElementsMounted: autoUpdate,
  });
  useCloseOnOutsideClick(open, ref, () => setOpen(false));
  const current = findFileFormat(extension);
  const triggerLabel = current ? `File type: ${current.name}` : 'File type';

  // Closing hands focus back to the trigger, so Tab carries on from the field rather than from a removed item.
  const closeAndRefocus = () => {
    setOpen(false);
    refs.reference.current?.focus();
  };

  useEffect(() => {
    if (!open) return;
    const items = itemsIn(refs.floating.current);
    (items.find(item => item.getAttribute('aria-checked') === 'true') ?? items[0])?.focus();
  }, [open, refs]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (!open) return;
    if (e.key === 'Escape' || e.key === 'Tab') {
      closeAndRefocus();
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const items = itemsIn(refs.floating.current);
      const step = e.key === 'ArrowDown' ? 1 : -1;
      const focused = items.indexOf(document.activeElement as HTMLElement);
      const from = focused < 0 && step < 0 ? 0 : focused;
      items[(from + step + items.length) % items.length]?.focus();
    }
  };

  const renderItem = (format: FileFormat, legacy?: boolean) => (
    <FormatItem
      key={format.extension}
      format={format}
      legacy={legacy}
      selected={format === current}
      onSelect={() => { onChange(format.extension); closeAndRefocus(); }}
    />
  );

  return (
    <div className="relative flex items-center" ref={ref} onKeyDown={onKeyDown}>
      <Tooltip content={<span className="font-sans">{triggerLabel}</span>} placement="top-end">
        <button
          ref={refs.setReference}
          type="button"
          onClick={() => setOpen(!open)}
          aria-haspopup="menu"
          aria-expanded={open}
          aria-label={triggerLabel}
          className="flex items-center gap-1.5 py-1 pl-1 pr-0.5 text-gray-300 hover:text-white outline-none focus-visible:underline"
        >
          {extension ? `.${extension}` : 'type'}
          <CaretDown className={`text-gray-400 transition-transform ${open ? 'rotate-180' : ''}`} />
        </button>
      </Tooltip>
      {open && (
        <div ref={refs.setFloating} style={floatingStyles} role="menu" aria-label="File type" className={`flex w-max flex-col font-sans ${menuPanelClass}`}>
          {FILE_FORMATS.map(format => renderItem(format))}
          <div role="separator" className="my-1 border-t border-white/15" />
          <Tooltip content={LEGACY_FILE_FORMATS_NOTE} placement="right" maxWidth={TOOLTIP_WIDTH} noMargin={false}>
            <div className="px-3 pt-1 pb-0.5 text-xs italic text-gray-400">Legacy Formats</div>
          </Tooltip>
          {LEGACY_FILE_FORMATS.map(format => renderItem(format, true))}
        </div>
      )}
    </div>
  );
};

export default FileTypeMenu;
