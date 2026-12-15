export const CHORDMARK_STYLES = `
  .styled-chordmark .cmSong {
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    white-space: pre;
    font-variant-ligatures: none;
  }
  .styled-chordmark.lyrics-wrap .cmSong {
    white-space: pre-wrap;
  }
  .styled-chordmark .cmSong * {
    font-family: inherit;
    white-space: inherit;
  }
  .styled-chordmark .cmSong p {
    margin: 0;
    line-height: var(--chart-line-height);
  }
  .styled-chordmark .cmSong .cmLine,
  .styled-chordmark .cmSong .cmChordLine,
  .styled-chordmark .cmSong .cmLyricLine,
  .styled-chordmark .cmSong .cmChordLyricLine,
  .styled-chordmark .cmSong .cmSectionLabel,
  .styled-chordmark .cmSong .cmEmptyLine {
    display: block;
    line-height: var(--chart-line-height);
  }
  .styled-chordmark .cmSong .cmChordLyricPair {
    display: inline-flex;
    flex-direction: column;
    align-items: flex-start;
    gap: 0.15em;
  }
  .styled-chordmark .cmSong .cmChordLineOffset,
  .styled-chordmark .cmSong .cmChordSymbol,
  .styled-chordmark .cmSong .cmChordDuration,
  .styled-chordmark .cmSong .cmBarSeparator,
  .styled-chordmark .cmSong .cmTimeSignature,
  .styled-chordmark .cmSong .cmSubBeatGroupOpener,
  .styled-chordmark .cmSong .cmSubBeatGroupCloser {
    white-space: inherit;
    color: #aaa;
  }
  /* Hidden rather than removed, so chords stay aligned with the lyrics below */
  .styled-chordmark .cmSong .cmSingleMeasure .cmBarSeparator {
    visibility: hidden;
  }
  .styled-chordmark .cmSong .cmSectionLabel {
    font-weight: 600;
  }
  .styled-chordmark .cmSong .cmEmptyLine {
    min-height: 0.5em;
  }
  .styled-chordmark .cmSong .cmBracketMeta {
    color: #888;
    font-style: italic;
    max-width: 400px;
    display: inline-block;
    width: 300px;
    white-space: pre-wrap;
  }
  .styled-chordmark .cmSong [data-line-active="true"] {
    background-color: rgba(255, 213, 0, 0.25);
  }

  /* Per-line "play from here" buttons sit in a gutter to the left of each line.
     Wide screens with a mouse: the gutter hangs in the page margin and a line's button shows on hover.
     Narrow or touch screens: the gutter stays closed until playback is first started. */
  .cmLineGutter {
    --cm-gutter-width: 24px;
    transition: padding-left 200ms ease;
  }
  .cmLineGutter .cmLine {
    position: relative;
  }
  .cmLineGutter .cmPlayFromLine {
    position: absolute;
    top: 0;
    left: calc(-1 * var(--cm-gutter-width));
    width: var(--cm-gutter-width);
    height: var(--chart-line-height);
    display: flex;
    align-items: center;
    justify-content: center;
    color: #60a5fa;
    opacity: 0;
    visibility: hidden;
    user-select: none;
    transition: opacity 150ms ease, color 150ms ease;
  }
  .cmLineGutter .cmPlayFromLine::before {
    content: '';
    border-style: solid;
    border-width: 4px 0 4px 7px;
    border-color: transparent transparent transparent currentColor;
  }
  .cmLineGutter[data-revealed="true"] .cmPlayFromLine {
    visibility: visible;
  }
  @media (max-width: 1023px) {
    .cmLineGutter[data-revealed="true"] {
      padding-left: var(--cm-gutter-width);
    }
  }
  @media (hover: hover) and (min-width: 1024px) {
    .cmLineGutter .cmPlayFromLine {
      visibility: visible;
    }
  }
  @media (hover: hover) {
    .cmLineGutter .cmLine:hover > .cmPlayFromLine,
    .cmLineGutter .cmPlayFromLine:focus-visible {
      opacity: 1;
    }
    .cmLineGutter .cmPlayFromLine:hover {
      color: #93c5fd;
    }
  }
  @media (hover: none) {
    .cmLineGutter {
      --cm-gutter-width: 28px;
    }
    /* Always shown, so kept quiet. Taller tap target: reaches over the lyric row below, whose own button is hidden */
    .cmLineGutter[data-revealed="true"] .cmPlayFromLine {
      color: #6b7280;
      opacity: 1;
      height: 32px;
      align-items: flex-start;
      padding-top: 4px;
    }
    .cmLineGutter[data-revealed="true"] .cmPlayFromLine[data-repeats-line-above] {
      visibility: hidden;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .cmLineGutter {
      transition: none;
    }
  }
`;
