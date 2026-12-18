'use client';

import VersionContent from './VersionContent';
import VersionMetadata from './VersionMetadata';
import CreateVersionForm from './CreateVersionForm';
import VersionHeader, { VersionDate } from './VersionHeader';
import SongInfoHeader from './SongInfoHeader';
import GithubIOLink from './GithubIOLink';
import SongChangelogList from '../changelog/SongChangelogList';
import Comments from './Comments';
import { SongTagsSection } from './SongTags';
import type { SongVersion } from './types';
import type { VersionForm } from './versionForm';
import { useUser } from '../contexts/UserContext';
import Tooltip from '../components/Tooltip';
import useSignInPrompt from '../components/useSignInPrompt';
import { headerIconButtonClasses } from './headerActionClasses';
import { PrintIcon, SlidesIcon, EditIcon } from './HeaderActionIcons';
import { sectionHeadingClass } from './sectionHeadingClass';


const EditButton = ({disabled, onClick}: {disabled: boolean; onClick: () => void}) => (
  <button
    onClick={onClick}
    aria-label="Edit"
    className={`${headerIconButtonClasses} disabled:opacity-75 disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:text-gray-400`}
    disabled={disabled}
  >
    <EditIcon />
  </button>
);

type VersionWithLinks = SongVersion & { songId?: string; nextVersionId?: string | null; originalVersionId?: string | null };

export type VersionDetailBodyProps = {
  songTitle: string;
  version: VersionWithLinks;
  previousVersions?: SongVersion[];
  isCreatingVersion?: boolean;
  newVersionForm?: VersionForm;
  isSubmitting?: boolean;
  isArchiving?: boolean;
  error?: string | null;
  songId?: string;
  tags?: string[];
  draft?: boolean;
  songCreatedBy?: string | null;
  onDraftChange?: () => void;
  hideComments?: boolean;
  hideHistory?: boolean;
  onCreateVersionClick?: () => void;
  onCancelCreateVersion?: () => void;
  onFormChange?: (updates: Partial<VersionForm>) => void;
  onSubmitVersion?: () => void;
  onArchiveVersion?: () => void;
  notice?: React.ReactNode;
  editNotice?: React.ReactNode;
};

// The selected version under a song's title: its action bar and content, or
// the edit form in their place while editing.
export const VersionDetailBody = ({songTitle, version, previousVersions = [], isCreatingVersion = false, newVersionForm, isSubmitting = false, isArchiving = false, error = null, songId, tags = [], draft, songCreatedBy, onDraftChange, hideComments = false, hideHistory = false, onCreateVersionClick, onCancelCreateVersion, onFormChange, onSubmitVersion, onArchiveVersion, notice, editNotice}: VersionDetailBodyProps) => {
  const { loading } = useUser();
  const { requireSignIn, signInModal, needsSignIn } = useSignInPrompt();

  if (isCreatingVersion && newVersionForm) {
    return (
      <div className="mt-16">
        {editNotice}
        <CreateVersionForm
          form={newVersionForm}
          onFormChange={onFormChange ?? (() => {})}
          onSubmit={onSubmitVersion ?? (() => {})}
          onCancel={onCancelCreateVersion ?? (() => {})}
          onArchive={version.id !== 'new' ? onArchiveVersion : undefined}
          isArchived={version.archived}
          isSubmitting={isSubmitting || isArchiving}
          error={error}
          autosaveKey={`version-${version.id}`}
          versionCreatedAt={version.createdAt}
          songId={songId}
        />
      </div>
    );
  }

  const editButton = <EditButton disabled={isSubmitting || isArchiving || loading} onClick={() => requireSignIn(onCreateVersionClick ?? (() => {}))} />;

  return (
    <div className="group/version">
      <div className="flex items-end flex-wrap justify-start sm:justify-end gap-x-1 gap-y-1 mt-12 mb-4 border-b border-white/20 group-has-[[data-player-bar]]/version:border-b-0 pb-1 sm:pb-3">
        <div className="sm:mr-auto w-full sm:w-auto">
          <VersionHeader version={version} hideDate />
        </div>
        <div className="flex items-center w-full sm:w-auto">
          <VersionDate version={version} placement="bottom-end" className="order-last ml-auto sm:order-none sm:ml-0 sm:mr-4" />
          <div className="flex gap-1 -ml-1.5 sm:ml-0 -mr-1.5">
            <Tooltip content="Print" placement="bottom" noMargin={false} wrapperClassName="flex">
              <a
                href={`/songs/${songId}/${version.id}/print`}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Print"
                className={headerIconButtonClasses}
              >
                <PrintIcon />
              </a>
            </Tooltip>
            <Tooltip content="Slides" placement="bottom" noMargin={false} wrapperClassName="flex">
              <a
                href={`/songs/${songId}/${version.id}/slides`}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Slides"
                className={headerIconButtonClasses}
              >
                <SlidesIcon />
              </a>
            </Tooltip>
            <GithubIOLink songTitle={songTitle} tags={tags} version={version} previousVersions={previousVersions} />
            <Tooltip content={needsSignIn ? 'Log in to edit' : 'Edit'} placement="bottom-end" noMargin={false} wrapperClassName="flex">
              {editButton}
            </Tooltip>
            {signInModal}
          </div>
        </div>
      </div>
      {notice}
      {error && <div className="mb-4 text-sm text-red-400">{error}</div>}
      <VersionContent version={version} />
      {songId && <SongTagsSection songId={songId} tags={tags} draft={draft} createdBy={songCreatedBy} onDraftChange={onDraftChange} />}
      {!hideComments && songId && version.id && version.id !== 'new' && (
        <div className="mt-16">
          <Comments songId={songId} currentVersionId={version.id} />
        </div>
      )}
      {!hideHistory && songId && (
        <div className="mt-16 pt-4 min-w-0 max-w-full overflow-hidden">
          <h3 className={`${sectionHeadingClass} mb-2`}>History</h3>
          <SongChangelogList songId={songId} filename={version.label} viewingVersionId={version.id} compact />
        </div>
      )}
    </div>
  );
};

const VersionDetailPanel = ({songTitle, songCreatedBy, version, previousVersions = [], isCreatingVersion = false, newVersionForm, isSubmitting = false, isArchiving = false, error = null, isLoadingVersion = false, songId, tags: initialTags = [], hideComments = false, hideHistory = false, onClose, onCreateVersionClick, onCancelCreateVersion, onFormChange, onSubmitVersion, onArchiveVersion, onTitleChange}: {
  songTitle: string;
  songCreatedBy: string | null;
  version: SongVersion & { songId?: string; nextVersionId?: string | null; originalVersionId?: string | null };
  previousVersions?: SongVersion[];
  isExpandedPreviousVersions?: boolean;
  isCreatingVersion?: boolean;
  newVersionForm?: VersionForm;
  isSubmitting?: boolean;
  isArchiving?: boolean;
  error?: string | null;
  isLoadingVersion?: boolean;
  songId?: string;
  tags?: string[];
  hideComments?: boolean;
  hideHistory?: boolean;
  onClose?: () => void;
  onTogglePreviousVersions?: () => void;
  onVersionClick?: (version: SongVersion) => void;
  onCreateVersionClick?: () => void;
  onCancelCreateVersion?: () => void;
  onFormChange?: (updates: Partial<VersionForm>) => void;
  onSubmitVersion?: () => void;
  onArchiveVersion?: () => void;
  onTitleChange?: (newTitle: string) => void;
}) => {
  if (isLoadingVersion) {
    return (
      <div className="pl-4 w-full lg:p-20 relative flex items-center justify-center text-gray-400">
        Loading version...
      </div>
    );
  }

  return (
    <div className="md:pl-4 w-full min-w-0 lg:p-20 relative xl:max-w-4xl mx-auto overflow-x-hidden">
      <SongInfoHeader
        songId={songId}
        title={songTitle}
        createdBy={songCreatedBy}
        onClose={onClose ?? (() => {})}
        disableClose={isCreatingVersion}
      />
      <VersionDetailBody
        songTitle={songTitle}
        version={version}
        previousVersions={previousVersions}
        isCreatingVersion={isCreatingVersion}
        newVersionForm={newVersionForm}
        isSubmitting={isSubmitting}
        isArchiving={isArchiving}
        error={error}
        songId={songId}
        tags={initialTags}
        hideComments={hideComments}
        hideHistory={hideHistory}
        onCreateVersionClick={onCreateVersionClick}
        onCancelCreateVersion={onCancelCreateVersion}
        onFormChange={onFormChange}
        onSubmitVersion={onSubmitVersion}
        onArchiveVersion={onArchiveVersion}
      />
    </div>
  );
};

export default VersionDetailPanel;
