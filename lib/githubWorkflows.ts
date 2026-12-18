import { NextResponse } from 'next/server';

export const githubTokenError = (): NextResponse | null =>
  process.env.GITHUB_TOKEN ? null : NextResponse.json({ error: 'GITHUB_TOKEN not configured' }, { status: 500 });

/** Call githubTokenError first. Returns an error response, or null once the workflow run is queued. */
export const dispatchWorkflow = async (workflow: string, inputs?: Record<string, string>): Promise<NextResponse | null> => {
  const response = await fetch(`https://api.github.com/repos/Raemon/secularsolstice/actions/workflows/${workflow}/dispatches`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${process.env.GITHUB_TOKEN}`,
      'Accept': 'application/vnd.github.v3+json',
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(inputs ? { ref: 'main', inputs } : { ref: 'main' }),
  });
  if (!response.ok) {
    const errorText = await response.text();
    console.error('GitHub API error:', response.status, errorText);
    return NextResponse.json({ error: `GitHub API error: ${response.status}` }, { status: response.status });
  }
  return null;
};
