import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/adminAuth';
import { dispatchWorkflow, githubTokenError } from '@/lib/githubWorkflows';

export async function POST(request: NextRequest) {
  const adminError = await requireAdmin(request);
  if (adminError) return adminError;

  const tokenError = githubTokenError();
  if (tokenError) return tokenError;

  try {
    const body = await request.json();
    const { filename } = body;
    if (!filename || typeof filename !== 'string') {
      return NextResponse.json({ error: 'Filename is required' }, { status: 400 });
    }

    const dispatchError = await dispatchWorkflow('db-restore.yml', { backup_filename: filename });
    return dispatchError ?? NextResponse.json({ success: true, message: 'Restore workflow triggered' });
  } catch (error) {
    console.error('Failed to trigger restore:', error);
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
