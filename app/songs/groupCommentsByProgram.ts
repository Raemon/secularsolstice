export interface SongComment {
  id: string;
  version_id: string;
  program_id?: string | null;
  program_title?: string | null;
  program_created_at?: string | null;
  content: string;
  created_at: string;
  version_label?: string;
}

export interface ProgramSummary {
  id: string;
  title: string;
  createdAt: string;
}

export interface ProgramCommentGroup {
  program: ProgramSummary;
  comments: SongComment[];
}

const time = (date: string) => new Date(date).getTime();

/**
 * Lists every program using the current version (even ones without comments),
 * plus any other program a comment was posted under, newest program first.
 * Comments not posted under a program are returned separately.
 */
export const groupCommentsByProgram = (
  comments: SongComment[],
  programsUsingCurrentVersion: ProgramSummary[],
): { groups: ProgramCommentGroup[]; ungrouped: SongComment[] } => {
  const groupsById = new Map<string, ProgramCommentGroup>(
    programsUsingCurrentVersion.map(program => [program.id, { program, comments: [] }]),
  );

  const ungrouped: SongComment[] = [];
  for (const comment of comments) {
    if (!comment.program_id) {
      ungrouped.push(comment);
      continue;
    }
    let group = groupsById.get(comment.program_id);
    if (!group) {
      group = {
        program: {
          id: comment.program_id,
          title: comment.program_title ?? 'Untitled program',
          createdAt: comment.program_created_at ?? comment.created_at,
        },
        comments: [],
      };
      groupsById.set(comment.program_id, group);
    }
    group.comments.push(comment);
  }

  const groups = [...groupsById.values()].sort((a, b) => time(b.program.createdAt) - time(a.program.createdAt));
  return { groups, ungrouped };
};
