import { UploadableUrlField } from './FormFields';
import { whyTooLarge } from './useFileUpload';
import { BLOB_UPLOAD_ACCEPT } from './types';
import { originalFilename } from '../../lib/storedFilename';

export const ATTACHMENT_UPLOAD = {
  accept: BLOB_UPLOAD_ACCEPT,
  endpoint: '/api/songs/blob',
  fieldName: 'file',
  whyRejected: (file: File) => whyTooLarge(file, 4.5),
};

const BlobUpload = ({blobUrl, onFormChange, songId}:{blobUrl: string; onFormChange: (updates: Partial<{ blobUrl: string }>) => void; songId?: string}) => (
  <div className="min-w-0">
    <UploadableUrlField
      {...ATTACHMENT_UPLOAD}
      label="Attachment"
      value={blobUrl}
      onChange={(url) => onFormChange({ blobUrl: url })}
      songId={songId}
    />
    {blobUrl && (
      <a href={blobUrl} target="_blank" rel="noopener noreferrer" className="block truncate text-xs text-blue-400 hover:underline mt-1">{originalFilename(blobUrl)}</a>
    )}
  </div>
);

export default BlobUpload;
