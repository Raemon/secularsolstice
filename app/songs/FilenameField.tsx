'use client';

import FileTypeMenu from './FileTypeMenu';
import { findFileFormat } from './fileFormats';

// Only known extensions are split off, so any other dot stays part of the name the user is typing.
export const splitFilename = (label: string) => {
  const dot = label.lastIndexOf('.');
  const extension = dot < 0 ? '' : label.slice(dot + 1);
  if (!findFileFormat(extension)) return { base: label, extension: '' };
  return { base: label.slice(0, dot), extension };
};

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
