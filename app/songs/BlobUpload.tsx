import { UploadableUrlField } from './formFields';
import { sizeLimitError, useFileUpload } from './useFileUpload';
import { BLOB_UPLOAD_ACCEPT } from './types';

const getFilenameFromUrl = (url: string): string | null => {
  try {
    const pathname = new URL(url).pathname;
    return pathname.split('/').pop() || null;
  } catch {
    return url.split('/').pop() || null;
  }
};

const BlobUpload = ({blobUrl, onFormChange, songId}:{blobUrl: string; onFormChange: (updates: Partial<{ blobUrl: string }>) => void; songId?: string}) => {
  const { isUploading, error, upload } = useFileUpload({
    endpoint: '/api/songs/blob',
    fieldName: 'file',
    songId,
    validate: (file) => sizeLimitError(file, 4.5),
    onUploaded: (url) => onFormChange({ blobUrl: url }),
  });

  const filename = blobUrl ? getFilenameFromUrl(blobUrl) : null;

  return (
    <div>
      <UploadableUrlField
        label="Attachment"
        value={blobUrl}
        onChange={(url) => onFormChange({ blobUrl: url })}
        accept={BLOB_UPLOAD_ACCEPT}
        isUploading={isUploading}
        onPickFile={upload}
        error={error}
      />
      {filename && (
        <a href={blobUrl} target="_blank" rel="noopener noreferrer" className="block truncate text-xs text-blue-400 hover:underline mt-1">{filename}</a>
      )}
    </div>
  );
};

export default BlobUpload;
