export type User = {
  id: string;
  username: string | null;
  created_at: string;
  performed_program_ids: string[];
  is_admin: boolean;
  ever_set_username: boolean;
  /** Absent where the user just logged in with a password. */
  has_password?: boolean;
};

export type AuthBody = {
  username: string;
  password: string;
  email?: string;
  mode?: 'login' | 'register';
};

export type DbUser = {
  id: string;
  username: string;
  password_hash: string | null;
  google_sub: string | null;
  email: string | null;
  created_at: string;
  performed_program_ids: string[];
  is_admin: boolean;
  ever_set_username: boolean;
};