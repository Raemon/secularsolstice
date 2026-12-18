// A program's performance date is either a full date (YYYY-MM-DD) or just a year (YYYY).
// Both forms sort correctly as plain strings.
const PROGRAM_DATE_PATTERN = /^\d{4}(-\d{2}-\d{2})?$/;

export const isValidProgramDate = (value: string) => {
  if (!PROGRAM_DATE_PATTERN.test(value)) return false;
  if (value.length === 4) return true;
  const date = new Date(`${value}T00:00:00Z`);
  return !isNaN(date.getTime()) && date.toISOString().startsWith(value);
};

/** Newest first, programs with no date last. */
export const compareProgramDatesDesc = (a?: string | null, b?: string | null) => {
  if (!a || !b) return (a ? 0 : 1) - (b ? 0 : 1);
  return b.localeCompare(a);
};
