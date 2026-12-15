'use client';

import FileTypeMenu from './FileTypeMenu';
import { joinFilename, splitFilename, splitUploadedFilename } from '../../lib/fileExtensions';

// A filename as a name plus its type: picked from a menu for written files, fixed for uploaded ones.
const FilenameField = ({ label, onChange, basePlaceholder = 'filename', autoFocus, isUploadedFile = false }: {
  label: string;
  onChange: (label: string) => void;
  basePlaceholder?: string;
  autoFocus?: boolean;
  isUploadedFile?: boolean;
}) => {
  const { base, extension } = isUploadedFile ? splitUploadedFilename(label) : splitFilename(label);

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
      {isUploadedFile
        ? extension && <span className="py-1 pl-1 pr-0.5 text-gray-400">.{extension}</span>
        : <FileTypeMenu extension={extension} onChange={(next) => onChange(joinFilename(base, next))} />}
    </div>
  );
};

export default FilenameField;
