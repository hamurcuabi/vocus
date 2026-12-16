import { NextResponse } from 'next/server';
import { redactProject } from '@/lib/secrets';
import { getProjects, createProject } from '@/lib/storage';
import { fetchAppIcon } from '@/lib/scraper';
import { t } from '@/lib/i18n';

export async function GET() {
  const projects = getProjects();
  return NextResponse.json({ projects: projects.map(redactProject) });
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    if (!body.name || !body.id) {
      return NextResponse.json({ error: t('Uygulama seçilmedi.') }, { status: 400 });
    }

    const projects = getProjects();
    const duplicate = projects.find(
      (p) => (body.iosAppId && p.iosAppId === body.iosAppId) || (body.androidPackageName && p.androidPackageName === body.androidPackageName)
    );
    if (duplicate) {
      return NextResponse.json({ error: t('Bu uygulama zaten ekli: {0}', duplicate.name) }, { status: 409 });
    }
    // Two different apps can share a name; they must never share an id, because reviews are stored under it.
    const baseId = String(body.id).toLowerCase().replace(/[^a-z0-9_-]/g, '') || 'app';
    let projectId = baseId;
    for (let n = 2; projects.some((p) => p.id === projectId); n++) projectId = `${baseId}-${n}`;

    let icon = body.icon;
    if (!icon || icon.length <= 4) {
      const fetched = await fetchAppIcon(body.iosAppId, body.androidPackageName, body.country || 'tr');
      if (fetched) icon = fetched;
    }

    const project = createProject({
      id: projectId,
      name: body.name,
      description: body.description || '',
      icon: icon || '📱',
      iosAppId: body.iosAppId || '',
      androidPackageName: body.androidPackageName || '',
      country: body.country || 'tr',
      language: body.language || 'tr',
      aiProvider: body.aiProvider || 'gemini',
      aiApiKey: body.aiApiKey || '',
      aiModel: body.aiModel || 'gemini-2.5-flash',
      ingestion: {
        frequency: body.ingestion?.frequency || 'daily',
        defaultDateRangeDays: body.ingestion?.defaultDateRangeDays || 14,
        defaultFetchCount: body.ingestion?.defaultFetchCount || 30
      }
    });

    return NextResponse.json({ success: true, project: redactProject(project) });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
