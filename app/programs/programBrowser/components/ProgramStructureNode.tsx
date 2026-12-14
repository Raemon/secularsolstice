'use client';

import { type ReactElement } from 'react';
import Link from 'next/link';
import ProgramElementItem from './ProgramElementItem';
import DragAndDropList, { DragHandleIcon } from '../../components/DragAndDropList';
import AddElementControls from './AddElementControls';
import { toolbarButtonClass } from '../../../components/toolbarButtonClass';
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
  onReorderSubprograms: (programId: string, reorderedProgramIds: string[]) => void | Promise<void>;
  onChangeVersion: (programId: string, oldId: string, newId: string) => void | Promise<void>;
  onAddElement: (programId: string, versionId: string) => void | Promise<void>;
  onRemoveElement: (programId: string, elementId: string) => void | Promise<void>;
  canEdit: boolean;
  isEditing?: boolean;
  onSongCreated?: (data?: { song?: SongRecord; version?: SongVersionRecord }) => Promise<void> | void;
  onCreateSubprogram?: (programId: string) => void | Promise<void>;
  topLevelProgramTitle?: string;
  isProgramLocked?: (programId: string) => boolean;
  parentIsLocked?: boolean;
  isDraggable?: boolean;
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
  isDraggable,
  onElementClick,
  onReorderElements,
  onReorderSubprograms,
  onChangeVersion,
  onAddElement,
  onRemoveElement,
  canEdit,
  isEditing,
  onSongCreated,
  onCreateSubprogram,
  topLevelProgramTitle,
  isProgramLocked,
}: ProgramStructureNodeProps): ReactElement => {
  const nextTrail = new Set(trail);
  nextTrail.add(current.id);
  const isLocked = !!parentIsLocked || (isProgramLocked?.(current.id) ?? false);

  const dragDisabled = !canEdit || !isEditing || isLocked;

  return (
    <div className={`px-0 ${depth > 1 ? 'ml-3' : ''}`}>
      {depth > 0 ? (
        <div className="flex items-center gap-2">
          {isDraggable && <DragHandleIcon />}
          <Link href={`/programs/${current.id}`} draggable={false} className="min-w-0 truncate text-4xl font-georgia hover:underline">
            {current.title}
          </Link>
        </div>
      ) : onCreateSubprogram && !dragDisabled && (
        <div className="my-2">
          <button
            type="button"
            onClick={() => { void onCreateSubprogram(current.id); }}
            className={toolbarButtonClass}
          >
            Add Section
          </button>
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
        <AddElementControls
          programId={current.id}
          versions={versions}
          onAddElement={onAddElement}
          onSongCreated={onSongCreated}
          topLevelProgramTitle={topLevelProgramTitle}
          disabled={dragDisabled}
        />
      </div>
      {current.programIds.length > 0 && (
        <div className="mt-6">
          <DragAndDropList
            items={current.programIds}
            onReorder={(reorderedProgramIds) => {
              void onReorderSubprograms(current.id, reorderedProgramIds);
            }}
            keyExtractor={(childId: string) => `${childId}-${current.id}`}
            disabled={dragDisabled}
            hideHandle
            renderItem={(childId: string): ReactElement => {
              if (nextTrail.has(childId)) {
                return (
                  <div className="text-xs text-red-400 pb-8">
                    Circular reference detected for {childId}
                  </div>
                );
              }
              const childProgram = programMap[childId];
              if (!childProgram) {
                return (
                  <div className="text-xs text-gray-400 pb-8">
                    Program {childId} unavailable.
                  </div>
                );
              }
              return (
                <div className="pb-8">
                  <ProgramStructureNode
                    current={childProgram}
                    depth={depth + 1}
                    trail={nextTrail}
                    programMap={programMap}
                    versionMap={versionMap}
                    versions={versions}
                    parentIsLocked={isLocked}
                    isDraggable={!dragDisabled}
                    selectedVersionId={selectedVersionId}
                    onElementClick={onElementClick}
                    onReorderElements={onReorderElements}
                    onReorderSubprograms={onReorderSubprograms}
                    onChangeVersion={onChangeVersion}
                    onAddElement={onAddElement}
                    onRemoveElement={onRemoveElement}
                    canEdit={canEdit}
                    isEditing={isEditing}
                    onSongCreated={onSongCreated}
                    topLevelProgramTitle={topLevelProgramTitle}
                    isProgramLocked={isProgramLocked}
                  />
                </div>
              );
            }}
          />
        </div>
      )}
    </div>
  );
};

export default ProgramStructureNode;
