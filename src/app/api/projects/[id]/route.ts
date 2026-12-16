import { NextResponse } from 'next/server';
import { deleteProject, getProjectById } from '@/lib/storage';
import { t } from '@/lib/i18n';

/** Removes an app together with everything stored for it. */
export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!getProjectById(id)) return NextResponse.json({ success: false, error: t('Uygulama bulunamadı.') }, { status: 404 });
  deleteProject(id);
  return NextResponse.json({ success: true });
}
