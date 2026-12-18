ALTER TABLE users ADD COLUMN IF NOT EXISTS is_ai boolean NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS ai_mcp_sessions (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  client_name text,
  ai_name text,
  owner_name text,
  created_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT ai_mcp_sessions_pkey PRIMARY KEY (id)
);
