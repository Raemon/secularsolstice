import { NextResponse } from 'next/server';
import { ListObjectsV2Command } from '@aws-sdk/client-s3';
import { getB2Client } from '@/lib/r2';

export type PublicBackupInfo = {
  filename: string;
  size: number;
  lastModified: Date;
  downloadUrl: string;
};

export async function GET() {
  try {
    const client = getB2Client('B2_PUBLIC_APPLICATION_KEY', 'Public B2');
    const bucketName = 'secularsolstice-public';
    const region = process.env.B2_REGION;
    
    const response = await client.send(new ListObjectsV2Command({
      Bucket: bucketName,
      Prefix: 'backups/',
    }));
    
    const backups: PublicBackupInfo[] = (response.Contents || [])
      .filter(obj => obj.Key && obj.Size !== undefined && obj.LastModified && obj.Key !== 'backups/')
      .map(obj => {
        const filename = obj.Key!.replace('backups/', '');
        return {
          filename,
          size: obj.Size!,
          lastModified: obj.LastModified!,
          downloadUrl: `https://s3.${region}.backblazeb2.com/${bucketName}/backups/${filename}`,
        };
      })
      .sort((a, b) => new Date(b.lastModified).getTime() - new Date(a.lastModified).getTime());
    
    return NextResponse.json({ backups });
  } catch (error) {
    console.error('Failed to list public backups:', error);
    const message = error instanceof Error ? error.message : 'Unknown error';
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
