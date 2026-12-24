-- Makes relative links in already-imported markdown absolute, as the import now does for new files.
-- Upstream publishes a README.md at songs/<directory>/gen/ and any other .md at speeches/gen/.
-- That is at most three directories deep, so three passes collapse every "directory/../".
UPDATE song_versions v
SET content =
  regexp_replace(regexp_replace(regexp_replace(
    regexp_replace(
      replace(v.content, '](/speeches/gen/', '](https://secularsolstice.github.io/speeches/gen/'),
      '\]\((?![a-z][a-z0-9+.-]*:|[/#<)[:space:]])(\./)?',
      '](https://secularsolstice.github.io/' || CASE WHEN v.label = 'README.md' THEN 'songs/' || replace(s.title, ' ', '_') ELSE 'speeches' END || '/gen/',
      'gi'),
    '(\]\(https://secularsolstice\.github\.io/[^)[:space:]]*?)[^/)[:space:]]+/\.\./', '\1', 'g'),
    '(\]\(https://secularsolstice\.github\.io/[^)[:space:]]*?)[^/)[:space:]]+/\.\./', '\1', 'g'),
    '(\]\(https://secularsolstice\.github\.io/[^)[:space:]]*?)[^/)[:space:]]+/\.\./', '\1', 'g')
FROM songs s
WHERE s.id = v.song_id
  AND v.label LIKE '%.md'
  AND v.content ~* '\]\((?![a-z][a-z0-9+.-]*:|[/#<)[:space:]])|\]\(/speeches/gen/'
  -- Includes versions people edited here after the import
  AND EXISTS (
    SELECT 1 FROM song_versions imported
    WHERE imported.song_id = v.song_id AND imported.label = v.label AND imported.created_by = 'secularsolstice-import'
  );
