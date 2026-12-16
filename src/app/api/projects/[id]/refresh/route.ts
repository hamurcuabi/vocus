import { NextResponse } from 'next/server';
import { t } from '@/lib/i18n';
import { getRefreshJob, refreshApp } from '@/lib/refresh-job';
import { getProjectById } from '@/lib/storage';

type Context = { params: Promise<{ id: string }> };

/** How far the background work is. */
export async function GET(_req: Request, { params }: Context) {
  const { id } = await params;
  return NextResponse.json({ job: getRefreshJob(id) });
}

/** Starts fetching and analyzing in the background and answers right away. */
export async function POST(req: Request, { params }: Context) {
  const { id } = await params;
  const project = getProjectById(id);
  if (!project) return NextResponse.json({ success: false, error: t('Uygulama bulunamadı.') }, { status: 404 });

  const { analyzeOnly } = await req.json().catch(() => ({}));
  if (!analyzeOnly && !project.iosAppId && !project.androidPackageName) {
    return NextResponse.json({ success: false, error: t('Bu örnek uygulamanın mağaza sayfası yok. Yorum çekmek için kendi uygulamanızı ekleyin.') }, { status: 400 });
  }
  void refreshApp(id, { analyzeOnly: !!analyzeOnly });
  return NextResponse.json({ success: true, job: getRefreshJob(id) });
}
