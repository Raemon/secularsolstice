import { NextResponse } from 'next/server';
import { getSolsticeEvents } from '@/lib/solsticeEvents';
import { serverError } from '@/lib/apiErrors';

export async function GET() {
  try {
    return NextResponse.json({ events: await getSolsticeEvents() });
  } catch (error) {
    return serverError('Failed to fetch solstice events', error);
  }
}