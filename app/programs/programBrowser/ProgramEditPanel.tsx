'use client';

import { useState } from 'react';
import type { Program } from '../types';
import VideoFrameUploader from '../components/VideoFrameUploader';
import { useUser } from '../../contexts/UserContext';
import ProgramChangelogList from './ProgramChangelogList';
import ChevronLeftIcon from '../../components/ChevronLeftIcon';
import { useProgramData } from '../ProgramDataProvider';

type ProgramEditPanelProps = {
  programId: string;
  onClose: () => void;
};

const ProgramEditPanel = ({ programId, onClose }: ProgramEditPanelProps) => {
  const program = useProgramData().programMap[programId];
  if (!program) {
    return (
      <div className="md:pl-4 w-full lg:p-20 relative xl:max-w-4xl mx-auto">
        <div className="text-gray-400">Program not found</div>
      </div>
    );
  }
  return <ProgramEditForm key={programId} program={program} onClose={onClose} />;
};

// The form copies the program once when it opens, so background refreshes don't overwrite what's being typed.
const ProgramEditForm = ({ program, onClose }: { program: Program; onClose: () => void }) => {
  const programId = program.id;
  const { isAdmin, userName } = useUser();
  const { updateProgram } = useProgramData();
  const [error, setError] = useState<string | null>(null);
  const [title, setTitle] = useState(program.title);
  const [foreword, setForeword] = useState(program.printProgramForeword || '');
  const [epitaph, setEpitaph] = useState(program.printProgramEpitaph || '');
  const [videoUrl, setVideoUrl] = useState(program.videoUrl || '');
  const [isSubprogram, setIsSubprogram] = useState(program.isSubprogram);
  const [locked, setLocked] = useState(program.locked);
  const [createdBy, setCreatedBy] = useState(program.createdBy || '');
  const [saving, setSaving] = useState(false);

  const canToggleLock = isAdmin || (userName && program.createdBy === userName);

  const handleSave = async () => {
    setSaving(true);
    try {
      let body: Record<string, unknown>;
      if (program.locked && canToggleLock) {
        body = { locked };
      } else {
        body = {
          title,
          printProgramForeword: foreword || null,
          printProgramEpitaph: epitaph || null,
          videoUrl: videoUrl || null,
          isSubprogram,
        };
        if (canToggleLock) body.locked = locked;
        if (isAdmin) body.createdBy = createdBy || null;
      }
      const response = await fetch(`/api/programs/${programId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      if (!response.ok) {
        throw new Error('Failed to save program');
      }
      const data = await response.json();
      updateProgram(data.program);
      onClose();
    } catch (err) {
      console.error('Failed to save program:', err);
      setError(err instanceof Error ? err.message : 'Failed to save program');
    } finally {
      setSaving(false);
    }
  };

  const fieldsDisabled = program.locked;

  return (
    <div className="md:pl-4 w-full lg:p-20 relative xl:max-w-2xl mx-auto overflow-x-hidden">
      {error && <div className="mb-4 text-red-600">Error: {error}</div>}
      <h2 className="font-georgia sm:-ml-8 text-4xl my-8 sm:mt-0 flex items-center gap-3 text-balance">
        <button onClick={onClose} className="hidden sm:block text-gray-400 hover:text-gray-400">
          <ChevronLeftIcon />
        </button>
        Edit Program
      </h2>
      {fieldsDisabled && <div className="mb-4 text-yellow-500 text-sm">This program is locked. {canToggleLock ? 'Unlock it to edit other fields.' : 'Only the creator or an admin can unlock it.'}</div>}
      <div className="space-y-4">
        <div className={fieldsDisabled ? 'opacity-50' : ''}>
          <label className="block text-sm mb-1">Title</label>
          <input type="text" value={title} onChange={(e) => setTitle(e.target.value)} disabled={fieldsDisabled} className="w-full px-2 py-1 border border-gray-300 disabled:cursor-not-allowed"/>
        </div>
        <div className={fieldsDisabled ? 'opacity-50' : ''}>
          <label className="block text-sm mb-1">Video for Slide Backgrounds</label>
          <div className="flex items-center gap-2">
            <input type="text" value={videoUrl} onChange={(e) => setVideoUrl(e.target.value)} disabled={fieldsDisabled} className="w-full px-2 py-1 border border-gray-300 disabled:cursor-not-allowed"/>
            {!fieldsDisabled && <VideoFrameUploader programId={programId} onUploadComplete={(uploadedUrl) => {
              if (uploadedUrl) setVideoUrl(uploadedUrl);
            }}/>}
          </div>
        </div>
        <div className={fieldsDisabled ? 'opacity-50' : ''}>
          <label className="block text-sm mb-1">Print Program Foreword (appears at the start of page 2)</label>
          <textarea value={foreword} onChange={(e) => setForeword(e.target.value)} rows={6} disabled={fieldsDisabled} className="w-full px-2 py-1 border border-gray-300  font-mono text-sm disabled:cursor-not-allowed bg-transparent"/>
        </div>
        <div className={fieldsDisabled ? 'opacity-50' : ''}>
          <label className="block text-sm mb-1">Print Program Epitaph (appears centered on page 4)</label>
          <textarea value={epitaph} onChange={(e) => setEpitaph(e.target.value)} rows={6} disabled={fieldsDisabled} className="w-full px-2 py-1 bg-transparent border border-gray-300  font-mono text-sm disabled:cursor-not-allowed"/>
        </div>
        <div className={`flex items-center gap-2 text-sm text-gray-200 ${fieldsDisabled ? 'opacity-50 cursor-not-allowed' : 'cursor-pointer'}`} onClick={() => !fieldsDisabled && setIsSubprogram(!isSubprogram)}>
          <input type="checkbox" checked={isSubprogram} readOnly />
          <span>Mark as subprogram (hidden from main dropdown)</span>
        </div>
        <div className={`flex items-center gap-2 text-sm text-gray-200 ${canToggleLock ? 'cursor-pointer' : 'opacity-50 cursor-not-allowed'}`} onClick={() => canToggleLock && setLocked(!locked)}>
          <input type="checkbox" checked={locked} readOnly disabled={!canToggleLock} />
          <span>Lock program (prevent others from editing)</span>
        </div>
        {isAdmin && (
          <div className={fieldsDisabled ? 'opacity-50' : ''}>
            <label className="block text-sm mb-1">Created By (admin only)</label>
            <input type="text" value={createdBy} onChange={(e) => setCreatedBy(e.target.value)} disabled={fieldsDisabled} className="w-full px-2 py-1 border border-gray-300  disabled:cursor-not-allowed"/>
          </div>
        )}
        <button onClick={handleSave} disabled={saving || (fieldsDisabled && !canToggleLock)} className="px-4 py-2 bg-black text-white hover:bg-gray-800 disabled:opacity-50">{saving ? 'Saving...' : 'Save'}</button>
      </div>
      <ProgramChangelogList programId={programId} />
    </div>
  );
};

export default ProgramEditPanel;
