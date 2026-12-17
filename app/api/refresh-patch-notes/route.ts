import { NextRequest, NextResponse } from 'next/server';
import { revalidatePath, revalidateTag } from 'next/cache';
import { refreshPatchNotes } from '@/lib/patchNotes';

const AUTH_TOKEN = process.env.CRON_SECRET;

export async function POST(request: NextRequest) {
  const authHeader = request.headers.get('authorization');
  const token = authHeader?.replace('Bearer ', '');
  
  if (!AUTH_TOKEN || token !== AUTH_TOKEN) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const result = await refreshPatchNotes();
    revalidateTag('patch-notes', { expire: 0 });
    revalidatePath('/patch-notes');
    return NextResponse.json(result);
  } catch (err) {
    console.error('[API] Refresh patch notes error:', err);
    return NextResponse.json({ error: 'Failed to refresh' }, { status: 500 });
  }
}
