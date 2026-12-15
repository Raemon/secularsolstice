'use client';

import FileTypeMenu from './FileTypeMenu';
import { joinFilename, splitFilename } from '@/lib/fileExtensions';

// The type is picked from a menu for written files and fixed for uploaded ones.
const FilenameField = ({ label, onChange, basePlaceholder = 'filename', autoFocus, fixedExtension, children }: {
  label: string;
  onChange: (label: string) => void;
  basePlaceholder?: string;
  autoFocus?: boolean;
  fixedExtension?: string;
  children?: React.ReactNode;
}) => {
  const { base, extension } = splitFilename(label, fixedExtension);

  return (
    <div className="flex-1 min-w-[12rem] flex items-baseline font-mono text-sm border-b border-gray-700 hover:border-gray-500 focus-within:border-gray-300">
      <input
        type="text"
        value={base}
        onChange={(e) => onChange(joinFilename(e.target.value, extension))}
        autoFocus={autoFocus}
        aria-label="Filename"
        placeholder={basePlaceholder}
        autoCapitalize="none"
        autoCorrect="off"
        className="flex-1 min-w-0 bg-transparent py-1 border-0 outline-none placeholder:text-gray-500"
      />
      {fixedExtension === undefined
        ? <FileTypeMenu extension={extension} onChange={(next) => onChange(joinFilename(base, next))} />
        : extension && <span className="py-1 pl-1 pr-0.5 text-gray-400">.{extension}</span>}
      <div className="self-center font-sans">{children}</div>
    </div>
  );
};

export default FilenameField;
