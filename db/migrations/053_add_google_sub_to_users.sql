ALTER TABLE users ADD COLUMN google_sub text;
ALTER TABLE users ADD COLUMN email text;
CREATE UNIQUE INDEX users_google_sub_key ON users USING btree (google_sub) WHERE (google_sub IS NOT NULL);
