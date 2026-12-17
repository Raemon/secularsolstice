'use client';

import { segmentButtonClass } from '../components/toolbarButtonClass';
import { useState, useEffect } from 'react';
import { serializeToChordmark, combineChordsAndLyrics } from './utils';
import { useChordmarkParser, useChordmarkRenderer, CHORDMARK_STYLES } from './ChordmarkRenderer';
import ChordmarkEditor from './ChordmarkEditor';
import { sanitizeHtml } from '@/lib/sanitizeHtml';
import PageTitle from '../components/PageTitle';
import { stored, store } from '@/lib/storage';

const ChordmarkConverter = () => {
  const [inputText, setInputText] = useState('');
  const [debouncedInputText, setDebouncedInputText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'editor' | 'detailed'>('editor');

  // Load from localStorage on mount
  useEffect(() => {
    const saved = stored('chordmark-converter-input');
    if (saved) {
      setInputText(saved);
      setDebouncedInputText(saved);
    }
  }, []);

  // Save to localStorage when inputText changes
  useEffect(() => {
    if (inputText) {
      store('chordmark-converter-input', inputText);
    }
  }, [inputText]);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedInputText(inputText);
    }, 500);

    return () => clearTimeout(timer);
  }, [inputText]);

  const parsedSong = useChordmarkParser(debouncedInputText);
  const baseOutputs = useChordmarkRenderer(parsedSong.song);

  const renderedOutputs = {
    ...baseOutputs,
    htmlChordsFirstLyricLine: baseOutputs.htmlFull ? (() => {
      try { return combineChordsAndLyrics(baseOutputs.htmlFull); } catch { return baseOutputs.htmlFull; }
    })() : '',
    plainText: parsedSong.song ? serializeToChordmark(parsedSong.song) : '',
  };

  useEffect(() => {
    setError(parsedSong.error || renderedOutputs.renderError);
  }, [parsedSong.error, renderedOutputs.renderError]);

  return (
    <div className="px-4 pb-16 sm:px-5">
      <style dangerouslySetInnerHTML={{ __html: CHORDMARK_STYLES }} />
      <PageTitle>Chordmark Converter</PageTitle>
      <div className="flex flex-wrap gap-3 justify-between items-center mb-6">
        <div className="flex gap-1">
          <button
            onClick={() => setViewMode('editor')}
            className={segmentButtonClass(viewMode === 'editor')}
          >
            Editor View
          </button>
          <button
            onClick={() => setViewMode('detailed')}
            className={segmentButtonClass(viewMode === 'detailed')}
          >
            Detailed View
          </button>
        </div>
      </div>

      {viewMode === 'editor' ? (
        <ChordmarkEditor
          value={inputText}
          onChange={setInputText}
          autosaveKey="converter"
        />
      ) : (
        <>
          <div className="mb-4 p-3 text-xs">
            <div className="font-semibold mb-2">Chordmark Syntax:</div>
            <div className="space-y-1">
              <div><strong>Chords:</strong> Use or chord names <code>C G Am F</code></div>
              <div><strong>Lyrics:</strong> Plain text lines. Use <code>_</code> to align chords with lyrics</div>
              <div><strong>Sections:</strong> <code>#v</code> (verse), <code>#c</code> (chorus), <code>#b</code> (bridge), <code>#i</code> (intro), <code>#o</code> (outro). Use <code>#v2</code> for numbered sections, <code>#c x2</code> for repetition</div>
              <div><strong>Key:</strong> <code>{'{key: C}'}</code> or <code>{'{key: Am}'}</code></div>
              <div><strong>Time signature:</strong> <code>4/4</code>, <code>3/4</code>, etc.</div>
              <div><strong>Comments:</strong> Lines starting with <code>#</code> that aren&apos;t section labels are ignored during rendering</div>
            </div>
          </div>

          {error && (
            <div className="mb-4 p-2 bg-red-900/30 text-red-400 text-xs">
              {error}
            </div>
          )}

          <div className="flex gap-4">
            <div className="flex flex-col flex-1">
              <h2 className="text-sm font-semibold mb-2">Chordmark Input</h2>
              <textarea
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder="Enter chordmark notation..."
                className="flex-1 p-2 border border-white/15 rounded-md text-chart font-mono dark:bg-black"
                style={{ lineHeight: 'var(--chart-line-height)' }}
                rows={20}
              />
            </div>

            <div className="flex flex-col">
              <h2 className="text-sm font-semibold mb-2">HTML (Chords Only)</h2>
              <div className="flex-1 p-2 border border-white/15 rounded-md overflow-auto text-chart font-mono">
                {renderedOutputs.htmlChordsOnly ? (
                  <div dangerouslySetInnerHTML={{ __html: sanitizeHtml(renderedOutputs.htmlChordsOnly) }} />
                ) : (
                  <div className="text-gray-400">Enter chordmark to see rendered output</div>
                )}
              </div>
            </div>

            <div className="flex flex-col">
              <h2 className="text-sm font-semibold mb-2">HTML (Lyrics Only)</h2>
              <div className="flex-1 p-2 border border-white/15 rounded-md overflow-auto text-chart font-mono styled-chordmark">
                {renderedOutputs.htmlLyricsOnly ? (
                  <div dangerouslySetInnerHTML={{ __html: sanitizeHtml(renderedOutputs.htmlLyricsOnly) }} />
                ) : (
                  <div className="text-gray-400">Enter chordmark to see rendered output</div>
                )}
              </div>
            </div>

            <div className="flex flex-col">
              <h2 className="text-sm font-semibold mb-2">HTML (Full Chart)</h2>
              <div className="flex-1 p-2 border border-white/15 rounded-md overflow-auto text-chart font-mono styled-chordmark">
                {renderedOutputs.htmlFull ? (
                  <div dangerouslySetInnerHTML={{ __html: sanitizeHtml(renderedOutputs.htmlFull) }} />
                ) : (
                  <div className="text-gray-400">Enter chordmark to see rendered output</div>
                )}
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default ChordmarkConverter;