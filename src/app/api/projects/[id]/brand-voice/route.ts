import { NextResponse } from 'next/server';
import { getVoiceStatus } from '@/lib/brand-voice';
import { getProjectById } from '@/lib/storage';
import { t } from '@/lib/i18n';

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!getProjectById(id)) return NextResponse.json({ error: t('Uygulama bulunamadı.') }, { status: 404 });
  return NextResponse.json(await getVoiceStatus(id));
}
