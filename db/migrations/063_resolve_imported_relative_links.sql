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
  AND v.content ~* '\]\((?![a-z][a-z0-9+.-]*:|[/#<)[:space:]])|\]\(/speeches/gen/'
  -- Superseded versions keep their text, so the changelog still shows what each person changed
  AND NOT EXISTS (
    SELECT 1 FROM song_versions newer
    WHERE newer.song_id = v.song_id AND newer.label = v.label AND newer.created_at > v.created_at
  );
