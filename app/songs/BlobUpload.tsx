import { UploadableUrlField } from './FormFields';
import type { FileUpload } from './useFileUpload';
import { withAttachmentUrl, type VersionForm } from './versionForm';
import { BLOB_UPLOAD_ACCEPT } from '@/lib/fileExtensions';
import { originalFilename } from '@/lib/storedFilename';

const BlobUpload = ({form, onFormChange, upload}: {
  form: VersionForm;
  onFormChange: (updates: Partial<VersionForm>) => void;
  upload: FileUpload;
}) => (
  <div className="min-w-0">
    <UploadableUrlField
      label="Attachment"
      value={form.blobUrl}
      onChange={(url) => onFormChange(withAttachmentUrl(form, url))}
      accept={BLOB_UPLOAD_ACCEPT}
      upload={upload}
    />
    {form.blobUrl && (
      <a href={form.blobUrl} target="_blank" rel="noopener noreferrer" className="block truncate text-xs text-blue-400 hover:underline mt-1">{originalFilename(form.blobUrl)}</a>
    )}
  </div>
);

export default BlobUpload;
