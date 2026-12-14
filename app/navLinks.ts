export type NavLink = { href: string; label: string; shortLabel: string; isActive: (pathname: string) => boolean };

export const MAIN_LINKS: NavLink[] = [
  { href: '/songs', label: 'Songs/Speeches', shortLabel: 'Songs', isActive: p => p.includes('/songs') },
  { href: '/programs', label: 'Programs', shortLabel: 'Programs', isActive: p => p.includes('/programs') },
  { href: '/blog', label: 'Blog', shortLabel: 'Blog', isActive: p => p.includes('/blog') },
];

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
