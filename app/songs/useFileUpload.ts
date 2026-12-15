import { useState } from 'react';

export const sizeLimitError = (file: File, maxMb: number) =>
  file.size > maxMb * 1024 * 1024 ? `File size (${(file.size / 1024 / 1024).toFixed(1)}MB) exceeds ${maxMb}MB limit` : null;

const postFile = async (endpoint: string, fieldName: string, file: File, songId?: string): Promise<string> => {
  const formData = new FormData();
  formData.append(fieldName, file);
  if (songId) formData.append('songId', songId);

  const response = await fetch(endpoint, { method: 'POST', body: formData });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || `Upload failed (${response.status})`);
  return data.url;
};

export const useFileUpload = ({endpoint, fieldName, songId, validate, onUploaded}: {
  endpoint: string;
  fieldName: string;
  songId?: string;
  validate: (file: File) => string | null;
  onUploaded: (url: string) => void;
}) => {
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const upload = async (file: File) => {
    const invalid = validate(file);
    setError(invalid);
    if (invalid) return;

    setIsUploading(true);
    try {
      onUploaded(await postFile(endpoint, fieldName, file, songId));
    } catch (uploadError) {
      console.error('Error uploading file:', uploadError);
      setError(uploadError instanceof Error ? uploadError.message : 'Upload failed');
    } finally {
      setIsUploading(false);
    }
  };

  return { isUploading, error, upload };
};
