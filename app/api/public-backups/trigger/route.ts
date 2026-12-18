import { NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/adminAuth';
import { dispatchWorkflow, githubTokenError } from '@/lib/githubWorkflows';

export async function POST(request: Request) {
  const adminError = await requireAdmin(request);
  if (adminError) return adminError;
  const tokenError = githubTokenError();
  if (tokenError) return tokenError;

  try {
    const dispatchError = await dispatchWorkflow('public-backup.yml');
    return dispatchError ?? NextResponse.json({ success: true, message: 'Public backup workflow triggered' });
  } catch (error) {
    console.error('Failed to trigger public backup:', error);
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
