import { NextRequest, NextResponse } from 'next/server';
import { requireAdmin } from '@/lib/adminAuth';

const BACKUP_FILENAME = /^(db-backup|pre-restore)-\d{4}-\d{2}-\d{2}-\d{6}\.sql\.gz$/;

export async function POST(request: NextRequest) {
  const { searchParams } = new URL(request.url);
  const requestingUserId = searchParams.get('requestingUserId');
  const adminError = await requireAdmin(requestingUserId);
  if (adminError) return adminError;

  const githubToken = process.env.GITHUB_TOKEN;
  if (!githubToken) {
    return NextResponse.json({ error: 'GITHUB_TOKEN not configured' }, { status: 500 });
  }

  try {
    const body = await request.json();
    const { filename } = body;
    if (!filename || typeof filename !== 'string') {
      return NextResponse.json({ error: 'Filename is required' }, { status: 400 });
    }
    if (!BACKUP_FILENAME.test(filename)) {
      return NextResponse.json({ error: 'Not a database backup filename' }, { status: 400 });
    }

    const response = await fetch(
      'https://api.github.com/repos/Raemon/secularsolstice/actions/workflows/db-restore.yml/dispatches',
      {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${githubToken}`,
          'Accept': 'application/vnd.github.v3+json',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          ref: 'main',
          inputs: { backup_filename: filename },
        }),
      }
    );

    if (!response.ok) {
      const errorText = await response.text();
      console.error('GitHub API error:', response.status, errorText);
      return NextResponse.json({ error: `GitHub API error: ${response.status}` }, { status: response.status });
    }

    return NextResponse.json({ success: true, message: 'Restore workflow triggered' });
  } catch (error) {
    console.error('Failed to trigger restore:', error);
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
