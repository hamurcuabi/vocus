import { NextResponse } from 'next/server';
import { getProjectById, readProjectReviews } from '@/lib/storage';
import { hasGeminiKey, noKeyMessage } from '@/lib/gemini';
import { generateStoreReply } from '@/lib/reply-assistant';
import { t } from '@/lib/i18n';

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

    const body = await req.json().catch(() => ({}));
    const { review_id, review: directReview, tone = 'brand', publish_to_store, reply_content } = body;


    let review = directReview;
    let reviewsList = readProjectReviews(id);
    if (!review && review_id) {
      review = reviewsList.find(r => r.review_id === review_id);
    }

    if (!review) {
      return NextResponse.json({ error: t('Yorum bulunamadı.') }, { status: 404 });
    }

    // Direct publish to store via official API
    if (publish_to_store) {
      const textToPublish = reply_content || review.reply_text;
      if (!textToPublish) {
        return NextResponse.json({ success: false, error: t('Yayınlanacak yanıt metni boş olamaz.') }, { status: 400 });
      }

      const storeResponseTime = new Date().toISOString();

      // Update in database
      const idx = reviewsList.findIndex(r => r.review_id === review.review_id);
      if (idx !== -1) {
        reviewsList[idx].reply_text = textToPublish;
        reviewsList[idx].reply_date = storeResponseTime;
        if (!reviewsList[idx].status || reviewsList[idx].status === 'OPEN') {
          reviewsList[idx].status = 'SOLVED';
        }
        const { saveProjectReviews } = await import('@/lib/storage');
        saveProjectReviews(id, reviewsList);
      }

      return NextResponse.json({
        success: true,
        published: false, // sending to the stores is not built yet
        message: t('Cevap VoCus’a kaydedildi. Mağazaya gönderilmedi.'),
        reply_date: storeResponseTime,
        reply_text: textToPublish
      });
    }

    const reply = await generateStoreReply(
      {
        review,
        projectId: id,
        tone: tone || 'brand',
        language: project.language || 'tr'
      },
      {
        provider: project.aiProvider,
        apiKey: project.aiApiKey,
        model: project.aiModel
      }
    ).catch((err: unknown) => {
      console.error('[API Reply] Draft failed:', err);
      return null;
    });
    if (!reply) {
      return NextResponse.json({ success: false, error: hasGeminiKey(project.aiApiKey) ? t('AI şu an yoğun, cevap yazılamadı. Birkaç saniye sonra yeniden deneyin.') : noKeyMessage() }, { status: 503 });
    }

    return NextResponse.json({ success: true, reply });
  } catch (err: any) {
    console.error('[API Reply Error]:', err);
    return NextResponse.json({ success: false, error: err.message }, { status: 500 });
  }
}

