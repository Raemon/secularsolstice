'use client';
import { marked } from 'marked';
import { sanitizeHtml } from '@/lib/sanitizeHtml';

const MarkdownRenderer = ({content, monospace, smallText}: {content: string, monospace?: boolean, smallText?: boolean}) => {
  const renderer = new marked.Renderer();
  renderer.code = function({text}: {text: string}) {
    return text;
  };
  // Wide tables scroll inside their own box rather than widening the page.
  const html = sanitizeHtml(marked.parse(content, { breaks: true, renderer }) as string)
    .replaceAll('<table', '<div class="overflow-x-auto scrollbar-hide"><table')
    .replaceAll('</table>', '</table></div>');
  return (
    <div 
      className={`markdown-content ${smallText ? 'preview' : ''} ${monospace ? 'monospace' : ''}`}
      style={monospace ? { whiteSpace: 'pre-wrap' } : undefined}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
};

export default MarkdownRenderer;
