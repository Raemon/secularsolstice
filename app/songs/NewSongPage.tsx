'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import camelCase from 'lodash/camelCase';
import CreateVersionForm from './CreateVersionForm';
import { useSongs } from './SongsContext';
import { emptyVersionForm, type VersionForm } from './versionForm';
import { postNewVersion } from './useCreateVersion';
import { useUser } from '../contexts/UserContext';
import { buildReadmeContent } from '../hooks/useCreateSong';
import Tooltip from '../components/Tooltip';

export type NewSongKind = 'song' | 'speech';

const kindNoun = (kind: NewSongKind) => (kind === 'speech' ? 'Speech' : 'Song');
const defaultExtension = (kind: NewSongKind) => (kind === 'speech' ? 'md' : 'cho');

const subtleInputClass = 'w-full bg-transparent border-0 border-b border-transparent hover:border-gray-700 focus:border-gray-400 outline-none py-1 text-gray-300 placeholder:text-gray-500';

const createSong = async ({ title, kind, createdBy, readme }: { title: string; kind: NewSongKind; createdBy: string; readme: string }) => {
  const response = await fetch('/api/songs', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title, createdBy, tags: [kind], readme: readme || null }),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.details || data.error || `Failed to create ${kind}`);
  return data.song as { id: string };
};

const hasVersionContent = (form: VersionForm) =>
  Boolean(form.label.trim() || form.content.trim() || form.slideCredits || form.programCredits || form.audioUrl || form.slidesMovieUrl || form.blobUrl);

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
  const { refetch } = useSongs();
  const [title, setTitle] = useState('');
  const [readmeAuthor, setReadmeAuthor] = useState('');
  const [readmeTagline, setReadmeTagline] = useState('');
  const [form, setForm] = useState<VersionForm>(emptyVersionForm);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const noun = kindNoun(kind);
  const labelPlaceholder = `${camelCase(title) || 'untitled'}.${defaultExtension(kind)}`;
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
    try {
      const readme = buildReadmeContent({ readmeAuthor, readmeTagline, readmeNotes: '' });
      const song = await createSong({ title: trimmedTitle, kind, createdBy: userName, readme });
      const version = hasVersionContent(form)
        ? await postNewVersion({ songId: song.id, form: { ...form, label: form.label.trim() || labelPlaceholder }, previousVersionId: null, userName })
        : null;
      await refetch();
      router.push(version ? `/songs/${song.id}/${version.id}` : `/songs/${song.id}`);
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
        <div className="mt-2 grid sm:grid-cols-2 gap-x-6 text-sm">
          <input type="text" value={readmeAuthor} onChange={(e) => setReadmeAuthor(e.target.value)} placeholder="Originally written by…" aria-label="Author" className={`${subtleInputClass} italic`} />
          <input type="text" value={readmeTagline} onChange={(e) => setReadmeTagline(e.target.value)} placeholder="One-line description" aria-label="Description" className={subtleInputClass} />
        </div>
        <div className="mt-16">
          <CreateVersionForm
            form={form}
            onFormChange={updateForm}
            onSubmit={submit}
            onCancel={backToList}
            isSubmitting={isSubmitting}
            error={error}
            labelPlaceholder={labelPlaceholder}
            actionsAtBottom
            submitLabel="Submit"
          />
        </div>
      </main>
    </div>
  );
};

export default NewSongPage;
