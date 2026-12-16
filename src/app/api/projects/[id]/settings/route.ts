import { NextResponse } from 'next/server';
import { redactProject, keepMaskedSecrets } from '@/lib/secrets';
import { getProjectById, updateProject } from '@/lib/storage';
import { t } from '@/lib/i18n';

// Which app this is never changes after it is added: its reviews and reports belong to it.
const IDENTITY_FIELDS = ['id', 'name', 'description', 'icon', 'iosAppId', 'androidPackageName', 'createdAt'];
// The AI runs on our own key (GEMINI_API_KEY); customers neither see nor choose it.
const INTERNAL_FIELDS = ['aiProvider', 'aiApiKey', 'aiModel'];

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const project = getProjectById(id);
  if (!project) {
    return NextResponse.json({ error: t('Uygulama bulunamadı.') }, { status: 404 });
  }
  return NextResponse.json({ project: redactProject(project) });
}

export async function PUT(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const body = await req.json();

    const current = getProjectById(id);
    if (!current) return NextResponse.json({ error: t('Uygulama bulunamadı.') }, { status: 404 });
    const updates = { ...body };
    // The page sends only what it can edit; keep the rest, such as the time of the last fetch.
    if (updates.ingestion) updates.ingestion = { ...current.ingestion, ...updates.ingestion };
    for (const field of [...IDENTITY_FIELDS, ...INTERNAL_FIELDS]) delete updates[field];
    if (!current.icon?.startsWith('http')) {
      const { fetchAppIcon } = await import('@/lib/scraper');
      const icon = await fetchAppIcon(current.iosAppId, current.androidPackageName, current.country || 'tr');
      if (icon) updates.icon = icon;
    }

    const updated = updateProject(id, keepMaskedSecrets(current, updates));
    return NextResponse.json({ success: true, project: redactProject(updated) });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
