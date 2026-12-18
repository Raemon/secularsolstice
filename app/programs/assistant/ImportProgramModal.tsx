'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useUser } from '../../contexts/UserContext';
import type { Program } from '../types';
import { leaveSeed } from './storage';
import { primaryButtonClass } from '../../components/toolbarButtonClass';

/** What Claude is first told about an import. */
export const importMessage = (programTitle: string, programId: string, link: string, text: string) => [
  `Import a program into "${programTitle}" (programId ${programId}), from the document below. Build its running order out of existing songs and versions where they match, following your instructions on reusing versions, and fix the program's title if the document names it differently.`,
  link ? `Link to the document: ${link}` : null,
  text ? `The document's text, as pasted:\n<<<\n${text}\n>>>` : null,
].filter(Boolean).join('\n\n');

type ImportProgramModalProps = {
  onClose: () => void;
  /** Import into this program, on this page. Without it the import makes a new program and opens its page. */
  into?: { id: string; title: string; onStart: (message: string) => void };
  onProgramCreated?: (program: Program) => void;
  /** Opens the new program in place, where the page can; otherwise the import navigates to it. */
  onOpen?: (programId: string) => void;
};

const INPUT = 'w-full border border-gray-600 bg-transparent px-2 py-1 text-sm outline-none focus:border-gray-400';

const ImportProgramModal = ({ onClose, into, onProgramCreated, onOpen }: ImportProgramModalProps) => {
  const { userName } = useUser();
  const router = useRouter();
  const [title, setTitle] = useState('');
  const [link, setLink] = useState('');
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [working, setWorking] = useState(false);
  const linkValid = !link.trim() || /^https?:\/\/\S+$/.test(link.trim());
  const ready = (!!link.trim() || !!text.trim()) && linkValid && !working && (!!into || !!title.trim());

  const start = async () => {
    if (!ready) return;
    const cleanLink = link.trim();
    const cleanText = text.trim();
    if (into) {
      into.onStart(importMessage(into.title, into.id, cleanLink, cleanText));
      onClose();
      return;
    }
    setWorking(true);
    setError(null);
    try {
      const response = await fetch('/api/programs', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: title.trim(), createdBy: userName }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.program?.id) throw new Error(data.error || 'Failed to create program');
      const program: Program = data.program;
      leaveSeed(program.id, importMessage(program.title, program.id, cleanLink, cleanText));
      onProgramCreated?.(program);
      if (onOpen) onOpen(program.id);
      else router.push(`/programs/${program.id}`);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to create program');
      setWorking(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/60 p-4" onClick={onClose}>
      <div className="w-full max-w-xl space-y-3 border border-gray-600 bg-[#11101b] p-5" onClick={e => e.stopPropagation()} role="dialog" aria-label="Import program">
        <h2 className="font-georgia text-2xl">{into ? `Import into “${into.title}”` : 'Import program'}</h2>
        <p className="text-sm text-gray-400">Claude reads the document and builds the program from it, reusing songs and versions already on the site and adding the ones that aren’t.</p>
        {!into && (
          <label className="block text-sm">
            <span className="mb-1 block text-gray-300">Program name</span>
            <input value={title} onChange={e => setTitle(e.target.value)} className={INPUT} placeholder="e.g. Bay Area Solstice 2026" autoFocus />
          </label>
        )}
        <label className="block text-sm">
          <span className="mb-1 block text-gray-300">Public link</span>
          <input value={link} onChange={e => setLink(e.target.value)} className={INPUT} placeholder="https://docs.google.com/document/d/…" autoFocus={!!into} />
          {!linkValid && <span className="text-xs text-red-400">Give a full http(s) link.</span>}
          <span className="mt-1 block text-xs text-gray-400">A Google Doc must be shared as “Anyone with the link”.</span>
        </label>
        <label className="block text-sm">
          <span className="mb-1 block text-gray-300">…and/or paste the document</span>
          <textarea value={text} onChange={e => setText(e.target.value)} rows={10} className={`${INPUT} font-mono`} placeholder="Paste the program’s text, e.g. copied from a Google Doc" />
        </label>
        {error && <div className="text-sm text-red-400">{error}</div>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} className="px-3 py-1 text-sm text-gray-400 hover:text-white">Cancel</button>
          <button type="button" onClick={() => void start()} disabled={!ready} className={primaryButtonClass}>
            {working ? 'Creating…' : into ? 'Import with Claude' : 'Create & import with Claude'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default ImportProgramModal;
