create extension if not exists "pgcrypto";

create table if not exists ai_mcp_sessions (
  id uuid not null default gen_random_uuid(),
  client_name text,
  ai_name text,
  owner_name text,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  constraint ai_mcp_sessions_pkey PRIMARY KEY (id)
);

create table if not exists comments (
  id uuid not null default gen_random_uuid(),
  version_id uuid not null,
  content text not null,
  created_by text not null,
  created_at timestamptz not null default now(),
  privacy text not null default 'public'::text,
  user_id uuid,
  program_id uuid,
  constraint comments_pkey PRIMARY KEY (id),
  constraint comments_program_id_fkey FOREIGN KEY (program_id) REFERENCES programs(id) ON DELETE SET NULL,
  constraint comments_user_id_fkey FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
  constraint comments_version_id_fkey FOREIGN KEY (version_id) REFERENCES song_versions(id) ON DELETE CASCADE
);

CREATE INDEX if not exists comments_created_at_idx on comments USING btree (created_at);
CREATE INDEX if not exists comments_privacy_idx on comments USING btree (privacy);
CREATE INDEX if not exists comments_program_id_idx on comments USING btree (program_id);
CREATE INDEX if not exists comments_user_id_idx on comments USING btree (user_id);
CREATE INDEX if not exists comments_version_id_idx on comments USING btree (version_id);

create table if not exists program_versions (
  id uuid not null default gen_random_uuid(),
  program_id uuid not null,
  title text not null,
  element_ids uuid[] not null default '{}'::uuid[],
  archived boolean not null default false,
  program_ids uuid[] not null default '{}'::uuid[],
  video_url text,
  print_program_foreword text,
  print_program_epitaph text,
  is_subprogram boolean not null default false,
  locked boolean not null default false,
  created_at timestamptz not null default now(),
  created_by text,
  db_created_at timestamptz not null default now(),
  program_date text,
  draft boolean not null default false,
  created_by_user_id uuid,
  constraint program_versions_created_by_user_id_fkey FOREIGN KEY (created_by_user_id) REFERENCES users(id) ON DELETE SET NULL,
  constraint program_versions_pkey PRIMARY KEY (id),
  constraint program_versions_program_date_format CHECK (program_date ~ '^\d{4}(-\d{2}-\d{2})?$'::text),
  constraint program_versions_program_id_fkey FOREIGN KEY (program_id) REFERENCES programs(id) ON DELETE CASCADE
);

CREATE INDEX if not exists program_versions_archived_idx on program_versions USING btree (archived);
CREATE INDEX if not exists program_versions_lower_title_idx on program_versions USING btree (lower(title));
CREATE INDEX if not exists program_versions_program_id_created_at_idx on program_versions USING btree (program_id, created_at DESC);
CREATE INDEX if not exists program_versions_program_id_idx on program_versions USING btree (program_id);
CREATE INDEX if not exists program_versions_title_idx on program_versions USING btree (title);

create table if not exists programs (
  id uuid not null default gen_random_uuid(),
  title text,
  element_ids uuid[] not null default '{}'::uuid[],
  created_at timestamptz not null default now(),
  archived boolean not null default false,
  created_by text,
  program_ids uuid[] not null default '{}'::uuid[],
  video_url text,
  print_program_foreword text,
  print_program_epitaph text,
  is_subprogram boolean not null default false,
  locked boolean not null default false,
  db_created_at timestamptz not null default now(),
  created_by_user_id uuid,
  constraint programs_created_by_user_id_fkey FOREIGN KEY (created_by_user_id) REFERENCES users(id) ON DELETE SET NULL,
  constraint programs_pkey PRIMARY KEY (id)
);

CREATE INDEX if not exists programs_archived_idx on programs USING btree (archived);
CREATE INDEX if not exists programs_lower_title_idx on programs USING btree (lower(title));
CREATE INDEX if not exists programs_title_idx on programs USING btree (title);

create table if not exists schema_migrations (
  filename text not null,
  checksum text not null,
  applied_at timestamptz not null default now(),
  constraint schema_migrations_pkey PRIMARY KEY (filename)
);

create table if not exists song_changes (
  id uuid not null default gen_random_uuid(),
  song_id uuid not null,
  field text not null,
  old_value jsonb,
  new_value jsonb,
  created_by text,
  created_at timestamptz not null default now(),
  created_by_user_id uuid,
  constraint song_changes_created_by_user_id_fkey FOREIGN KEY (created_by_user_id) REFERENCES users(id) ON DELETE SET NULL,
  constraint song_changes_pkey PRIMARY KEY (id),
  constraint song_changes_song_id_fkey FOREIGN KEY (song_id) REFERENCES songs(id)
);

CREATE INDEX if not exists song_changes_song_id_idx on song_changes USING btree (song_id, created_at DESC);

create table if not exists song_versions (
  id uuid not null default gen_random_uuid(),
  song_id uuid not null,
  label text not null,
  content text,
  audio_url text,
  previous_version_id uuid,
  created_at timestamptz not null default now(),
  next_version_id uuid,
  original_version_id uuid,
  bpm integer,
  archived boolean not null default false,
  created_by text,
  rendered_content jsonb,
  transpose integer default 0,
  slide_credits text,
  program_credits text,
  slides_movie_url text,
  slide_movie_start integer,
  blob_url text,
  db_created_at timestamptz not null default now(),
  play_movie_audio boolean not null default false,
  list_archived boolean not null default false,
  created_by_user_id uuid,
  constraint song_versions_created_by_user_id_fkey FOREIGN KEY (created_by_user_id) REFERENCES users(id) ON DELETE SET NULL,
  constraint song_versions_next_version_id_fkey FOREIGN KEY (next_version_id) REFERENCES song_versions(id) ON DELETE SET NULL,
  constraint song_versions_original_version_id_fkey FOREIGN KEY (original_version_id) REFERENCES song_versions(id) ON DELETE SET NULL,
  constraint song_versions_pkey PRIMARY KEY (id),
  constraint song_versions_previous_version_id_fkey FOREIGN KEY (previous_version_id) REFERENCES song_versions(id) ON DELETE SET NULL,
  constraint song_versions_song_id_fkey FOREIGN KEY (song_id) REFERENCES songs(id) ON DELETE CASCADE
);

CREATE INDEX if not exists song_versions_next_version_idx on song_versions USING btree (next_version_id);
CREATE INDEX if not exists song_versions_original_version_idx on song_versions USING btree (original_version_id);
CREATE INDEX if not exists song_versions_prev_version_idx on song_versions USING btree (previous_version_id);
CREATE INDEX if not exists song_versions_song_id_idx on song_versions USING btree (song_id);
CREATE INDEX if not exists song_versions_song_label_created_idx on song_versions USING btree (song_id, label, created_at DESC);
CREATE INDEX if not exists song_versions_song_label_idx on song_versions USING btree (song_id, label);

create table if not exists songs (
  id uuid not null default gen_random_uuid(),
  title text not null,
  created_at timestamptz not null default now(),
  archived boolean not null default false,
  created_by text,
  tags text[] not null default '{}'::text[],
  draft boolean not null default false,
  created_by_user_id uuid,
  constraint songs_created_by_user_id_fkey FOREIGN KEY (created_by_user_id) REFERENCES users(id) ON DELETE SET NULL,
  constraint songs_pkey PRIMARY KEY (id)
);

CREATE INDEX if not exists songs_archived_idx on songs USING btree (archived);
CREATE INDEX if not exists songs_lower_title_idx on songs USING btree (lower(title));
CREATE UNIQUE INDEX if not exists songs_title_key on songs USING btree (title);

create table if not exists users (
  id uuid not null default gen_random_uuid(),
  username text,
  created_at timestamptz not null default now(),
  performed_program_ids uuid[] not null default '{}'::uuid[],
  is_admin boolean not null default false,
  ever_set_username boolean not null default false,
  password_hash text,
  is_ai boolean not null default false,
  google_sub text,
  email text,
  merged_into uuid,
  constraint users_merged_into_fkey FOREIGN KEY (merged_into) REFERENCES users(id) ON DELETE SET NULL,
  constraint users_pkey PRIMARY KEY (id)
);

CREATE UNIQUE INDEX if not exists users_email_key on users USING btree (lower(email)) WHERE (email IS NOT NULL);
CREATE UNIQUE INDEX if not exists users_google_sub_key on users USING btree (google_sub) WHERE (google_sub IS NOT NULL);
CREATE UNIQUE INDEX if not exists users_username_key on users USING btree (username) WHERE (username IS NOT NULL);

create table if not exists votes (
  id uuid not null default gen_random_uuid(),
  weight integer not null,
  type text not null,
  version_id uuid not null,
  created_at timestamptz not null default now(),
  song_id uuid not null,
  category text not null default 'quality'::text,
  privacy text not null default 'public'::text,
  user_id uuid,
  program_id uuid,
  retracted_at timestamptz,
  constraint votes_pkey PRIMARY KEY (id),
  constraint votes_program_id_fkey FOREIGN KEY (program_id) REFERENCES programs(id) ON DELETE SET NULL,
  constraint votes_song_id_fkey FOREIGN KEY (song_id) REFERENCES songs(id) ON DELETE CASCADE,
  constraint votes_user_id_fkey FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL,
  constraint votes_version_id_fkey FOREIGN KEY (version_id) REFERENCES song_versions(id) ON DELETE CASCADE
);

CREATE INDEX if not exists votes_privacy_idx on votes USING btree (privacy);
CREATE INDEX if not exists votes_program_id_idx on votes USING btree (program_id);
CREATE INDEX if not exists votes_song_id_idx on votes USING btree (song_id);
CREATE INDEX if not exists votes_user_id_idx on votes USING btree (user_id);
CREATE INDEX if not exists votes_version_id_idx on votes USING btree (version_id);
CREATE UNIQUE INDEX if not exists votes_version_id_user_id_category_idx on votes USING btree (version_id, user_id, category) WHERE (user_id IS NOT NULL);

CREATE OR REPLACE FUNCTION public.forbid_delete()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  IF current_setting('app.allow_delete', true) = 'on' THEN
    IF TG_LEVEL = 'ROW' THEN
      RETURN OLD;
    END IF;
    RETURN NULL;
  END IF;
  RAISE EXCEPTION '% on % is refused: rows here are archived or retracted, never deleted', TG_OP, TG_TABLE_NAME
    USING HINT = 'To purge on purpose, run SET LOCAL app.allow_delete = ''on'' in the same transaction.';
END;
$function$;

CREATE OR REPLACE FUNCTION public.set_created_by_user_id()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
  IF NEW.created_by_user_id IS NULL AND NEW.created_by IS NOT NULL THEN
    SELECT id INTO NEW.created_by_user_id FROM users WHERE username = NEW.created_by AND merged_into IS NULL;
  END IF;
  RETURN NEW;
END;
$function$;

CREATE TRIGGER forbid_delete BEFORE DELETE ON comments FOR EACH ROW EXECUTE FUNCTION forbid_delete();
CREATE TRIGGER forbid_truncate BEFORE TRUNCATE ON comments FOR EACH STATEMENT EXECUTE FUNCTION forbid_delete();
CREATE TRIGGER forbid_delete BEFORE DELETE ON program_versions FOR EACH ROW EXECUTE FUNCTION forbid_delete();
CREATE TRIGGER forbid_truncate BEFORE TRUNCATE ON program_versions FOR EACH STATEMENT EXECUTE FUNCTION forbid_delete();
CREATE TRIGGER set_created_by_user_id BEFORE INSERT ON program_versions FOR EACH ROW EXECUTE FUNCTION set_created_by_user_id();
CREATE TRIGGER forbid_delete BEFORE DELETE ON programs FOR EACH ROW EXECUTE FUNCTION forbid_delete();
CREATE TRIGGER forbid_truncate BEFORE TRUNCATE ON programs FOR EACH STATEMENT EXECUTE FUNCTION forbid_delete();
CREATE TRIGGER set_created_by_user_id BEFORE INSERT ON programs FOR EACH ROW EXECUTE FUNCTION set_created_by_user_id();
CREATE TRIGGER forbid_delete BEFORE DELETE ON song_changes FOR EACH ROW EXECUTE FUNCTION forbid_delete();
CREATE TRIGGER forbid_truncate BEFORE TRUNCATE ON song_changes FOR EACH STATEMENT EXECUTE FUNCTION forbid_delete();
CREATE TRIGGER set_created_by_user_id BEFORE INSERT ON song_changes FOR EACH ROW EXECUTE FUNCTION set_created_by_user_id();
CREATE TRIGGER forbid_delete BEFORE DELETE ON song_versions FOR EACH ROW EXECUTE FUNCTION forbid_delete();
CREATE TRIGGER forbid_truncate BEFORE TRUNCATE ON song_versions FOR EACH STATEMENT EXECUTE FUNCTION forbid_delete();
CREATE TRIGGER set_created_by_user_id BEFORE INSERT ON song_versions FOR EACH ROW EXECUTE FUNCTION set_created_by_user_id();
CREATE TRIGGER forbid_delete BEFORE DELETE ON songs FOR EACH ROW EXECUTE FUNCTION forbid_delete();
CREATE TRIGGER forbid_truncate BEFORE TRUNCATE ON songs FOR EACH STATEMENT EXECUTE FUNCTION forbid_delete();
CREATE TRIGGER set_created_by_user_id BEFORE INSERT ON songs FOR EACH ROW EXECUTE FUNCTION set_created_by_user_id();
CREATE TRIGGER forbid_delete BEFORE DELETE ON votes FOR EACH ROW EXECUTE FUNCTION forbid_delete();
CREATE TRIGGER forbid_truncate BEFORE TRUNCATE ON votes FOR EACH STATEMENT EXECUTE FUNCTION forbid_delete();
