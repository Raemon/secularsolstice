// Raise a kind's revision when its conversion's output changes: conversions saved by the old one stop being used
const CONVERSION_REVISIONS = { lilypondSvg: 1, lilypondMidi: 2, musicXml: 1 } as const;

export type ConversionKind = keyof typeof CONVERSION_REVISIONS;

export const CONVERSION_KINDS = Object.keys(CONVERSION_REVISIONS) as ConversionKind[];

export const conversionFolder = (kind: ConversionKind) => `conversions/${kind}-r${CONVERSION_REVISIONS[kind]}`;

// Where a version's rendered_content keeps the URL of its saved conversion
export const conversionUrlKey = (kind: ConversionKind) => `${kind}Url.r${CONVERSION_REVISIONS[kind]}`;
