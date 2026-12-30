export const IMPORT_USER = 'secularsolstice-import';

/** How the name of every AI or other automated account ends. The server adds it; see ensureAiActor. */
export const AI_SUFFIX = ' [AI]';

/** Square brackets are kept for names the server makes, so a person can't sign as "Someone [AI]" or the reverse. */
export const hasReservedMarker = (username: unknown) => /[[\]]/.test(String(username));

/** Whether a created_by name is an automated account's. Safe to show a badge from: people can't hold such a name. */
export const isAiName = (name: unknown): name is string => typeof name === 'string' && name.endsWith(AI_SUFFIX);

/** Names a person may not take: the one the site itself writes under (a person holding it could take over everything
 *  it wrote), and anything with the brackets that mark automated accounts. */
export const isReservedUsername = (username: unknown) =>
  String(username).trim().toLowerCase() === IMPORT_USER || hasReservedMarker(username);
