import { useRef } from 'react';
import Tooltip from '../components/Tooltip';

const UploadIcon = () => (
  <svg aria-hidden viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
    <path d="M8 10.5v-8M4.75 5.5 8 2.25l3.25 3.25M2.5 10.5v3h11v-3" />
  </svg>
);

const letSameFileBePickedAgain = (input: HTMLInputElement) => {
  input.value = '';
};

const UploadButton = ({tip = 'Upload', accept, isUploading, onPick}: {
  tip?: string;
  accept: string;
  isUploading: boolean;
  onPick: (file: File) => void;
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);

  const pickFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    letSameFileBePickedAgain(e.target);
    if (file) onPick(file);
  };

  return (
    <>
      <Tooltip content={tip} placement="bottom-end">
        <button type="button" onClick={() => fileInputRef.current?.click()} disabled={isUploading} aria-label={tip} className={`block p-1 text-gray-400 hover:text-gray-100 ${isUploading ? 'animate-pulse' : ''}`}>
          <UploadIcon />
        </button>
      </Tooltip>
      <input ref={fileInputRef} type="file" accept={accept} onChange={pickFile} className="hidden" />
    </>
  );
};

export default UploadButton;
