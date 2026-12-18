import { NextResponse } from 'next/server';

/** Logs and returns a 500. The error's message goes to the client only in development. */
export const serverError = (message: string, error: unknown, { log = message, logDetails = false } = {}) => {
  console.error(`${log}:`, error);
  const errorMessage = error instanceof Error ? error.message : String(error);
  if (logDetails) console.error('Error details:', { errorMessage, errorStack: error instanceof Error ? error.stack : undefined, hasDatabaseUrl: !!process.env.DATABASE_URL });
  return NextResponse.json({ error: message, details: process.env.NODE_ENV === 'development' ? errorMessage : undefined }, { status: 500 });
};
