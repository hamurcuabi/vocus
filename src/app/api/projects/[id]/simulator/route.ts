import { NextRequest, NextResponse } from 'next/server';
import { saveSimulation } from '@/lib/lab-history';
import { runFocusGroupSimulation } from '@/lib/simulation-engine';
import { t } from '@/lib/i18n';

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json().catch(() => ({}));
    const { proposalTitle, proposalDetails, selectedPersonaIds, ideaText, assumptions } = body;

    if (!proposalTitle || !proposalDetails) {
      return NextResponse.json(
        { success: false, error: t('Öneri başlığı ve detayları zorunludur.') },
        { status: 400 }
      );
    }

    const report = await runFocusGroupSimulation(
      id,
      proposalTitle,
      proposalDetails,
      selectedPersonaIds
    );

    // A failed save must not cost the user the result they just waited for.
    let saved = false;
    try {
      saveSimulation(id, {
        ideaText: typeof ideaText === 'string' ? ideaText : proposalDetails,
        assumptions: Array.isArray(assumptions) ? assumptions : [],
        report
      });
      saved = true;
    } catch (saveErr) {
      console.error('[API Simulator POST] Could not save to history:', saveErr);
    }

    return NextResponse.json({
      success: true,
      report,
      saved
    });
  } catch (error: any) {
    console.error('[API Simulator POST] Error:', error);
    return NextResponse.json(
      { success: false, error: error.message || t('Simülasyon çalıştırılamadı') },
      { status: 500 }
    );
  }
}
