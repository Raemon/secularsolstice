'use client';

import CaretDown from '../components/CaretDown';
import Tooltip from '../components/Tooltip';

const FILE_EXTENSIONS = ['cho', 'chordmark', 'md', 'txt', 'ugc', 'ly', 'musicxml', 'html', 'csv'];
// Also recognised as types by detectFileType; split off so picking a type replaces them.
const EXTENSION_ALIASES = ['markdown', 'text', 'lilypond', 'htm', 'xml', 'mxl', 'mxml'];

// Only known extensions are split off, so any other dot stays part of the name the user is typing.
export const splitFilename = (label: string) => {
  const dot = label.lastIndexOf('.');
  const extension = dot < 0 ? '' : label.slice(dot + 1);
  if (![...FILE_EXTENSIONS, ...EXTENSION_ALIASES].includes(extension.toLowerCase())) return { base: label, extension: '' };
  return { base: label.slice(0, dot), extension };
};

const joinFilename = (base: string, extension: string) => (extension ? `${base}.${extension}` : base);

// A filename as a name plus a file-type dropdown, so the type is picked rather than typed.
const FilenameField = ({ label, onChange, basePlaceholder = 'filename', autoFocus }: {
  label: string;
  onChange: (label: string) => void;
  basePlaceholder?: string;
  autoFocus?: boolean;
}) => {
  const { base, extension } = splitFilename(label);
  const extensions = extension && !FILE_EXTENSIONS.includes(extension) ? [...FILE_EXTENSIONS, extension] : FILE_EXTENSIONS;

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
      <Tooltip content="File type" placement="bottom-end">
        <div className="relative flex items-center">
          <select
            value={extension}
            onChange={(e) => onChange(joinFilename(base, e.target.value))}
            aria-label="File type"
            className="appearance-none bg-transparent text-gray-300 hover:text-white py-1 pl-1 pr-4 border-0 outline-none cursor-pointer [field-sizing:content]"
          >
            <option value="" className="bg-[#11101b]">{extension ? 'none' : 'type'}</option>
            {extensions.map(ext => <option key={ext} value={ext} className="bg-[#11101b]">.{ext}</option>)}
          </select>
          <CaretDown className="pointer-events-none absolute right-0.5 text-gray-400" />
        </div>
      </Tooltip>
    </div>
  );
};

export default FilenameField;
