import { UploadableUrlField } from './FormFields';
import { whyTooLarge } from './useFileUpload';
import { BLOB_UPLOAD_ACCEPT } from './types';

const MAX_ATTACHMENT_MB = 4.5;

const getFilenameFromUrl = (url: string): string | null => {
  try {
    const pathname = new URL(url).pathname;
    return pathname.split('/').pop() || null;
  } catch {
    return url.split('/').pop() || null;
  }
};

const BlobUpload = ({blobUrl, onFormChange, songId}:{blobUrl: string; onFormChange: (updates: Partial<{ blobUrl: string }>) => void; songId?: string}) => {
  const filename = blobUrl ? getFilenameFromUrl(blobUrl) : null;

  return (
    <div className="min-w-0">
      <UploadableUrlField
        label="Attachment"
        value={blobUrl}
        onChange={(url) => onFormChange({ blobUrl: url })}
        accept={BLOB_UPLOAD_ACCEPT}
        endpoint="/api/songs/blob"
        fieldName="file"
        songId={songId}
        whyRejected={(file) => whyTooLarge(file, MAX_ATTACHMENT_MB)}
      />
      {filename && (
        <a href={blobUrl} target="_blank" rel="noopener noreferrer" className="block truncate text-xs text-blue-400 hover:underline mt-1">{filename}</a>
      )}
    </div>
  );
};

export default BlobUpload;
