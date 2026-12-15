import ChordmarkEditor from '../chordmark-converter/ChordmarkEditor';
import { detectFileType } from '../../lib/lyricsExtractor';
import { nameAfterUpload } from '../../lib/fileExtensions';
import type { VersionForm } from './versionForm';
import BlobAttachment from './BlobAttachment';
import { ATTACHMENT_UPLOAD } from './BlobUpload';
import FilenameField from './FilenameField';
import { useUploadButton } from './useUploadButton';
import VersionOptions, { useOptionVisibility } from './VersionOptions';
import CaretDown from '../components/CaretDown';

export type CreateVersionFormProps = {
  form: VersionForm;
  onFormChange: (updates: Partial<VersionForm>) => void;
  onSubmit: () => void;
  onCancel: () => void;
  onDelete?: () => void;
  isSubmitting: boolean;
  error: string | null;
  autosaveKey?: string;
  versionCreatedAt?: string;
  songId?: string;
  labelPlaceholder?: string;
  actionsAtBottom?: boolean;
  submitLabel?: string;
  /** Edits ignore it: they always follow the version being edited. */
  canSetPreviousVersion?: boolean;
};

const CreateVersionForm = ({
  form,
  onFormChange,
  onSubmit,
  onCancel,
  onDelete,
  isSubmitting,
  error,
  autosaveKey,
  versionCreatedAt,
  songId,
  labelPlaceholder = 'filename',
  actionsAtBottom = false,
  submitLabel = 'Save',
  canSetPreviousVersion = false,
}: CreateVersionFormProps) => {
  const { isExpanded, shows, toggleExpanded } = useOptionVisibility(form);

  const fileType = detectFileType(form.label || labelPlaceholder, form.content);
  const isChordmarkFile = fileType === 'chordmark';
  const isMusicFile = isChordmarkFile || fileType === 'lilypond' || fileType === 'ultimateguitar';

  const isUploadedFile = Boolean(form.blobUrl) && !form.content;
  const isBlank = !form.blobUrl && !form.content;
  const { uploadButton, uploadError } = useUploadButton({
    ...ATTACHMENT_UPLOAD,
    name: 'Upload a file',
    songId,
    onUploaded: (blobUrl, file) => onFormChange({ blobUrl, label: nameAfterUpload(form.label, file.name) }),
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-x-4 gap-y-2 flex-wrap">
        <FilenameField
          label={form.label}
          onChange={(label) => onFormChange({ label })}
          basePlaceholder={labelPlaceholder}
          autoFocus={!form.label}
          isUploadedFile={isUploadedFile}
        />
        {isBlank && uploadButton}
        {onDelete && (
          <button type="button" onClick={onDelete} disabled={isSubmitting} className="text-xs text-red-500 hover:text-red-400 disabled:opacity-50">
            Delete
          </button>
        )}
        {!actionsAtBottom && (
          <>
            <button type="button" onClick={onCancel} disabled={isSubmitting} className="text-xs text-gray-400 hover:text-gray-200 disabled:opacity-50">
              Cancel
            </button>
            <button type="button" onClick={onSubmit} disabled={isSubmitting} className="text-xs px-3 py-1 bg-blue-600 hover:bg-blue-500 text-white disabled:opacity-50">
              {isSubmitting ? 'Saving…' : submitLabel}
            </button>
          </>
        )}
      </div>
      {error && !actionsAtBottom && <p className="text-red-500 text-xs">{error}</p>}
      {uploadError && <p className="text-red-500 text-xs">{uploadError}</p>}
      {isUploadedFile ? (
        <BlobAttachment key={form.blobUrl} blobUrl={form.blobUrl} defaultExpanded />
      ) : isChordmarkFile ? (
        <ChordmarkEditor
          value={form.content}
          onChange={(content) => onFormChange({ content })}
          bpm={form.bpm || 90}
          autosaveKey={autosaveKey}
          versionCreatedAt={versionCreatedAt}
          initialTranspose={form.transpose}
          onTransposeChange={(transpose: number) => onFormChange({ transpose })}
        />
      ) : (
        <textarea
          value={form.content}
          onChange={(e) => onFormChange({ content: e.target.value })}
          aria-label="Content"
          placeholder="Write here…"
          className="w-full min-h-[60vh] bg-transparent font-mono text-chart leading-6 outline-none resize-y"
        />
      )}
      <div className="space-y-6 pt-6 border-t border-gray-800">
        <VersionOptions form={form} onFormChange={onFormChange} shows={shows} songId={songId} isMusicFile={isMusicFile} isChordmarkFile={isChordmarkFile} canSetPreviousVersion={canSetPreviousVersion} />
        <div className="flex items-center justify-end gap-4">
          <button type="button" onClick={toggleExpanded} aria-expanded={isExpanded} className="mr-auto flex items-center gap-1.5 text-xs text-gray-400 hover:text-gray-200">
            {isExpanded ? 'Fewer options' : 'More options'}
            <CaretDown className={isExpanded ? 'rotate-180' : ''} />
          </button>
          {actionsAtBottom && (
            <>
              {error && <p className="text-red-500 text-xs">{error}</p>}
              <button type="button" onClick={onCancel} disabled={isSubmitting} className="text-sm text-gray-400 hover:text-gray-200 disabled:opacity-50">
                Cancel
              </button>
              <button type="button" onClick={onSubmit} disabled={isSubmitting} className="text-sm px-5 py-1.5 rounded-md bg-white text-black font-medium hover:bg-gray-200 disabled:opacity-50">
                {isSubmitting ? 'Submitting…' : submitLabel}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default CreateVersionForm;
