import { NextResponse } from 'next/server';
import { deleteLabEntry, readLabHistory } from '@/lib/lab-history';
import { errorMessage } from '@/lib/utils';
import { t } from '@/lib/i18n';

type Context = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Context) {
  const { id } = await params;
  try {
    return NextResponse.json({ success: true, ...readLabHistory(id) });
  } catch (err) {
    console.error('[Lab history] Read failed:', err);
    return NextResponse.json({ success: false, error: errorMessage(err) }, { status: 500 });
  }
}

export async function DELETE(req: Request, { params }: Context) {
  const { id } = await params;
  const { entryId } = await req.json().catch(() => ({}));
  if (typeof entryId !== 'string') return NextResponse.json({ success: false, error: t('Kayıt belirtilmedi.') }, { status: 400 });
  if (!deleteLabEntry(id, entryId)) return NextResponse.json({ success: false, error: t('Kayıt bulunamadı.') }, { status: 404 });
  return NextResponse.json({ success: true });
}
