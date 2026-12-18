/** Snippets of the text that changed between versions: strips the common prefix and suffix, caps the remainder. */
export const getChangedText = (current: string | null, previous: string | null): { added: string, removed: string } => {
  const currentStr = current || '';
  const previousStr = previous || '';
  if (currentStr === previousStr) return { added: '', removed: '' };
  if (!previousStr) return { added: currentStr.slice(0, 60), removed: '' };
  if (!currentStr) return { added: '', removed: previousStr.slice(0, 60) };
  // Find common prefix
  let prefixLen = 0;
  while (prefixLen < currentStr.length && prefixLen < previousStr.length && currentStr[prefixLen] === previousStr[prefixLen]) prefixLen++;
  // Find common suffix (don't overlap with prefix)
  let suffixLen = 0;
  while (suffixLen < currentStr.length - prefixLen && suffixLen < previousStr.length - prefixLen &&
         currentStr[currentStr.length - 1 - suffixLen] === previousStr[previousStr.length - 1 - suffixLen]) suffixLen++;
  return {
    added: currentStr.slice(prefixLen, currentStr.length - suffixLen).slice(0, 40),
    removed: previousStr.slice(prefixLen, previousStr.length - suffixLen).slice(0, 40)
  };
};

/** Net length change between versions, split into added/removed character counts. */
export const calculateDiff = (content: string | null, previousContent: string | null) => {
  const currentLength = content?.length ?? 0;
  const previousLength = previousContent?.length ?? 0;
  if (previousContent === null) {
    return { added: currentLength, removed: 0 };
  }
  const diff = currentLength - previousLength;
  return { added: Math.max(0, diff), removed: Math.max(0, -diff) };
};
