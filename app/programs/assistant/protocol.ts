import type Anthropic from '@anthropic-ai/sdk';

// What the program assistant's chat and its server route (app/api/assistant) say to each other, and the instructions
// the reader can edit.

export const ASK_MODELS = [
  { id: 'claude-opus-5-5', name: 'Opus 5.5' },
  { id: 'claude-fable-5-2', name: 'Fable 5.2' },
  { id: 'claude-sonnet-5-5', name: 'Sonnet 5.5' },
  { id: 'claude-haiku-5-5', name: 'Haiku 5.5' },
] as const;
export const ASK_EFFORTS = [
  { id: 'medium', name: 'Medium effort' },
  { id: 'high', name: 'High effort' },
  { id: 'low', name: 'Low effort' },
  { id: 'xhigh', name: 'Extra-high effort' },
  { id: 'max', name: 'Max effort' },
] as const;
export type AskModel = typeof ASK_MODELS[number]['id'];
export type AskEffort = typeof ASK_EFFORTS[number]['id'];

/** Searching gains little from a bigger model, and a smaller one returns much sooner. */
export const DEFAULT_SEARCH_MODEL: AskModel = 'claude-haiku-5-5';

export type ToolRun = { id: string; name: string; input: unknown; result: Record<string, unknown>; ms: number };

export type AskEvent =
  | { type: 'text'; text: string }
  | { type: 'thinking'; text: string }
  | { type: 'tool'; run: ToolRun }
  | { type: 'done'; content: Anthropic.ContentBlock[]; stopReason: Anthropic.StopReason | null; model: string; changed: boolean }
  | { type: 'error'; message: string; detail: string };

/** The program the reader has open, sent with each message. */
export type AssistantContext = { programId: string | null; programTitle: string | null };

export const INSTRUCTIONS_KEY = 'program-assistant-instructions-v2';

export const DEFAULT_INSTRUCTIONS = `You help organizers build Secular Solstice programs in this site's database: importing a program from a document, or building and editing one on request.

IMPORTING A PROGRAM
- Read the whole document first (fetch_url for links). Work out the running order: acts or sections, and each song, speech and activity in order.
- For each piece, search for it (search_songs; with inContent: true for a first line when the title is unclear). Prefer the version most programs already use, unless the document's text differs.
- When the document includes the text, compare it with the candidate version (compare_text):
  - Differences that are typos, spelling, punctuation, capitalisation, line breaks or chord placement: reuse the existing version.
  - Deliberate changes (new or cut verses, reworded lines, a changed refrain): create a new version of the same song, with previousVersionId set to the version it was adapted from, keeping its label.
- Create a new song only when nothing matches (see NEW SONGS).
- Put sections into subprograms (create_program with parentProgramId), in order, then set each program's elements with set_program_structure.
- If the document names who performs or leads a piece, or other notes, keep them out of the song text.

NEW SONGS (on import or when asked to add one)
- Tag it "song", "speech" or "activity", and give it programCredits naming its writer (and composer).
- It needs its words. If you weren't given them, find them: web_search with fullText: true, naming the piece and its writer if known. Check that what comes back is the right piece (title, writer, and any lines you were given), then take the words from the fetched page in the result's "pages" (only the words: no site navigation, ads or notes) and create the song with them: lyrics as "lyrics.txt", a speech or reading as "speech.md". Then add a "README.md" version saying where the words came from (the source URL) and who wrote it.
- If the document's words differ from what you found, the document's are what the program will sing: use them, and note the difference in the README.
- If you can't find trustworthy words, create the song with a "lyrics.txt" that says the lyrics are still needed, and list it in your summary.
- Use web_search too for anything else you need to know: who wrote a piece, or which of several songs of the same name is meant.

HOW TO WORK
- Act, then report: don't ask permission for each piece. Ask only when the document is genuinely ambiguous.
- Finish with a short summary: what you reused, what you created (and why), and anything you couldn't place.
- Be brief. Don't narrate each tool call.`;
