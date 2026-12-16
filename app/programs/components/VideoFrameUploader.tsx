'use client';

import {useState, useRef} from 'react';
import type { Program } from '../types';
import { primaryButtonClass } from '../../components/toolbarButtonClass';

const VideoFrameUploader = ({programId, onUploadComplete}:{programId: string, onUploadComplete?: (program?: Program) => void}) => {
  const [status, setStatus] = useState<string>('');
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsUploading(true);
    setStatus('Uploading video...');

    try {
      const formData = new FormData();
      formData.append('video', file);

      const response = await fetch(`/api/programs/${programId}/video-frames`, {method: 'POST', body: formData});

      if (!response.ok) {
        throw new Error('Failed to upload video');
      }

      const data = await response.json();
      setStatus('Successfully uploaded video');

      if (onUploadComplete) {
        onUploadComplete(data?.program);
      }

      setTimeout(() => {
        setStatus('');
        setIsUploading(false);
      }, 2000);
    } catch (error) {
      console.error('Error uploading video:', error);
      setStatus('Error uploading video');
      setIsUploading(false);
    }
  };

  return (
    <div className="flex items-center gap-2">
      <input ref={fileInputRef} type="file" accept="video/*" onChange={handleFileSelect} style={{display: 'none'}} />
      <button onClick={() => fileInputRef.current?.click()} disabled={isUploading} className={primaryButtonClass}>
        {isUploading ? 'Uploading...' : 'Upload Video'}
      </button>
      {status && <span className="text-xs text-gray-300">{status}</span>}
    </div>
  );
};

export default VideoFrameUploader;

