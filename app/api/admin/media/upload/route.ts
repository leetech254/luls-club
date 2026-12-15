import { handleUpload, type HandleUploadBody } from '@vercel/blob/client';
import { NextResponse } from 'next/server';
import { requireWorkspacePermission } from '@/lib/auth';
import { mediaAllowedContentTypes, mediaMaxBytes } from '@/lib/media';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  if (!(await requireWorkspacePermission('content'))) return NextResponse.json({ error: 'Administrator authentication required.' }, { status: 401 });
  if (!process.env.BLOB_READ_WRITE_TOKEN) return NextResponse.json({ error: 'Media uploads are not configured. Add BLOB_READ_WRITE_TOKEN in Vercel.' }, { status: 503 });
  try {
    const body = await request.json() as HandleUploadBody;
    const result = await handleUpload({
      token: process.env.BLOB_READ_WRITE_TOKEN,
      request,
      body,
      onBeforeGenerateToken: async (pathname, clientPayload) => {
        if (!pathname.startsWith('luls-content/')) throw new Error('Invalid media upload path.');
        return {
          allowedContentTypes: mediaAllowedContentTypes,
          maximumSizeInBytes: mediaMaxBytes,
          addRandomSuffix: true,
          validUntil: Date.now() + 15 * 60 * 1000,
          tokenPayload: clientPayload,
        };
      },
    });
    return NextResponse.json(result);
  } catch (error) {
    return NextResponse.json({ error: error instanceof Error ? error.message : 'Unable to prepare media upload.' }, { status: 400 });
  }
}
