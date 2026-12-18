-- A draft song or program is still being worked on: lists show it only to its creator and admins,
-- and the home page's recent lists leave it out. Anyone with a direct link can still open it.
ALTER TABLE songs ADD COLUMN draft boolean NOT NULL DEFAULT false;
ALTER TABLE program_versions ADD COLUMN draft boolean NOT NULL DEFAULT false;
