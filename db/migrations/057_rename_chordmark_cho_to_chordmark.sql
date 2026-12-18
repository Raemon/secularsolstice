-- .cho held two formats: ChordPro files imported from secularsolstice.github.io, and Chordmark files written
-- here (migration 020 renamed those from .chordmark). This gives the ones written here their extension back.
-- A version stays .cho if the import created it, because re-import finds files by name, or if it is ChordPro:
-- a chord in square brackets touching a lyric word, as in "The [G]sun" or "n[D]ights".
UPDATE song_versions
SET label = regexp_replace(label, '\.cho$', '.chordmark', 'i')
WHERE label ~* '\.cho$'
  AND created_by IS DISTINCT FROM 'secularsolstice-import'
  AND coalesce(content, '') !~ '\[[A-G][#b]?[^]\n]{0,12}\][[:alpha:]]|[[:alpha:]]\[[A-G][#b]?[^]\n]{0,12}\]';
