export type CommentProgram = { id: string; title: string; createdAt: string };

export type SongComment = {
  id: string;
  version_id: string;
  version_label: string;
  content: string;
  created_at: string;
  program: CommentProgram | null;
};
