import { marked } from 'marked';
import { detectFileType, extractLyrics, extractLyricsForFileType } from '../../../lib/lyricsExtractor';
import { parseHTMLContent, groupIntoSlides } from './slideUtils';
import type { Slide } from './types';

/**
 * Configuration for slide generation
 */
export type SlideGenerationConfig = {
  linesPerSlide?: number;
  format?: 'chordmark' | 'lilypond' | 'html';
};

const DEFAULT_LINES_PER_SLIDE = 10;

/**
 * Escapes HTML special characters to prevent XSS and rendering issues
 */
export const escapeHtml = (text: string): string => {
  const div = document.createElement('div');
  div.textContent = text;
  return div.innerHTML;
};

const lyricLineToHtml = (line: string): string => {
  if (line.trim().includes('---')) {
    return '<hr />';
  }
  // Check if line starts with [[ and ends with ]] (double brackets)
  const doubleMetaMatch = line.match(/^\[\[(.*)\]\]$/);
  if (doubleMetaMatch) {
    // Convert [[text]] to [text] and mark as slideMeta - will be shown in slides
    return `<p class="slideMeta">${escapeHtml(`[ ${doubleMetaMatch[1]} ]`)}</p>`;
  }
  // Check if line starts with [ and ends with ] (single brackets)
  const singleMetaMatch = line.match(/^\[(.*)\]$/);
  if (singleMetaMatch) {
    // Single brackets WITHOUT slideMeta class - will be stripped from slides
    return `<p>${escapeHtml(`[${singleMetaMatch[1]}]`)}</p>`;
  }
  return `<p>${line ? escapeHtml(line) : '&nbsp;'}</p>`;
};

/**
 * Converts lyrics text to HTML format suitable for slide parsing
 */
export const lyricsToHtml = (lyrics: string): string => {
  return `<div>${lyrics.split('\n').map(lyricLineToHtml).join('')}</div>`;
};

const MARKDOWN_THEMATIC_BREAK = /^\s*([-*_])(\s*\1){2,}\s*$/;
const MARKDOWN_HEADING = /^\s{0,3}(#{1,6})\s+(.*?)(\s+#+)?\s*$/;
const MARKDOWN_BLOCKQUOTE_MARKERS = /^(\s*>\s?)+/;
const MARKDOWN_BULLET_MARKER = /^\s*[-*+]\s+/;
const MARKDOWN_LIST_ITEM = /^\s*([-*+]|\d+[.)])\s+/;
const MARKDOWN_HARD_BREAK = /(\\|\s+)$/;

// Slides show plain text, so emphasis, links and inline HTML collapse to their visible text.
// DOMParser documents are inert: nothing in the markdown can load or run while we read it.
const markdownInlineToText = (inlineMarkdown: string): string => {
  const html = marked.parseInline(inlineMarkdown, { async: false });
  if (!/[<&]/.test(html)) return html;
  return new DOMParser().parseFromString(html, 'text/html').body.textContent ?? '';
};

// Emphasis and links can wrap across source lines, so a paragraph is converted as a whole
// and then split back into its lines.
const markdownParagraphToTextLines = (lines: string[]): string[] => {
  const textLines = markdownInlineToText(lines.join('\n')).split('\n');
  return textLines.length === lines.length ? textLines : lines.map(markdownInlineToText);
};

const stripMarkdownBlockMarkers = (line: string): string =>
  line
    .replace(MARKDOWN_BLOCKQUOTE_MARKERS, '')
    .replace(MARKDOWN_BULLET_MARKER, '• ')
    .replace(MARKDOWN_HARD_BREAK, '');

/**
 * Converts markdown to HTML for slide parsing, one source line per slide line
 * (the site renders markdown with single newlines as line breaks).
 */
export const markdownToSlideHtml = (markdown: string): string => {
  const html: string[] = [];
  let paragraph: string[] = [];
  const flushParagraph = () => {
    if (paragraph.length === 0) return;
    const textLines = markdownParagraphToTextLines(paragraph).map(line => line.trim()).filter(Boolean);
    html.push(...textLines.map(lyricLineToHtml));
    paragraph = [];
  };

  for (const line of markdown.split(/\r?\n/)) {
    const headingMatch = line.match(MARKDOWN_HEADING);
    const lineText = stripMarkdownBlockMarkers(line);
    if (MARKDOWN_THEMATIC_BREAK.test(line)) {
      flushParagraph();
      html.push('<hr />');
    } else if (headingMatch) {
      flushParagraph();
      const level = headingMatch[1].length;
      html.push(`<h${level}>${escapeHtml(markdownInlineToText(headingMatch[2]))}</h${level}>`);
    } else if (!lineText.trim()) {
      flushParagraph();
      html.push(lyricLineToHtml(''));
    } else {
      if (MARKDOWN_LIST_ITEM.test(line.replace(MARKDOWN_BLOCKQUOTE_MARKERS, ''))) flushParagraph();
      paragraph.push(lineText);
    }
  }
  flushParagraph();

  return `<div>${html.join('')}</div>`;
};

/**
 * Converts a version's stored text into the HTML the slide parser expects, based on its file type
 */
export const versionContentToSlideHtml = (content: string, label: string): string => {
  const fileType = detectFileType(label, content);
  const lyrics = extractLyricsForFileType(content, fileType);
  return fileType === 'markdown' ? markdownToSlideHtml(lyrics) : lyricsToHtml(lyrics);
};

/**
 * Generates slides from chordmark content
 * Extracts lyrics only and groups into slides
 */
export const generateSlidesFromChordmark = (
  content: string,
  config: SlideGenerationConfig = {}
): Slide[] => {
  if (!content || !content.trim()) return [];

  const linesPerSlide = config.linesPerSlide ?? DEFAULT_LINES_PER_SLIDE;

  try {
    // Convert content to lyrics-only format using extractLyrics
    const lyrics = extractLyrics(content, 'chordmark');
    const htmlContent = lyricsToHtml(lyrics);

    // Parse HTML content and group into slides
    const lines = parseHTMLContent(htmlContent);
    return groupIntoSlides(lines, linesPerSlide);
  } catch (err) {
    console.error('Failed to generate slides from chordmark:', err);
    return [];
  }
};

/**
 * Generates slides from HTML content
 */
export const generateSlidesFromHtml = (
  htmlContent: string,
  config: SlideGenerationConfig = {}
): Slide[] => {
  if (!htmlContent || !htmlContent.trim()) return [];

  const linesPerSlide = config.linesPerSlide ?? DEFAULT_LINES_PER_SLIDE;

  try {
    const lines = parseHTMLContent(htmlContent);
    return groupIntoSlides(lines, linesPerSlide);
  } catch (err) {
    console.error('Failed to generate slides from HTML:', err);
    return [];
  }
};

/**
 * Generates slides from any content based on format
 */
export const generateSlides = (
  content: string,
  config: SlideGenerationConfig = {}
): Slide[] => {
  const format = config.format || 'chordmark';

  switch (format) {
    case 'chordmark':
      return generateSlidesFromChordmark(content, config);
    case 'html':
      return generateSlidesFromHtml(content, config);
    case 'lilypond':
      // For lilypond, extract lyrics then process as chordmark
      try {
        const lyrics = extractLyrics(content, 'lilypond');
        const htmlContent = lyricsToHtml(lyrics);
        return generateSlidesFromHtml(htmlContent, config);
      } catch (err) {
        console.error('Failed to generate slides from lilypond:', err);
        return [];
      }
    default:
      return [];
  }
};

