const iconProps = {
  'aria-hidden': true,
  viewBox: '0 0 16 16',
  className: 'h-4 w-4',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.5,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
};

export const PrintIcon = () => (
  <svg {...iconProps}>
    <path d="M4.5 6V2h7v4M4.5 11.5h-2v-5.5h11v5.5h-2M4.5 9.5h7V14h-7z" />
  </svg>
);

export const SlidesIcon = () => (
  <svg {...iconProps}>
    <path d="M1.5 2h13M2.5 2v8.5h11V2M8 10.5V13M5.5 14.5 8 13l2.5 1.5" />
  </svg>
);

export const ArchiveIcon = () => (
  <svg {...iconProps}>
    <path d="M1.75 2.5h12.5v3H1.75zM2.75 5.5v8h10.5v-8M6.25 8.5h3.5" />
  </svg>
);

export const EditIcon = () => (
  <svg {...iconProps}>
    <path d="M11.5 1.75 14.25 4.5 5.75 13 1.75 14.25 3 10.25z M9.75 3.5l2.75 2.75" />
  </svg>
);

export const GithubIcon = () => (
  <svg aria-hidden="true" viewBox="0 0 16 16" className="h-3.5 w-3.5 m-px" fill="currentColor">
    <path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0016 8c0-4.42-3.58-8-8-8z" />
  </svg>
);
