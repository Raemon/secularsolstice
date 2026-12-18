-- A draft song or program is still being worked on: it stays listed (marked "Draft"),
-- but is left out of the home page's recent lists until it's published.
ALTER TABLE songs ADD COLUMN draft boolean NOT NULL DEFAULT false;
ALTER TABLE program_versions ADD COLUMN draft boolean NOT NULL DEFAULT false;
