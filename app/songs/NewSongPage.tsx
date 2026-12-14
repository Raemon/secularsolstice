'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import camelCase from 'lodash/camelCase';
import CreateVersionForm from './CreateVersionForm';
import { useSongs } from './SongsContext';
import { emptyVersionForm, type VersionForm } from './versionForm';
import { postNewVersion } from './useCreateVersion';
import { splitFilename } from './FilenameField';
import { useUser } from '../contexts/UserContext';
import Tooltip from '../components/Tooltip';
import useSignInPrompt from '../components/useSignInPrompt';

export type NewSongKind = 'song' | 'speech';

const kindNoun = (kind: NewSongKind) => (kind === 'speech' ? 'Speech' : 'Song');
const defaultExtension = (kind: NewSongKind) => (kind === 'speech' ? 'md' : 'cho');

const README_LABEL = 'README.md';

const createSong = async ({ title, kind, createdBy }: { title: string; kind: NewSongKind; createdBy: string }) => {
  const response = await fetch('/api/songs', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title, createdBy, tags: [kind] }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.details || data.error || `Failed to create ${kind}`);
  return data.song as { id: string };
};

const BackArrow = ({ onClick }: { onClick: () => void }) => (
  <Tooltip content="All songs" placement="bottom-start" wrapperClassName="hidden sm:inline">
    <button onClick={onClick} aria-label="Back to all songs" className="shrink-0 text-gray-400 hover:text-gray-200">
      <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
        <path fillRule="evenodd" d="M12.707 5.293a1 1 0 010 1.414L9.414 10l3.293 3.293a1 1 0 01-1.414 1.414l-4-4a1 1 0 010-1.414l4-4a1 1 0 011.414 0z" clipRule="evenodd" />
      </svg>
    </button>
  </Tooltip>
);

// /songs/new/<song|speech>: the edit page, laid out for a song that doesn't exist yet.
const NewSongPage = ({ kind }: { kind: NewSongKind }) => {
  const router = useRouter();
  const { userName } = useUser();
  const userNameRef = useRef(userName);
  userNameRef.current = userName;
  const { refetch } = useSongs();
  const [title, setTitle] = useState('');
  const [readme, setReadme] = useState('');
  const [form, setForm] = useState<VersionForm>(() => ({ ...emptyVersionForm, label: `.${defaultExtension(kind)}` }));
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { requireSignIn, signInModal } = useSignInPrompt();
  // What a failed submit already created, so a retry finishes the job instead of hitting the unique-title constraint.
  const created = useRef<{ songId?: string; hasReadme?: boolean }>({});

  const noun = kindNoun(kind);
  const labelPlaceholder = camelCase(title) || 'untitled';
  const { base, extension } = splitFilename(form.label);
  const versionLabel = `${base.trim() || labelPlaceholder}${extension ? `.${extension}` : ''}`;
  const backToList = () => router.push('/songs');

  const updateForm = (updates: Partial<VersionForm>) => {
    setForm(prev => ({ ...prev, ...updates }));
    setError(null);
  };

  const submit = async () => {
    const trimmedTitle = title.trim();
    if (!trimmedTitle) { setError('Title is required'); return; }
    setIsSubmitting(true);
    setError(null);
    const userName = userNameRef.current;
    try {
      const songId = created.current.songId ?? (await createSong({ title: trimmedTitle, kind, createdBy: userName })).id;
      created.current.songId = songId;
      if (!created.current.hasReadme) {
        await postNewVersion({ songId, form: { ...emptyVersionForm, label: README_LABEL, content: readme.trim() }, previousVersionId: null, userName });
        created.current.hasReadme = true;
      }
      const version = await postNewVersion({ songId, form: { ...form, label: versionLabel }, previousVersionId: null, userName });
      await refetch();
      router.push(`/songs/${songId}/${version.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : `Failed to create ${kind}`);
      setIsSubmitting(false);
    }
  };

  return (
    <div className="w-full px-4 sm:px-8 pb-24">
      <main className="min-w-0 max-w-[680px] mx-auto w-full">
        <div className="sm:-ml-8 flex items-center gap-3 mt-2 sm:mt-0">
          <BackArrow onClick={backToList} />
          <input
            type="text"
            value={title}
            onChange={(e) => { setTitle(e.target.value); setError(null); }}
            placeholder={`New ${noun}`}
            aria-label="Title"
            autoFocus
            className="flex-1 min-w-0 bg-transparent font-georgia text-[2.8125rem] sm:text-[3.375rem] leading-tight text-white border-0 outline-none placeholder:text-gray-600"
          />
        </div>
        <section className="mt-12">
          <div className="font-mono text-sm text-gray-400 py-1 border-b border-gray-800">{README_LABEL}</div>
          <textarea
            value={readme}
            onChange={(e) => setReadme(e.target.value)}
            placeholder="Written by..."
            aria-label="README"
            rows={4}
            className="w-full mt-3 bg-transparent font-mono text-chart leading-6 outline-none resize-y placeholder:text-gray-500"
          />
        </section>
        <div className="mt-12">
          <CreateVersionForm
            form={form}
            onFormChange={updateForm}
            onSubmit={() => requireSignIn(submit)}
            onCancel={backToList}
            isSubmitting={isSubmitting}
            error={error}
            labelPlaceholder={labelPlaceholder}
            actionsAtBottom
            submitLabel="Submit"
          />
        </div>
      </main>
      {signInModal}
    </div>
  );
};

export default NewSongPage;
