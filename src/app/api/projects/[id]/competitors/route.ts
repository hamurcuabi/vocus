import { NextResponse } from 'next/server';
import { analyzeCompetitors, parseCandidates, readCompetitors } from '@/lib/competitors';
import { getProjectById } from '@/lib/storage';
import { t } from '@/lib/i18n';

type Context = { params: Promise<{ id: string }> };

export async function GET(_req: Request, { params }: Context) {
  const { id } = await params;
  if (!getProjectById(id)) return NextResponse.json({ error: t('Uygulama bulunamadı.') }, { status: 404 });
  return NextResponse.json(readCompetitors(id));
}

export async function POST(req: Request, { params }: Context) {
  const { id } = await params;
  if (!getProjectById(id)) return NextResponse.json({ error: t('Uygulama bulunamadı.') }, { status: 404 });
  const body = await req.json().catch(() => ({}));
  const apps = parseCandidates(body.apps);
  if (apps.length === 0) return NextResponse.json({ error: t('En az bir uygulama seçin.') }, { status: 400 });
  try {
    return NextResponse.json(await analyzeCompetitors(id, apps));
  } catch (err) {
    console.error('[Competitors] Analysis failed:', err);
    const busy = (err as { status?: number })?.status === 503;
    const message = busy ? t('AI şu an çok yoğun. Bir iki dakika sonra yeniden deneyin.') : err instanceof Error && !('status' in err) && !(err instanceof SyntaxError) ? err.message : t('Karşılaştırma tamamlanamadı. Yeniden deneyin.');
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
