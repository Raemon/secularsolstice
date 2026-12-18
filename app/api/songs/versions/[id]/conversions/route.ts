import { NextResponse } from 'next/server';
import { CONVERSION_KINDS, type ConversionKind } from '@/lib/conversionKinds';
import { getOrCreateConversion } from '@/lib/savedConversions';

// LilyPond allows itself two minutes per conversion
export const maxDuration = 300;

// {kind} -> {url} of the version's saved conversion, converting it first if this is the first request for it
export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  const { kind } = await request.json().catch(() => ({})) as { kind?: ConversionKind };
  if (!kind || !CONVERSION_KINDS.includes(kind)) {
    return NextResponse.json({ error: 'Unknown conversion kind' }, { status: 400 });
  }
  try {
    const { id } = await context.params;
    const url = await getOrCreateConversion(id, kind);
    if (!url) return NextResponse.json({ error: `This version has nothing to convert to ${kind}` }, { status: 404 });
    return NextResponse.json({ url });
  } catch (error) {
    console.error(`Failed to convert version to ${kind}:`, error);
    return NextResponse.json({ error: 'Conversion failed' }, { status: 500 });
  }
}
