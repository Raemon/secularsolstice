import ChordmarkEditor from '../chordmark-converter/ChordmarkEditor';
import { detectFileType } from '../../lib/lyricsExtractor';
import { baseNameOf, fixedExtensionOf, isFileEntry, withUpload, type VersionForm } from './versionForm';
import BlobAttachment from './BlobAttachment';
import FilenameField from './FilenameField';
import UploadButton from './UploadButton';
import { useFileUpload, whyTooLarge } from './useFileUpload';
import VersionOptions, { useOptionVisibility } from './VersionOptions';
import CaretDown from '../components/CaretDown';
import Tooltip from '../components/Tooltip';
import { BLOB_UPLOAD_ACCEPT, NEW_FILE_ACCEPT, extensionOf, menuExtensionFor, nameAfterUpload } from '@/lib/fileExtensions';
import { primaryButtonClass } from '../components/toolbarButtonClass';

export type CreateVersionFormProps = {
  form: VersionForm;
  onFormChange: (updates: Partial<VersionForm>) => void;
  onSubmit: () => void;
  onCancel: () => void;
  /** Archives the file, or unarchives it when `isArchived`. */
  onArchive?: () => void;
  isArchived?: boolean;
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

const MAX_ATTACHMENT_MB = 4.5;

// The import's cut-off too: a bigger text file is kept as an attachment.
const MAX_WRITTEN_BYTES = 100 * 1024;

const isWrittenFormat = (file: File) => Boolean(menuExtensionFor(extensionOf(file.name))) && file.size <= MAX_WRITTEN_BYTES;

type EntryBodyProps = Pick<CreateVersionFormProps, 'form' | 'onFormChange' | 'autosaveKey' | 'versionCreatedAt'> & {isChordmarkFile: boolean};

const EntryBody = ({form, onFormChange, autosaveKey, versionCreatedAt, isChordmarkFile}: EntryBodyProps) => {
  if (isFileEntry(form)) return <BlobAttachment blobUrl={form.blobUrl} defaultExpanded />;

  if (isChordmarkFile) {
    return (
      <ChordmarkEditor
        value={form.content}
        onChange={(content) => onFormChange({ content })}
        bpm={form.bpm || 90}
        autosaveKey={autosaveKey}
        versionCreatedAt={versionCreatedAt}
        initialTranspose={form.transpose}
        onTransposeChange={(transpose: number) => onFormChange({ transpose })}
      />
    );
  }

  return (
    <textarea
      value={form.content}
      onChange={(e) => onFormChange({ content: e.target.value })}
      aria-label="Content"
      placeholder="Write here…"
      className="w-full min-h-[60vh] bg-transparent font-mono text-chart leading-6 outline-none resize-y"
    />
  );
};

const CreateVersionForm = ({
  form,
  onFormChange,
  onSubmit,
  onCancel,
  onArchive,
  isArchived = false,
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

  const isFile = isFileEntry(form);
  const isBlank = !form.blobUrl && !form.content;
  // A file entry already shows its file, so its Attachment field waits under More options.
  const showsOption = (option: keyof VersionForm) => (option === 'blobUrl' && isFile ? isExpanded : shows(option));

  const attachmentUpload = useFileUpload({
    endpoint: '/api/songs/blob',
    fieldName: 'file',
    songId,
    whyRejected: (file) => whyTooLarge(file, MAX_ATTACHMENT_MB),
    onUploaded: (blobUrl, file) => onFormChange(withUpload(form, blobUrl, file.name)),
  });
  const cannotSave = isSubmitting || attachmentUpload.isUploading;

  const fillBlankEntry = async (file: File) => {
    if (!isWrittenFormat(file)) return attachmentUpload.upload(file);
    onFormChange({ content: await file.text(), label: nameAfterUpload(baseNameOf(form), file.name) });
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-x-4 gap-y-2 flex-wrap">
        <FilenameField
          label={form.label}
          onChange={(label) => onFormChange({ label })}
          basePlaceholder={labelPlaceholder}
          autoFocus={!form.label}
          fixedExtension={fixedExtensionOf(form)}
        >
          {isBlank && <UploadButton tip="Upload a file" accept={NEW_FILE_ACCEPT} isUploading={attachmentUpload.isUploading} onPick={fillBlankEntry} />}
          {isFile && <UploadButton tip="Replace file" accept={BLOB_UPLOAD_ACCEPT} isUploading={attachmentUpload.isUploading} onPick={attachmentUpload.upload} />}
        </FilenameField>
        {onArchive && (
          <Tooltip content={isArchived ? 'Show this file in the version list again' : 'Hide this file from the version list. It stays available under “Show Archived”.'} placement="bottom">
            <button type="button" onClick={onArchive} disabled={isSubmitting} className="text-xs text-gray-400 hover:text-gray-200 disabled:opacity-50">
              {isArchived ? 'Unarchive' : 'Archive'}
            </button>
          </Tooltip>
        )}
        {!actionsAtBottom && (
          <>
            <button type="button" onClick={onCancel} disabled={isSubmitting} className="text-xs text-gray-400 hover:text-gray-200 disabled:opacity-50">
              Cancel
            </button>
            <button type="button" onClick={onSubmit} disabled={cannotSave} className={primaryButtonClass}>
              {isSubmitting ? 'Saving…' : submitLabel}
            </button>
          </>
        )}
      </div>
      {error && !actionsAtBottom && <p className="text-red-400 text-xs">{error}</p>}
      {attachmentUpload.error && <p className="text-red-400 text-xs">{attachmentUpload.error}</p>}
      <EntryBody form={form} onFormChange={onFormChange} autosaveKey={autosaveKey} versionCreatedAt={versionCreatedAt} isChordmarkFile={isChordmarkFile} />
      <div className="space-y-6 pt-6 border-t border-gray-800">
        <VersionOptions form={form} onFormChange={onFormChange} shows={showsOption} songId={songId} attachmentUpload={attachmentUpload} isMusicFile={isMusicFile} isChordmarkFile={isChordmarkFile} canSetPreviousVersion={canSetPreviousVersion} />
        <div className="flex items-center justify-end gap-4">
          <button type="button" onClick={toggleExpanded} aria-expanded={isExpanded} className="mr-auto flex items-center gap-1.5 text-xs text-gray-400 hover:text-gray-200">
            {isExpanded ? 'Fewer options' : 'More options'}
            <CaretDown className={isExpanded ? 'rotate-180' : ''} />
          </button>
          {actionsAtBottom && (
            <>
              {error && <p className="text-red-400 text-xs">{error}</p>}
              <button type="button" onClick={onCancel} disabled={isSubmitting} className="text-sm text-gray-400 hover:text-gray-200 disabled:opacity-50">
                Cancel
              </button>
              <button type="button" onClick={onSubmit} disabled={cannotSave} className={primaryButtonClass}>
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
