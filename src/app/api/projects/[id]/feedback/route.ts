import { after, NextResponse } from 'next/server';
import { getBrandVoice } from '@/lib/brand-voice';
import { getProjectById, recordProjectFeedback, readProjectFeedbackLogs } from '@/lib/storage';
import { t } from '@/lib/i18n';

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const project = getProjectById(id);
    if (!project) {
      return NextResponse.json({ error: t('Uygulama bulunamadı.') }, { status: 404 });
    }

    const logs = readProjectFeedbackLogs(id);
    return NextResponse.json({ success: true, count: logs.length, logs });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const project = getProjectById(id);
    if (!project) {
      return NextResponse.json({ error: t('Uygulama bulunamadı.') }, { status: 404 });
    }

    const body = await req.json();
    const { feedback_type, review_id, original_value, corrected_value, user_review_text, user_rating } = body;

    if (!feedback_type || !review_id) {
      return NextResponse.json({ error: t('Eksik bilgi gönderildi.') }, { status: 400 });
    }

    const savedLog = recordProjectFeedback({
      projectId: id,
      review_id,
      feedback_type,
      original_value,
      corrected_value,
      user_review_text,
      user_rating
    });

    if (feedback_type === 'REPLY_EDITED_BY_HUMAN' || feedback_type === 'REPLY_APPROVED') after(() => getBrandVoice(id));

    return NextResponse.json({ success: true, log: savedLog });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
