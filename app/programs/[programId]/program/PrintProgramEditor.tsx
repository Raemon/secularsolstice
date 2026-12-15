'use client';

import { useState } from 'react';
import type { Program, VersionOption } from '../../types';
import { useUser } from '@/app/contexts/UserContext';
import TiptapEditor from './TiptapEditor';
import type { SongVersion } from '@/app/songs/types';
import { fetchJson, sendJson } from '@/lib/fetchJson';
import { collectVersionIds } from '../../programTree';
import { useProgramData } from '../../ProgramDataProvider';

type ProgramEditorProps = {
  program: Program | null;
  level?: number;
  visited?: Set<string>;
  versionMap: Record<string, VersionOption>;
  programMap: Record<string, Program>;
  editedProgram: Program;
  setEditedProgram: (program: Program) => void;
  editedVersions: Record<string, string>;
  setEditedVersions: (versions: Record<string, string>) => void;
};

const PrintProgramEditor = ({program, level = 0, visited = new Set(), versionMap, programMap, editedProgram, setEditedProgram, editedVersions, setEditedVersions}: ProgramEditorProps): React.ReactElement[] => {
  if (!program || visited.has(program.id)) {
    return [];
  }
  visited.add(program.id);
  
  const programTitle = level > 0 ? [
    <h2 key={`program-${program.id}`} className="font-georgia mb-4 font-semibold text-[18px]">
      {program.title}
    </h2>
  ] : [];
  
  const versionElements = program.elementIds.map((versionId) => {
    const version = versionMap[versionId];
    if (!version) return null;
    
    const creditsValue = editedVersions[versionId] ?? '';
    return (
      <div key={`version-${versionId}`} className="mb-1">
        <div style={{fontFamily: 'Georgia, serif', fontSize: '14px'}}>{version.songTitle}</div>
        <input
          type="text"
          value={creditsValue}
          onChange={(e) => setEditedVersions({...editedVersions, [versionId]: e.target.value})}
          placeholder="Program credits"
          className="bg-transparent text-black w-full border border-gray-300 px-1 py-0.5"
          style={{fontSize: '12px'}}
        />
      </div>
    );
  }).filter((el): el is React.ReactElement => el !== null);
  
  const childProgramElements = program.programIds.flatMap((childProgramId) => {
    const childProgram = programMap[childProgramId] || null;
    return PrintProgramEditor({program: childProgram, level: level + 1, visited, versionMap, programMap, editedProgram, setEditedProgram, editedVersions, setEditedVersions});
  });
  
  visited.delete(program.id);
  return [...programTitle, ...versionElements, ...childProgramElements];
};

type PrintProgramEditorWrapperProps = {
  programId: string;
  selectedProgram: Program;
  onExitEditMode: () => void;
};

type PrintText = Pick<Program, 'printProgramForeword' | 'printProgramEpitaph'>;

const changedPrintText = (edited: Program, saved: Program): PrintText => Object.fromEntries(
  (['printProgramForeword', 'printProgramEpitaph'] as const).filter((key) => edited[key] !== saved[key]).map((key) => [key, edited[key]]),
);

export const PrintProgramEditorWrapper = ({programId, selectedProgram, onExitEditMode}: PrintProgramEditorWrapperProps) => {
  const { userName } = useUser();
  const { versionMap, programMap, patchProgram, addVersions, replaceVersionInPrograms } = useProgramData();
  const [editedProgram, setEditedProgram] = useState<Program>({...selectedProgram});
  const [editedVersions, setEditedVersions] = useState<Record<string, string>>(() =>
    Object.fromEntries(collectVersionIds(programId, programMap).map((id) => [id, versionMap[id]?.programCredits || ''])),
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Credits live on song versions, so changing them creates a new version.
  const createVersionWithCredits = async (oldVersionId: string, credits: string): Promise<VersionOption> => {
    const { version } = await fetchJson<{ version: SongVersion }>(`/api/songs/versions/${oldVersionId}?includeContent=true`);
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { id, nextVersionId, originalVersionId, archived, createdAt, previousVersionId, createdBy, programCredits, ...versionFields } = version;
    const body = { ...versionFields, previousVersionId: oldVersionId, createdBy: userName, programCredits: credits || null };
    const { version: created } = await sendJson<{ version: VersionOption }>('/api/songs/versions', 'POST', body);
    return { ...created, songTitle: versionMap[oldVersionId].songTitle, tags: versionMap[oldVersionId].tags };
  };

  const saveCredits = async () => {
    const changed = Object.entries(editedVersions).filter(([id, credits]) => versionMap[id] && credits !== (versionMap[id].programCredits || ''));
    const created = await Promise.all(changed.map(([id, credits]) => createVersionWithCredits(id, credits)));
    addVersions(created);
    await Promise.all(created.map((version, i) => replaceVersionInPrograms(programId, changed[i][0], version.id)));
  };

  const handleSave = async () => {
    if (!userName) return;
    setSaving(true);
    try {
      const printText = changedPrintText(editedProgram, selectedProgram);
      if (Object.keys(printText).length) await patchProgram(programId, printText);
      await saveCredits();
      onExitEditMode();
    } catch (err) {
      console.error('Failed to save:', err);
      setError(err instanceof Error ? err.message : 'Failed to save changes');
    } finally {
      setSaving(false);
    }
  };

  const allElements = PrintProgramEditor({program: editedProgram, level: 0, visited: new Set(), versionMap, programMap, editedProgram, setEditedProgram, editedVersions, setEditedVersions});

  return (
    <>
      <div className="print:hidden fixed top-4 right-4 z-50 flex gap-2">
        <button onClick={handleSave} disabled={saving} className="px-4 py-2 bg-black text-white hover:bg-gray-800 disabled:opacity-50">
          {saving ? 'Saving...' : 'Save'}
        </button>
        <button onClick={onExitEditMode} className="px-4 py-2 bg-gray-500 text-white hover:bg-gray-600">
          Cancel
        </button>
        {error && <div className="px-4 py-2 bg-white text-red-600">{error}</div>}
      </div>
      
      {/* Sheet 1: Page 4 (left) | Page 1 (right) */}
      <div className="mb-5 w-[11in] h-[8.5in] flex flex-row my-5 mx-auto shadow-[0_0_10px_rgba(0,0,0,0.1)] bg-white print:shadow-none print:my-0 print:mx-0 print:mb-0 print:break-after-page print:w-full print:h-full">
        {/* Page 4: Epitaph Page */}
        <div className="w-[5.5in] h-[8.5in] p-[0.5in] box-border flex flex-col justify-center items-center border-r border-dashed border-gray-300 print:border-0">
          <TiptapEditor
            value={editedProgram.printProgramEpitaph || ''}
            onChange={(html) => setEditedProgram({...editedProgram, printProgramEpitaph: html})}
            placeholder="Epitaph"
            className="text-center whitespace-pre-wrap font-georgia font-semibold w-full h-full border border-gray-300 p-2"
          />
        </div>
        
        {/* Page 1: Title Page */}
        <div className="w-[5.5in] h-[8.5in] p-[0.75in] box-border flex flex-col justify-center items-center text-center">
          <h1 className="text-6xl font-georgia font-semibold">
            {editedProgram.title}
          </h1>
        </div>
      </div>
      
      {/* Sheet 2: Page 2 (left) | Page 3 (right) */}
      <div className="w-[11in] h-[8.5in] my-5 mx-auto shadow-[0_0_10px_rgba(0,0,0,0.1)] bg-white print:shadow-none print:my-0 print:mx-0 print:w-full print:h-full">
        <div className="h-full px-[0.6in] py-[0.4in] box-border" style={{columnCount: 2, columnGap: '0.75in', columnFill: 'auto'}}>
          <TiptapEditor
            value={editedProgram.printProgramForeword || ''}
            onChange={(html) => setEditedProgram({...editedProgram, printProgramForeword: html})}
            placeholder="Foreword"
            className="mb-4 whitespace-pre-wrap font-georgia w-full border border-gray-300 p-2"
          />
          {allElements}
        </div>
      </div>
    </>
  );
};

export default PrintProgramEditor;
