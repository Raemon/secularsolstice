'use client';

import { useEffect, useRef, useState } from 'react';
import ChordmarkEditor from '../chordmark-converter/ChordmarkEditor';
import { useUser } from '../contexts/UserContext';
import RequiresLogin from '../components/RequiresLogin';
import PlainTextSlideEditor from './PlainTextSlideEditor';
import { getSlideEditorKind } from './slideEditing';
import { postNewVersion, validateNewVersion } from './useCreateVersion';
import { versionToForm } from './versionForm';
import type { SongVersion } from './types';
import { primaryButtonClass, secondaryButtonClass } from '../components/toolbarButtonClass';

type SlideVersionEditorProps = {
  version: SongVersion;
  onCancel: () => void;
  onSaved: (newVersionId: string) => void;
  notice?: string;
};

const SlideVersionEditor = ({ version, onCancel, onSaved, notice }: SlideVersionEditorProps) => {
  const { userName } = useUser();
  const [form, setForm] = useState(() => versionToForm(version, version.content || ''));
  const [editorKind] = useState(() => getSlideEditorKind(version));
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isDirty = form.content !== (version.content || '') || form.transpose !== (version.transpose || 0);
  const isBlank = !form.content.trim();

  useEffect(() => {
    if (!isDirty) return;
    const warnBeforeLeaving = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warnBeforeLeaving);
    return () => window.removeEventListener('beforeunload', warnBeforeLeaving);
  }, [isDirty]);

  const handleContentChange = (content: string) => {
    setForm(prev => ({ ...prev, content }));
    setError(null);
  };

  const handleCancel = () => {
    if (isDirty && !window.confirm('Discard unsaved changes?')) return;
    onCancel();
  };

  const handleSave = async () => {
    const validationError = validateNewVersion(form, userName);
    if (validationError) { setError(validationError); return; }
    setIsSaving(true);
    setError(null);
    try {
      const created = await postNewVersion({ songId: version.songId, form, previousVersionId: version.id, userName });
      onSaved(created.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save version');
      setIsSaving(false);
    }
  };

  // Read through a ref so a save that waited on sign-in sees the signed-in userName.
  const saveAfterSignIn = useRef(handleSave);
  saveAfterSignIn.current = handleSave;

  return (
    <div className="fixed inset-0 z-[60] overflow-y-auto bg-black text-white" onKeyDown={(e) => e.stopPropagation()}>
      <div className="sticky top-0 z-20 flex items-center gap-2 px-4 py-2 bg-black/90 border-b border-gray-800">
        <div className="flex-1 truncate text-sm text-gray-300 font-georgia">
          Editing {version.label}
        </div>
        {error && <div className="text-red-400 text-xs">{error}</div>}
        <button
          type="button"
          onClick={handleCancel}
          disabled={isSaving}
          className={secondaryButtonClass}
        >
          Cancel
        </button>
        <RequiresLogin tooltip="Log in to save" placement="bottom-end">
          {(requireSignIn) => (
            <button
              type="button"
              onClick={() => requireSignIn(() => void saveAfterSignIn.current())}
              disabled={isSaving || !isDirty || isBlank}
              className={primaryButtonClass}
            >
              {isSaving ? 'Saving...' : 'Save'}
            </button>
          )}
        </RequiresLogin>
      </div>
      <div className="p-4">
        {notice && <div className="mb-3 text-xs text-yellow-300/80">{notice}</div>}
        {editorKind === 'chordmark' ? (
          <ChordmarkEditor
            value={form.content}
            onChange={handleContentChange}
            bpm={form.bpm || 90}
            autosaveKey={`slides-${version.id}`}
            versionCreatedAt={version.createdAt}
            initialTranspose={form.transpose}
            onTransposeChange={(transpose) => setForm(prev => ({ ...prev, transpose }))}
            initialPreviewMode="slides"
          />
        ) : (
          <PlainTextSlideEditor value={form.content} onChange={handleContentChange} label={version.label} />
        )}
      </div>
    </div>
  );
};

export default SlideVersionEditor;
