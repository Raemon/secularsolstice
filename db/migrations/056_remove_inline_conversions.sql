-- MIDI and MusicXML conversions were briefly saved inside rendered_content, which every song list loads.
-- They now live in blob storage, with only their URL in rendered_content.
UPDATE song_versions
SET rendered_content = rendered_content - 'lilypondMidi' - 'musicXml'
WHERE rendered_content->'lilypondMidi' IS NOT NULL OR rendered_content->'musicXml' IS NOT NULL;
