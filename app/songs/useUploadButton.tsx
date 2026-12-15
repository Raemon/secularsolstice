import { useRef } from 'react';
import Tooltip from '../components/Tooltip';
import { useFileUpload } from './useFileUpload';

const UploadIcon = () => (
  <svg aria-hidden viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
    <path d="M8 10.5v-8M4.75 5.5 8 2.25l3.25 3.25M2.5 10.5v3h11v-3" />
  </svg>
);

const letSameFileBePickedAgain = (input: HTMLInputElement) => {
  input.value = '';
};

// An icon button that uploads the file picked with it. Place uploadButton, and show uploadError near it.
export const useUploadButton = ({name = 'Upload', accept, ...upload}: Parameters<typeof useFileUpload>[0] & {name?: string; accept: string}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { isUploading, error, upload: send } = useFileUpload(upload);

  const pickFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    letSameFileBePickedAgain(e.target);
    if (file) send(file);
  };

  const uploadButton = (
    <>
      <Tooltip content={name} placement="bottom-end">
        <button type="button" onClick={() => fileInputRef.current?.click()} disabled={isUploading} aria-label={name} className={`block p-1 text-gray-400 hover:text-gray-100 ${isUploading ? 'animate-pulse' : ''}`}>
          <UploadIcon />
        </button>
      </Tooltip>
      <input ref={fileInputRef} type="file" accept={accept} onChange={pickFile} className="hidden" />
    </>
  );

  return { uploadButton, uploadError: error };
};
