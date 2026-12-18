import { NextRequest, NextResponse } from 'next/server';
import { updateProgramVideoUrl } from '@/lib/programsRepository';
import { blobTokenError, getProgramBlobPrefix, putPublicBlob } from '@/lib/blobUtils';
import { authorizeProgramWrite } from '@/lib/programAuth';
import { anonymousCallerName } from '@/lib/assistant/aiIdentity';

export async function POST(request: NextRequest, {params}: {params: Promise<{id: string}>}) {
  try {
    const {id: programId} = await params;
    const auth = await authorizeProgramWrite(request, programId);
    if (auth.error) return auth.error;
    const formData = await request.formData();
    const videoFile = formData.get('video') as File;

    if (!videoFile) {
      return NextResponse.json({error: 'No video file provided'}, {status: 400});
    }

    const tokenError = blobTokenError();
    if (tokenError) return tokenError;

    const username = auth.user ? auth.user.username : await anonymousCallerName(request);
    const prefix = await getProgramBlobPrefix(programId);
    const videoUrl = await putPublicBlob(`${prefix}/video-${Date.now()}.${videoFile.name.split('.').pop()}`, videoFile);
    const updatedProgram = await updateProgramVideoUrl(programId, videoUrl, username);
    return NextResponse.json({success: true, videoUrl, program: updatedProgram});
  } catch (error) {
    console.error('Error uploading video:', error);
    return NextResponse.json({error: 'Failed to upload video'}, {status: 500});
  }
}
