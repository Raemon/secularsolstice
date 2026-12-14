import type { CommentProgram, SongCommentRecord } from '@/lib/commentsRepository';

export type SongComment = SongCommentRecord;

export interface ProgramCommentGroup {
  program: CommentProgram;
  comments: SongComment[];
  usesCurrentVersion: boolean;
}

const time = (date: string) => new Date(date).getTime();

/**
 * Lists every program using the current version (even ones without comments),
 * plus any other program a comment was posted under, newest program first.
 * Comments not posted under a program are returned separately.
 */
export const groupCommentsByProgram = (
  comments: SongComment[],
  programsUsingCurrentVersion: CommentProgram[],
): { groups: ProgramCommentGroup[]; ungrouped: SongComment[] } => {
  const groupsById = new Map<string, ProgramCommentGroup>(
    programsUsingCurrentVersion.map(program => [program.id, { program, comments: [], usesCurrentVersion: true }]),
  );

  const ungrouped: SongComment[] = [];
  for (const comment of comments) {
    if (!comment.program) {
      ungrouped.push(comment);
      continue;
    }
    let group = groupsById.get(comment.program.id);
    if (!group) {
      group = { program: comment.program, comments: [], usesCurrentVersion: false };
      groupsById.set(comment.program.id, group);
    }
    group.comments.push(comment);
  }

  const groups = [...groupsById.values()].sort((a, b) => time(b.program.createdAt) - time(a.program.createdAt));
  return { groups, ungrouped };
};
