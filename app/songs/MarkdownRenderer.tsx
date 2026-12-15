'use client';
import { marked } from 'marked';
import { sanitizeHtml } from '@/lib/sanitizeHtml';

const MarkdownRenderer = ({content, monospace, smallText}: {content: string, monospace?: boolean, smallText?: boolean}) => {
  const renderer = new marked.Renderer();
  renderer.code = function({text}: {text: string}) {
    return text;
  };
  return (
    <div 
      className={`markdown-content ${smallText ? 'preview' : ''} ${monospace ? 'monospace' : ''}`}
      style={monospace ? { whiteSpace: 'pre-wrap' } : undefined}
      dangerouslySetInnerHTML={{ __html: sanitizeHtml(marked.parse(content, { breaks: true, renderer }) as string) }}
    />
  );
};

export default MarkdownRenderer;
