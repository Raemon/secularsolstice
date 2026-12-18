export type NavLink = { href: string; label: string; shortLabel: string; isActive: (pathname: string) => boolean };

export const MAIN_LINKS: NavLink[] = [
  { href: '/songs', label: 'Songs/Speeches', shortLabel: 'Songs', isActive: p => p.includes('/songs') },
  { href: '/programs', label: 'Programs', shortLabel: 'Programs', isActive: p => p.includes('/programs') },
  { href: '/blog', label: 'Blog', shortLabel: 'Blog', isActive: p => p.includes('/blog') },
];

const FEEDBACK_LINK: NavLink = { href: '/feedback', label: 'Feedback', shortLabel: 'Feedback', isActive: p => p.startsWith('/feedback') };

// Solstice season: December 1st through January 14th.
const isFeedbackSeason = (date: Date) => date.getMonth() === 11 || (date.getMonth() === 0 && date.getDate() <= 14);

// Main links for the given day: Feedback only shows in solstice season.
export const mainLinksFor = (date: Date) => isFeedbackSeason(date) ? [MAIN_LINKS[0], MAIN_LINKS[1], FEEDBACK_LINK, ...MAIN_LINKS.slice(2)] : MAIN_LINKS;

export const POWER_USER_LINKS = [
  { href: '/changelog', label: 'Changelog' },
  { href: '/public-backups', label: 'Public Backups' },
];

export const ADMIN_LINKS = [
  { href: '/db-backups', label: 'Database Backups' },
  { href: '/blobs', label: 'Blob Storage' },
  { href: '/test-lilypond', label: 'Test Lilypond' },
  { href: '/tools/import-secular-solstice', label: 'Import solstice.github.io' },
  { href: '/bulk-create-versions', label: 'Bulk Import from Doc' },
  { href: '/comments', label: 'All Comments', dividerBefore: true },
  { href: '/votes', label: 'All Votes' },
  { href: '/users/all', label: 'All Users' },
];

export const isNavHidden = (pathname: string) =>
  pathname.includes('/slides') || pathname.includes('/print');
