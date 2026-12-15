import { useState } from 'react';
import ChordmarkEditor from '../chordmark-converter/ChordmarkEditor';
import { detectFileType } from '../../lib/lyricsExtractor';
import SlidesMovieUpload from './SlidesMovieUpload';
import BlobUpload from './BlobUpload';
import type { VersionForm } from './versionForm';
import FilenameField from './FilenameField';
import Tooltip from '../components/Tooltip';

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
};

const fieldInputClass = 'w-full placeholder:text-gray-400 bg-transparent border-0 border-b border-gray-700 focus:border-gray-400 outline-none px-0 py-1 text-sm';

const Field = ({label, children}: {label: string; children: React.ReactNode}) => (
  <label className="block">
    <span className="text-xs text-gray-400">{label}</span>
    {children}
  </label>
);

const TextField = ({label, value, onChange, placeholder}: {label: string; value: string; onChange: (value: string) => void; placeholder?: string}) => (
  <Field label={label}>
    <input type="text" value={value} onChange={(e) => onChange(e.target.value)} className={fieldInputClass} placeholder={placeholder} />
  </Field>
);

const NumberField = ({label, value, onChange, placeholder}: {label: string; value: number; onChange: (value: number) => void; placeholder?: string}) => (
  <Field label={label}>
    <input type="number" value={value || ''} onChange={(e) => onChange(parseInt(e.target.value) || 0)} className={fieldInputClass} placeholder={placeholder} />
  </Field>
);

const countFilledExtras = (form: VersionForm) =>
  [form.audioUrl, form.slidesMovieUrl, form.slideCredits, form.programCredits, form.blobUrl].filter(Boolean).length;

const MoreOptions = ({form, onFormChange, songId, isMusicFile, isChordmarkFile}: {
  form: VersionForm;
  onFormChange: (updates: Partial<VersionForm>) => void;
  songId?: string;
  isMusicFile: boolean;
  isChordmarkFile: boolean;
}) => (
  <div className="grid sm:grid-cols-2 gap-x-6 gap-y-4 py-4 border-y border-gray-800">
    {isMusicFile && <NumberField label="BPM" value={form.bpm} onChange={(bpm) => onFormChange({ bpm })} placeholder="100" />}
    {isMusicFile && !isChordmarkFile && <NumberField label="Transpose" value={form.transpose} onChange={(transpose) => onFormChange({ transpose })} placeholder="0" />}
    <TextField label="Audio URL" value={form.audioUrl} onChange={(audioUrl) => onFormChange({ audioUrl })} />
    <NumberField label="Slide movie start" value={form.slideMovieStart} onChange={(slideMovieStart) => onFormChange({ slideMovieStart })} placeholder="Slide number" />
    <TextField label="Slide credits" value={form.slideCredits} onChange={(slideCredits) => onFormChange({ slideCredits })} />
    <TextField label="Program credits" value={form.programCredits} onChange={(programCredits) => onFormChange({ programCredits })} />
    <TextField label="Previous version ID" value={form.previousVersionId} onChange={(previousVersionId) => onFormChange({ previousVersionId })} />
    <TextField label="Next version ID" value={form.nextVersionId} onChange={(nextVersionId) => onFormChange({ nextVersionId })} />
    <div className="sm:col-span-2">
      <SlidesMovieUpload slidesMovieUrl={form.slidesMovieUrl} playMovieAudio={form.playMovieAudio} onFormChange={onFormChange} songId={songId} />
    </div>
    <div className="sm:col-span-2">
      <BlobUpload blobUrl={form.blobUrl} onFormChange={onFormChange} songId={songId} />
    </div>
  </div>
);

const CreateVersionForm = ({form, onFormChange, onSubmit, onCancel, onDelete, isSubmitting, error, autosaveKey, versionCreatedAt, songId, labelPlaceholder = 'filename', actionsAtBottom = false, submitLabel = 'Save'}: CreateVersionFormProps) => {
  const [showMore, setShowMore] = useState(false);
  const fileType = detectFileType(form.label || labelPlaceholder, form.content);
  const isChordmarkFile = fileType === 'chordmark';
  const isMusicFile = isChordmarkFile || fileType === 'lilypond' || fileType === 'ultimateguitar';
  const filledExtras = countFilledExtras(form);
  const moreOptionsToggle = (
    <button
      type="button"
      onClick={() => setShowMore(!showMore)}
      aria-expanded={showMore}
      className="text-xs text-gray-400 hover:text-gray-200"
    >
      {showMore ? 'Fewer options' : `More options${filledExtras ? ` (${filledExtras})` : ''}`}
    </button>
  );
  const moreOptions = showMore && (
    <MoreOptions form={form} onFormChange={onFormChange} songId={songId} isMusicFile={isMusicFile} isChordmarkFile={isChordmarkFile} />
  );

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-x-4 gap-y-2 flex-wrap">
        <FilenameField
          label={form.label}
          onChange={(label) => onFormChange({ label })}
          basePlaceholder={labelPlaceholder}
          autoFocus={!form.label}
        />
        <Tooltip content="Archived versions only appear in the version list after clicking “Show Archived”" placement="bottom">
          <label className="flex items-center gap-1.5 text-xs text-gray-400">
            <input
              type="checkbox"
              checked={form.listArchived}
              onChange={(e) => onFormChange({ listArchived: e.target.checked })}
              className="accent-blue-600"
            />
            Archived
          </label>
        </Tooltip>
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
      {isChordmarkFile ? (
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
      {moreOptions}
      <div className={`flex items-center justify-end gap-4 pt-6 ${showMore ? '' : 'border-t border-gray-800'}`}>
        <div className="mr-auto">{moreOptionsToggle}</div>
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
  );
};

export default CreateVersionForm;
