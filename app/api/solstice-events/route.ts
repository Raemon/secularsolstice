import { NextResponse } from 'next/server';
import { getSolsticeEvents } from '@/lib/solsticeEvents';

export async function GET() {
  try {
    return NextResponse.json({ events: await getSolsticeEvents() });
  } catch (error) {
    console.error('Failed to fetch solstice events:', error);
    const errorMessage = error instanceof Error ? error.message : String(error);
    return NextResponse.json({ error: 'Failed to fetch solstice events', details: process.env.NODE_ENV === 'development' ? errorMessage : undefined }, { status: 500 });
  }
}