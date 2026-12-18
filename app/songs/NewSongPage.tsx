'use client';

import { useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import camelCase from 'lodash/camelCase';
import CreateVersionForm from './CreateVersionForm';
import { useSongs } from './SongsContext';
import { emptyVersionForm, fixedExtensionOf, type VersionForm } from './versionForm';
import { postNewVersion } from './useCreateVersion';
import { defaultExtension, joinFilename, splitFilename } from '@/lib/fileExtensions';
import { useUser } from '../contexts/UserContext';
import { postNewSong } from '../hooks/useCreateSong';
import BackToSongsButton from './BackToSongsButton';
import useSignInPrompt from '../components/useSignInPrompt';

export type NewSongKind = 'song' | 'speech';

const kindNoun = (kind: NewSongKind) => (kind === 'speech' ? 'Speech' : 'Song');

const README_LABEL = 'README.md';

// /songs/new/<song|speech>: the edit page, laid out for a song that doesn't exist yet.
const NewSongPage = ({ kind }: { kind: NewSongKind }) => {
  const router = useRouter();
  const { userName } = useUser();
  const userNameRef = useRef(userName);
  userNameRef.current = userName;
  const { refetch } = useSongs();
  const [title, setTitle] = useState('');
  const [readme, setReadme] = useState('');
  const [draft, setDraft] = useState(false);
  const [form, setForm] = useState<VersionForm>(() => ({ ...emptyVersionForm, label: `.${defaultExtension(kind)}` }));
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const { requireSignIn, signInModal } = useSignInPrompt();
  // What a failed submit already created, so a retry finishes the job instead of hitting the unique-title constraint.
  const created = useRef<{ hasReadme?: boolean; versionId?: string }>({});
  const [createdSongId, setCreatedSongId] = useState<string | null>(null);

  const noun = kindNoun(kind);
  const labelPlaceholder = camelCase(title) || 'untitled';
  const { base, extension } = splitFilename(form.label, fixedExtensionOf(form));
  const versionLabel = joinFilename(base.trim() || labelPlaceholder, extension);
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
      const songId = createdSongId ?? (await postNewSong({ title: trimmedTitle, createdBy: userName, tags: [kind], draft })).song.id;
      setCreatedSongId(songId);
      if (!created.current.hasReadme) {
        await postNewVersion({ songId, form: { ...emptyVersionForm, label: README_LABEL, content: readme.trim() }, previousVersionId: null, userName });
        created.current.hasReadme = true;
      }
      created.current.versionId ??= (await postNewVersion({ songId, form: { ...form, label: versionLabel }, previousVersionId: null, userName })).id;
      await refetch();
      router.push(`/songs/${songId}/${created.current.versionId}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : `Failed to create ${kind}`);
      setIsSubmitting(false);
    }
  };

  return (
    <div className="w-full px-4 sm:px-8 pb-24">
      <main className="min-w-0 max-w-[680px] mx-auto w-full">
        <div className="sm:-ml-8 flex items-center gap-3 mt-2 sm:mt-0">
          <BackToSongsButton onClick={backToList} hideOnMobile />
          <input
            type="text"
            value={title}
            onChange={(e) => { setTitle(e.target.value); setError(null); }}
            placeholder={`New ${noun}`}
            aria-label="Title"
            autoFocus
            readOnly={Boolean(createdSongId)}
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
        <label className="mt-6 flex items-center gap-2 text-sm text-gray-300 cursor-pointer">
          <input type="checkbox" checked={draft} disabled={Boolean(createdSongId)} onChange={(e) => setDraft(e.target.checked)} />
          Save as draft (hidden from the home page until you publish it)
        </label>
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
