'use client';

import FileTypeMenu from './FileTypeMenu';
import { splitFilename } from './fileExtensions';

const joinFilename = (base: string, extension: string) => (extension ? `${base}.${extension}` : base);

// A filename as a name plus a file-type menu, so the type is picked rather than typed.
const FilenameField = ({ label, onChange, basePlaceholder = 'filename', autoFocus }: {
  label: string;
  onChange: (label: string) => void;
  basePlaceholder?: string;
  autoFocus?: boolean;
}) => {
  const { base, extension } = splitFilename(label);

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
      <FileTypeMenu extension={extension} onChange={(next) => onChange(joinFilename(base, next))} />
    </div>
  );
};

export default FilenameField;
