export const PROGRAM_VIEWS = ['script', 'slides', 'program', 'feedback', 'results'] as const;
export type ProgramView = (typeof PROGRAM_VIEWS)[number];

const isView = (segment?: string): segment is ProgramView => PROGRAM_VIEWS.includes(segment as ProgramView);

// /programs/<programId>/<view | "edit" | versionId>
export const parseProgramPath = (pathname: string) => {
  const [section, programId, subpage] = pathname.split('/').filter(Boolean);
  const isEditor = section === 'programs' && !!programId && !isView(subpage);
  return {
    programId: section === 'programs' ? programId : undefined,
    view: isView(subpage) ? subpage : undefined,
    isEdit: isEditor && subpage === 'edit',
    versionId: isEditor && subpage !== 'edit' ? subpage : undefined,
  };
};
