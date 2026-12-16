'use client';

import { type ReactElement, type ReactNode } from 'react';
import ProgramStructureNode from './components/ProgramStructureNode';
import type { Program, VersionOption } from '../types';

export type ProgramStructurePanelProps = {
  program: Program | null;
  programMap: Record<string, Program>;
  versions: VersionOption[];
  versionMap: Record<string, VersionOption>;
  selectedVersionId?: string;
  onVersionClick: (versionId: string) => void | Promise<void>;
  onReorderElements: (programId: string, reorderedElementIds: string[]) => void | Promise<void>;
  onChangeVersion: (programId: string, oldId: string, newId: string) => void | Promise<void>;
  onAddElement: (programId: string, versionId: string) => void | Promise<void>;
  onRemoveElement: (programId: string, elementId: string) => void | Promise<void>;
  canEdit: boolean;
  isEditing?: boolean;
  onSongCreated?: () => void | Promise<void>;
  onCreateSubprogram?: (programId: string) => void | Promise<void>;
  onRemoveSubprogram?: (programId: string, subprogramId: string) => void | Promise<void>;
  isProgramLocked?: (programId: string) => boolean;
  editMetadataButton?: ReactNode;
};

const ProgramStructurePanel = ({
  program,
  programMap,
  versions,
  versionMap,
  selectedVersionId,
  onVersionClick,
  onReorderElements,
  onChangeVersion,
  onAddElement,
  onRemoveElement,
  canEdit,
  isEditing,
  onSongCreated,
  onCreateSubprogram,
  onRemoveSubprogram,
  isProgramLocked,
  editMetadataButton,
}: ProgramStructurePanelProps): ReactElement => {
  if (!program) {
    return (
      <div className="border-l border-white/15 pl-4 w-full">
        <p className="text-sm text-gray-400">Select a program to explore its contents.</p>
      </div>
    );
  }

  const handleElementClick = (versionId: string) => {
    void onVersionClick(versionId);
  };

  return (
    <div className="w-full max-w-xl">
      <ProgramStructureNode
        current={program}
        depth={0}
        trail={new Set()}
        programMap={programMap}
        versionMap={versionMap}
        versions={versions}
        selectedVersionId={selectedVersionId}
        onElementClick={handleElementClick}
        onReorderElements={onReorderElements}
        onChangeVersion={onChangeVersion}
        onAddElement={onAddElement}
        onRemoveElement={onRemoveElement}
        canEdit={canEdit}
        isEditing={isEditing}
        onSongCreated={onSongCreated}
        onCreateSubprogram={onCreateSubprogram}
        onRemoveSubprogram={onRemoveSubprogram}
        topLevelProgramTitle={program.title}
        isProgramLocked={isProgramLocked}
        editMetadataButton={editMetadataButton}
      />
    </div>
  );
};

export default ProgramStructurePanel;
