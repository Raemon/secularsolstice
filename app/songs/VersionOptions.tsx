import { Children, useId, useState } from 'react';
import Tooltip from '../components/Tooltip';
import BlobUpload from './BlobUpload';
import SlidesMovieUpload from './SlidesMovieUpload';
import { CheckboxField, NumberField, TextField } from './FormFields';
import type { FileUpload } from './useFileUpload';
import { isOptionSet, type VersionForm } from './versionForm';

type OptionsProps = {
  form: VersionForm;
  onFormChange: (updates: Partial<VersionForm>) => void;
  shows: (option: keyof VersionForm) => boolean;
};

export const useOptionVisibility = (form: VersionForm) => {
  const [isExpanded, setIsExpanded] = useState(false);
  // Keeps a just-cleared option on screen until the next collapse.
  const [formWhenCollapsed, setFormWhenCollapsed] = useState(form);

  const shows = (option: keyof VersionForm) => isExpanded || isOptionSet(form, option) || isOptionSet(formWhenCollapsed, option);

  const toggleExpanded = () => {
    setFormWhenCollapsed(form);
    setIsExpanded(!isExpanded);
  };

  return { isExpanded, shows, toggleExpanded };
};

const OptionGroup = ({title, children}: {title?: string; children: React.ReactNode}) => {
  const titleId = useId();
  // Hidden options must be falsy children; one that renders null still counts.
  if (Children.toArray(children).length === 0) return null;

  return (
    <section role="group" aria-labelledby={title && titleId} className="flex flex-wrap items-baseline gap-x-6 gap-y-2">
      {title ? <h4 id={titleId} className="w-20 shrink-0 text-xs uppercase tracking-wider text-gray-400">{title}</h4> : <span className="w-20 shrink-0" />}
      <div className="flex-1 min-w-[min(16rem,100%)] grid grid-cols-[repeat(auto-fill,minmax(max(16rem,40%),1fr))] items-start gap-x-6 gap-y-4">{children}</div>
    </section>
  );
};

const MusicOptions = ({form, onFormChange, shows, isMusicFile, isChordmarkFile}: OptionsProps & {isMusicFile: boolean; isChordmarkFile: boolean}) => (
  <OptionGroup title="Music">
    {isMusicFile && shows('bpm') && <NumberField label="BPM" value={form.bpm} onChange={(bpm) => onFormChange({ bpm })} placeholder="100" />}
    {isMusicFile && !isChordmarkFile && shows('transpose') && <NumberField label="Transpose" value={form.transpose} onChange={(transpose) => onFormChange({ transpose })} placeholder="0" />}
  </OptionGroup>
);

const CreditOptions = ({form, onFormChange, shows}: OptionsProps) => (
  <OptionGroup title="Credits">
    {shows('programCredits') && <TextField label="Program" value={form.programCredits} onChange={(programCredits) => onFormChange({ programCredits })} />}
    {shows('slideCredits') && <TextField label="Slides" value={form.slideCredits} onChange={(slideCredits) => onFormChange({ slideCredits })} />}
  </OptionGroup>
);

const MediaOptions = ({form, onFormChange, shows, attachmentUpload}: OptionsProps & {attachmentUpload: FileUpload}) => (
  <OptionGroup title="Media">
    {shows('audioUrl') && <TextField label="Audio URL" value={form.audioUrl} onChange={(audioUrl) => onFormChange({ audioUrl })} />}
    {shows('blobUrl') && <BlobUpload form={form} onFormChange={onFormChange} upload={attachmentUpload} />}
  </OptionGroup>
);

const SlideOptions = ({form, onFormChange, shows, songId}: OptionsProps & {songId?: string}) => {
  const hasMovie = Boolean(form.slidesMovieUrl);

  return (
    <OptionGroup title="Slides">
      {shows('slidesMovieUrl') && <div className="col-span-full"><SlidesMovieUpload slidesMovieUrl={form.slidesMovieUrl} onFormChange={onFormChange} songId={songId} /></div>}
      {hasMovie && <NumberField label="Start slide" value={form.slideMovieStart} onChange={(slideMovieStart) => onFormChange({ slideMovieStart })} placeholder="1" />}
      {hasMovie && <CheckboxField label="Sound" checked={form.playMovieAudio} onChange={(playMovieAudio) => onFormChange({ playMovieAudio })} />}
    </OptionGroup>
  );
};

const ListingOptions = ({form, onFormChange, shows, canSetPreviousVersion}: OptionsProps & {canSetPreviousVersion: boolean}) => (
  <OptionGroup>
    {shows('listArchived') && (
      <div className="self-end">
        <Tooltip content="Archived versions only appear in the version list after clicking “Show Archived”" placement="bottom-start" inlineBlock>
          <CheckboxField label="Archived" checked={form.listArchived} onChange={(listArchived) => onFormChange({ listArchived })} />
        </Tooltip>
      </div>
    )}
    {canSetPreviousVersion && shows('previousVersionId') && <TextField label="Previous version ID" value={form.previousVersionId} onChange={(previousVersionId) => onFormChange({ previousVersionId })} />}
  </OptionGroup>
);

const VersionOptions = ({songId, attachmentUpload, isMusicFile, isChordmarkFile, canSetPreviousVersion, ...options}: OptionsProps & {
  songId?: string;
  attachmentUpload: FileUpload;
  isMusicFile: boolean;
  isChordmarkFile: boolean;
  canSetPreviousVersion: boolean;
}) => (
  <>
    <MusicOptions {...options} isMusicFile={isMusicFile} isChordmarkFile={isChordmarkFile} />
    <CreditOptions {...options} />
    <MediaOptions {...options} attachmentUpload={attachmentUpload} />
    <SlideOptions {...options} songId={songId} />
    <ListingOptions {...options} canSetPreviousVersion={canSetPreviousVersion} />
  </>
);

export default VersionOptions;
