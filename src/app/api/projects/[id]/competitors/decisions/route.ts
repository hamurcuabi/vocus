import { NextResponse } from 'next/server';
import { decideFeature, removeDecision, updateDecision, type CompetitorState, type FeatureDecision } from '@/lib/competitors';
import { getProjectById } from '@/lib/storage';
import { t } from '@/lib/i18n';

type Context = { params: Promise<{ id: string }> };

const MAX_NOTE = 2000;
const isStatus = (v: unknown): v is FeatureDecision['status'] => v === 'idea' || v === 'have';
const reply = (state: CompetitorState | null) => (state ? NextResponse.json(state) : NextResponse.json({ error: t('Kayıt bulunamadı. Sayfayı yenileyin.') }, { status: 404 }));

async function read(req: Request, { params }: Context) {
  const { id } = await params;
  return { id: getProjectById(id) ? id : null, body: await req.json().catch(() => ({})) };
}

export async function POST(req: Request, context: Context) {
  const { id, body } = await read(req, context);
  if (!id || typeof body.featureId !== 'string' || !isStatus(body.status)) return reply(null);
  return reply(decideFeature(id, body.featureId, body.status));
}

export async function PATCH(req: Request, context: Context) {
  const { id, body } = await read(req, context);
  if (!id || typeof body.decisionId !== 'string') return reply(null);
  return reply(
    updateDecision(id, body.decisionId, {
      ...(isStatus(body.status) && { status: body.status }),
      ...(typeof body.note === 'string' && { note: body.note.slice(0, MAX_NOTE) }),
    }),
  );
}

export async function DELETE(req: Request, context: Context) {
  const { id, body } = await read(req, context);
  if (!id || typeof body.decisionId !== 'string') return reply(null);
  return reply(removeDecision(id, body.decisionId));
}
