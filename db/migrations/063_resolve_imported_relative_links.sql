-- Makes relative links in already-imported markdown absolute, as the import now does for new files.
-- Upstream publishes a README.md at songs/<directory>/gen/ and any other .md at speeches/gen/.
UPDATE song_versions v
SET content = regexp_replace(
  replace(v.content, '](/speeches/gen/', '](https://secularsolstice.github.io/speeches/gen/'),
  '\]\((?![a-z][a-z0-9+.-]*:|[/#<)[:space:]])',
  '](https://secularsolstice.github.io/' || CASE WHEN v.label = 'README.md' THEN 'songs/' || replace(s.title, ' ', '_') ELSE 'speeches' END || '/gen/',
  'gi')
FROM songs s
WHERE s.id = v.song_id
  AND v.created_by = 'secularsolstice-import'
  AND v.label LIKE '%.md'
  AND v.content ~* '\]\((?![a-z][a-z0-9+.-]*:|[/#<)[:space:]])|\]\(/speeches/gen/';
