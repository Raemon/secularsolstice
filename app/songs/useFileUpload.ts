import { useEffect, useRef, useState } from 'react';
import { fetchJson } from '@/lib/fetchJson';

export const whyTooLarge = (file: File, maxMb: number) =>
  file.size > maxMb * 1024 * 1024 ? `File size (${(file.size / 1024 / 1024).toFixed(1)}MB) exceeds ${maxMb}MB limit` : null;

const postFile = async (endpoint: string, fieldName: string, file: File, songId?: string) => {
  const formData = new FormData();
  formData.append(fieldName, file);
  if (songId) formData.append('songId', songId);

  const { url } = await fetchJson<{ url?: string }>(endpoint, { method: 'POST', body: formData });
  if (!url) throw new Error('Upload failed');
  return url;
};

export type FileUpload = { isUploading: boolean; error: string | null; upload: (file: File) => void };

export const useFileUpload = ({endpoint, fieldName, songId, whyRejected, onUploaded}: {
  endpoint: string;
  fieldName: string;
  songId?: string;
  whyRejected: (file: File) => string | null;
  onUploaded: (url: string, file: File) => void;
}): FileUpload => {
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // An upload outlives the render that started it, so it reports to the latest callback.
  const latestOnUploaded = useRef(onUploaded);
  useEffect(() => {
    latestOnUploaded.current = onUploaded;
  });

  const send = async (file: File) => {
    setIsUploading(true);
    try {
      const url = await postFile(endpoint, fieldName, file, songId);
      latestOnUploaded.current(url, file);
    } catch (uploadError) {
      console.error('Error uploading file:', uploadError);
      setError(uploadError instanceof Error ? uploadError.message : 'Upload failed');
    } finally {
      setIsUploading(false);
    }
  };

  const upload = (file: File) => {
    const rejection = whyRejected(file);
    setError(rejection);
    if (!rejection) send(file);
  };

  return { isUploading, error, upload };
};
