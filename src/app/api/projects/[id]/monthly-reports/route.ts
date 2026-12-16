import { NextRequest, NextResponse } from 'next/server';
import { readProjectReviews } from '@/lib/storage';
import {
  getAvailableMonths,
  getOrGenerateMonthlyReport,
  parseReportPlatform,
  defaultReportPlatform
} from '@/lib/monthly-reports';
import { t } from '@/lib/i18n';

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const { searchParams } = new URL(request.url);
    const month = searchParams.get('month') || undefined;
    const reviews = readProjectReviews(id);
    const requested = searchParams.get('platform');
    const platform = requested === 'auto' ? defaultReportPlatform(reviews, month) : parseReportPlatform(requested);
    const availableMonths = getAvailableMonths(reviews);
    const report = await getOrGenerateMonthlyReport(id, month, false, platform);

    return NextResponse.json({
      success: true,
      report,
      availableMonths
    });
  } catch (error: any) {
    console.error('[API Monthly Reports GET] Error:', error);
    return NextResponse.json(
      { success: false, error: error.message || t('Aylık rapor yüklenemedi') },
      { status: 500 }
    );
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const body = await request.json().catch(() => ({}));
    const month = body.month || undefined;
    const forceRegenerate = body.regenerate !== false;
    const reviews = readProjectReviews(id);
    const platform = body.platform === 'auto' ? defaultReportPlatform(reviews, month) : parseReportPlatform(body.platform);

    const report = await getOrGenerateMonthlyReport(id, month, forceRegenerate, platform);
    const availableMonths = getAvailableMonths(reviews);

    return NextResponse.json({
      success: true,
      report,
      availableMonths,
      message: t('{0} dönemi için aylık rapor başarıyla güncellendi.', report.monthLabel)
    });
  } catch (error: any) {
    console.error('[API Monthly Reports POST] Error:', error);
    return NextResponse.json(
      { success: false, error: error.message || t('Aylık rapor üretilemedi') },
      { status: 500 }
    );
  }
}
