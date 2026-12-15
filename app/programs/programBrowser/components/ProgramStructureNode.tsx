'use client';

import { type ReactElement, type ReactNode } from 'react';
import Link from 'next/link';
import ProgramElementItem from './ProgramElementItem';
import DragAndDropList from '../../components/DragAndDropList';
import AddElementControls from './AddElementControls';
import Tooltip from '../../../components/Tooltip';
import ProgramActionButton from './ProgramActionButton';
import type { Program, VersionOption } from '../../types';
import type { SongRecord, SongVersionRecord } from '@/lib/songsRepository';

export type ProgramStructureNodeProps = {
  current: Program;
  depth: number;
  trail: Set<string>;
  programMap: Record<string, Program>;
  versionMap: Record<string, VersionOption>;
  versions: VersionOption[];
  selectedVersionId?: string;
  onElementClick: (versionId: string) => void;
  onReorderElements: (programId: string, reorderedElementIds: string[]) => void | Promise<void>;
  onChangeVersion: (programId: string, oldId: string, newId: string) => void | Promise<void>;
  onAddElement: (programId: string, versionId: string) => void | Promise<void>;
  onRemoveElement: (programId: string, elementId: string) => void | Promise<void>;
  canEdit: boolean;
  isEditing?: boolean;
  onSongCreated?: (data?: { song?: SongRecord; version?: SongVersionRecord }) => Promise<void> | void;
  onCreateSubprogram?: (programId: string) => void | Promise<void>;
  onRemoveSubprogram?: (programId: string, subprogramId: string) => void | Promise<void>;
  onRemove?: () => void;
  topLevelProgramTitle?: string;
  isProgramLocked?: (programId: string) => boolean;
  parentIsLocked?: boolean;
  /** Extra controls for the top-level program, shown on the same line as Add Section / Add song. */
  rootActions?: ReactNode;
};

const ProgramStructureNode = ({
  current,
  depth,
  trail,
  programMap,
  versionMap,
  versions,
  selectedVersionId,
  parentIsLocked,
  onElementClick,
  onReorderElements,
  onChangeVersion,
  onAddElement,
  onRemoveElement,
  canEdit,
  isEditing,
  onSongCreated,
  onCreateSubprogram,
  onRemoveSubprogram,
  onRemove,
  topLevelProgramTitle,
  isProgramLocked,
  rootActions,
}: ProgramStructureNodeProps): ReactElement => {
  const nextTrail = new Set(trail);
  nextTrail.add(current.id);
  const isLocked = !!parentIsLocked || (isProgramLocked?.(current.id) ?? false);

  const dragDisabled = !canEdit || !isEditing || isLocked;

  const addElementControls = (
    <AddElementControls
      programId={current.id}
      versions={versions}
      onAddElement={onAddElement}
      onSongCreated={onSongCreated}
      topLevelProgramTitle={topLevelProgramTitle}
      disabled={dragDisabled}
    />
  );

  return (
    <div className={`px-0 ${depth > 1 ? 'ml-3' : ''}`}>
      {depth > 0 ? (
        <div className="flex items-center gap-2 group/section">
          <Link href={`/programs/${current.id}`} draggable={false} className="min-w-0 truncate text-3xl leading-tight font-georgia hover:underline">
            {current.title}
          </Link>
          {onRemove && (
            <Tooltip content="Remove section" placement="bottom" wrapperClassName="ml-auto">
              <button
                type="button"
                onClick={(event) => { event.stopPropagation(); onRemove(); }}
                draggable={false}
                aria-label={`Remove section ${current.title}`}
                className="text-xs px-2 py-0.5 text-red-600 hover:text-red-800 opacity-0 group-hover/section:opacity-100 focus-visible:opacity-100 [@media(hover:none)]:opacity-100"
              >
                X
              </button>
            </Tooltip>
          )}
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-x-4 sm:gap-x-6">
          {!dragDisabled && onCreateSubprogram && (
            <ProgramActionButton onClick={() => { void onCreateSubprogram(current.id); }} className="mt-1">
              Add Section
            </ProgramActionButton>
          )}
          {addElementControls}
          {rootActions}
        </div>
      )}
      <div className="mt-2 flex flex-col">
        <DragAndDropList
          items={current.elementIds}
          onReorder={(reorderedElementIds) => {
            void onReorderElements(current.id, reorderedElementIds);
          }}
          renderItem={(elementId: string, index: number) => {
            const version = versionMap[elementId];
            return (
              <ProgramElementItem
                id={elementId}
                index={index}
                version={version}
                allVersions={versions}
                onRemove={() => {
                  void onRemoveElement(current.id, elementId);
                }}
                onChangeVersion={(oldId, newId) => {
                  void onChangeVersion(current.id, oldId, newId);
                }}
                onClick={onElementClick}
                selectedVersionId={selectedVersionId}
                canEdit={canEdit && !isLocked}
                isEditing={isEditing}
              />
            );
          }}
          keyExtractor={(elementId: string) => `${elementId}-${current.id}`}
          disabled={dragDisabled}
        />
        {depth > 0 && addElementControls}
      </div>
      {current.programIds.length > 0 && (
        <div className="mt-6">
          {current.programIds.map((childId: string): ReactElement => {
            if (nextTrail.has(childId)) {
              return (
                <div key={childId} className="text-xs text-red-400 pb-8">
                  Circular reference detected for {childId}
                </div>
              );
            }
            const childProgram = programMap[childId];
            if (!childProgram) {
              return (
                <div key={childId} className="text-xs text-gray-400 pb-8">
                  Program {childId} unavailable.
                </div>
              );
            }
            return (
              <div key={childId} className="pb-8">
                <ProgramStructureNode
                  current={childProgram}
                  depth={depth + 1}
                  trail={nextTrail}
                  programMap={programMap}
                  versionMap={versionMap}
                  versions={versions}
                  parentIsLocked={isLocked}
                  selectedVersionId={selectedVersionId}
                  onElementClick={onElementClick}
                  onReorderElements={onReorderElements}
                  onChangeVersion={onChangeVersion}
                  onAddElement={onAddElement}
                  onRemoveElement={onRemoveElement}
                  canEdit={canEdit}
                  isEditing={isEditing}
                  onSongCreated={onSongCreated}
                  onRemoveSubprogram={onRemoveSubprogram}
                  onRemove={onRemoveSubprogram && !dragDisabled ? () => {
                    if (window.confirm(`Remove section "${childProgram.title}" from this program?`)) {
                      void onRemoveSubprogram(current.id, childId);
                    }
                  } : undefined}
                  topLevelProgramTitle={topLevelProgramTitle}
                  isProgramLocked={isProgramLocked}
                />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default ProgramStructureNode;
