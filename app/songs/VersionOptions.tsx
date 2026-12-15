import { Children, useState } from 'react';
import CaretDown from '../components/CaretDown';
import Tooltip from '../components/Tooltip';
import BlobUpload from './BlobUpload';
import SlidesMovieUpload from './SlidesMovieUpload';
import { CheckboxField, NumberField, TextField } from './formFields';
import { USUAL_BPM, isOptionSet, type VersionForm } from './versionForm';

const useOptionVisibility = (form: VersionForm) => {
  const [showsAll, setShowsAll] = useState(false);
  // Options set when last collapsed stay shown once cleared, so a field doesn't vanish mid-edit.
  const [formWhenCollapsed, setFormWhenCollapsed] = useState(form);

  const shows = (option: keyof VersionForm) => showsAll || isOptionSet(form, option) || isOptionSet(formWhenCollapsed, option);

  const toggleAll = () => {
    setFormWhenCollapsed(form);
    setShowsAll(!showsAll);
  };

  return { showsAll, shows, toggleAll };
};

const OptionGroup = ({title, children}: {title: string; children: React.ReactNode}) => {
  if (Children.toArray(children).length === 0) return null;

  return (
    <section className="grid sm:grid-cols-[5rem_1fr] gap-x-6 gap-y-2 items-baseline">
      <h4 className="text-xs uppercase tracking-wider text-gray-400">{title}</h4>
      <div className="grid sm:grid-cols-2 gap-x-6 gap-y-4">{children}</div>
    </section>
  );
};

// A version's settings beyond its filename and content: the ones in use, and the rest on request.
const VersionOptions = ({form, onFormChange, songId, isMusicFile, isChordmarkFile, canSetPreviousVersion, children}: {
  form: VersionForm;
  onFormChange: (updates: Partial<VersionForm>) => void;
  songId?: string;
  isMusicFile: boolean;
  isChordmarkFile: boolean;
  canSetPreviousVersion: boolean;
  children?: React.ReactNode;
}) => {
  const { showsAll, shows, toggleAll } = useOptionVisibility(form);

  return (
    <div className="space-y-6 pt-6 border-t border-gray-800">
      <OptionGroup title="Music">
        {isMusicFile && shows('bpm') && <NumberField label="BPM" value={form.bpm} onChange={(bpm) => onFormChange({ bpm })} placeholder={String(USUAL_BPM)} />}
        {isMusicFile && !isChordmarkFile && shows('transpose') && <NumberField label="Transpose" value={form.transpose} onChange={(transpose) => onFormChange({ transpose })} placeholder="0" />}
      </OptionGroup>
      <OptionGroup title="Media">
        {shows('audioUrl') && <TextField label="Audio URL" value={form.audioUrl} onChange={(audioUrl) => onFormChange({ audioUrl })} />}
        {shows('blobUrl') && <BlobUpload blobUrl={form.blobUrl} onFormChange={onFormChange} songId={songId} />}
      </OptionGroup>
      <OptionGroup title="Credits">
        {shows('programCredits') && <TextField label="Program" value={form.programCredits} onChange={(programCredits) => onFormChange({ programCredits })} />}
        {shows('slideCredits') && <TextField label="Slides" value={form.slideCredits} onChange={(slideCredits) => onFormChange({ slideCredits })} />}
      </OptionGroup>
      <OptionGroup title="Slides">
        {shows('slidesMovieUrl') && <SlidesMovieUpload slidesMovieUrl={form.slidesMovieUrl} slideMovieStart={form.slideMovieStart} playMovieAudio={form.playMovieAudio} onFormChange={onFormChange} songId={songId} />}
      </OptionGroup>
      <OptionGroup title="Version">
        {shows('listArchived') && (
          <div>
            <Tooltip content="Archived versions only appear in the version list after clicking “Show Archived”" placement="bottom-start" inlineBlock>
              <CheckboxField label="Archived" checked={form.listArchived} onChange={(listArchived) => onFormChange({ listArchived })} />
            </Tooltip>
          </div>
        )}
        {canSetPreviousVersion && shows('previousVersionId') && <TextField label="Previous version ID" value={form.previousVersionId} onChange={(previousVersionId) => onFormChange({ previousVersionId })} />}
      </OptionGroup>
      <div className="flex items-center justify-end gap-4">
        <button type="button" onClick={toggleAll} aria-expanded={showsAll} className="mr-auto flex items-center gap-1.5 text-xs text-gray-400 hover:text-gray-200">
          {showsAll ? 'Fewer options' : 'More options'}
          <CaretDown className={showsAll ? 'rotate-180' : ''} />
        </button>
        {children}
      </div>
    </div>
  );
};

export default VersionOptions;
