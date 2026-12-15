import DOMPurify from 'isomorphic-dompurify';

// Songs, programs and their rendered forms are editable by anyone, so any HTML built from them goes through here
// before it reaches dangerouslySetInnerHTML.
export const sanitizeHtml = (html: string): string => DOMPurify.sanitize(html);

// LilyPond output: SVG only. The SVG may come from a URL stored in rendered_content, so it is not trusted either.
export const sanitizeSvg = (svg: string): string => DOMPurify.sanitize(svg, { USE_PROFILES: { svg: true, svgFilters: true } });
