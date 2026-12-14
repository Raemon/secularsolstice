export const IMPORT_USER = 'secularsolstice-import';

/** Names the site itself writes under. A person holding one could take over everything it wrote. */
export const isReservedUsername = (username: unknown) => String(username).trim().toLowerCase() === IMPORT_USER;
