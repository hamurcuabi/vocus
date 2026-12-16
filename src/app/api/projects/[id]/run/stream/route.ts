import { getProjectById, keepReviewHistory, readProjectReviews, saveProjectReviews } from '@/lib/storage';
import { runScraper } from '@/lib/scraper';
import { analyzeReviewsBatch } from '@/lib/ai-client';

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const project = getProjectById(id);
  if (!project) {
    return new Response(JSON.stringify({ error: 'Uygulama bulunamadı.' }), {
      status: 404,
      headers: { 'Content-Type': 'application/json' }
    });
  }

  const body = await req.json().catch(() => ({}));
  const count = body.count || project.ingestion.defaultFetchCount || 30;

  let startDate = body.startDate;
  let endDate = body.endDate;
  if (!startDate && project.ingestion?.defaultDateRangeDays) {
    const past = new Date();
    past.setDate(past.getDate() - project.ingestion.defaultDateRangeDays);
    startDate = past.toISOString().split('T')[0];
  }

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const sendEvent = (event: {
        step: number;
        totalSteps: number;
        phase: string;
        message: string;
        progress: number;
        details?: any;
      }) => {
        controller.enqueue(encoder.encode(`data: ${JSON.stringify(event)}\n\n`));
      };

      try {
        // Step 1: Connect to Stores
        sendEvent({
          step: 1,
          totalSteps: 5,
          phase: 'CONNECTING',
          message: `Apple App Store ve Google Play Store uç noktalarına bağlanılıyor...`,
          progress: 15,
          details: {
            iosAppId: project.iosAppId,
            androidPackageName: project.androidPackageName,
            country: project.country
          }
        });

        // Step 2: Ingest Reviews
        sendEvent({
          step: 2,
          totalSteps: 5,
          phase: 'SCRAPING',
          message: `Mobil mağazalardan son kullanıcı yorumları taranıyor ve çekiliyor...`,
          progress: 35
        });

        const raw = await runScraper({
          iosAppId: project.iosAppId,
          androidPackageName: project.androidPackageName,
          count,
          country: project.country,
          lang: project.language,
          startDate,
          endDate
        });

        if (raw.length === 0) {
          sendEvent({
            step: 2,
            totalSteps: 5,
            phase: 'EMPTY',
            message: `Belirtilen tarih aralığında ve parametrelerde yeni yorum bulunamadı.`,
            progress: 100
          });
          controller.close();
          return;
        }

        const iosCount = raw.filter(r => r.platform === 'iOS').length;
        const androidCount = raw.filter(r => r.platform === 'Android').length;

        // Step 3: AI Inference & Categorization
        sendEvent({
          step: 3,
          totalSteps: 5,
          phase: 'ANALYZING',
          message: `${raw.length} adet yorum ${project.aiProvider.toUpperCase()} Yapay Zeka Modeline aktarılıyor...`,
          progress: 60,
          details: {
            totalRaw: raw.length,
            iosCount,
            androidCount,
            provider: project.aiProvider,
            model: project.aiModel || 'default'
          }
        });

        const analyzed = await analyzeReviewsBatch(raw, {
          provider: project.aiProvider,
          model: project.aiModel,
          apiKey: project.aiApiKey
        });

        // Step 4: Delta Detection & Sync
        sendEvent({
          step: 4,
          totalSteps: 5,
          phase: 'SYNCING',
          message: `Değişen kullanıcı yorumları (Edits) ve yaşam döngüsü veritabanıyla senkronize ediliyor...`,
          progress: 80
        });

        const existing = readProjectReviews(id);
        const existingMap = new Map(existing.map(r => [r.review_id, r]));

        const merged: import('@/lib/types').AnalyzedReview[] = analyzed.map(r => {
          const prev = existingMap.get(r.review_id);
          if (!prev) {
            return {
              ...r,
              projectId: id,
              status: 'OPEN' as const
            };
          }

          const textChanged = prev.original_text && r.original_text && prev.original_text.trim() !== r.original_text.trim();
          const ratingChanged = prev.rating !== undefined && r.rating !== undefined && prev.rating !== r.rating;

          let isEdited = prev.is_edited || false;
          const history = [...(prev.edit_history || [])];

          if (textChanged || ratingChanged) {
            isEdited = true;
            history.unshift({
              previous_text: prev.original_text || prev.summary,
              previous_rating: prev.rating,
              edited_at: new Date().toISOString(),
              rating_delta: r.rating - prev.rating
            });
          }

          return {
            ...r,
            projectId: id,
            status: (prev.status || 'OPEN') as import('@/lib/types').ReviewStatus,
            is_edited: isEdited,
            edit_history: history
          };
        });

        // Webhook Alerts (Slack / Discord / Teams)
        let webhookSent = false;
        if (project.webhook?.enabled && project.webhook.url) {
          try {
            const { sendWebhookAlert } = await import('@/lib/webhook');
            const alertRes = await sendWebhookAlert(merged, project);
            webhookSent = alertRes.success && alertRes.sentCount > 0;
          } catch (webhookErr) {
            console.error('[Project Pipeline Stream] Webhook dispatch error:', webhookErr);
          }
        }

        saveProjectReviews(id, keepReviewHistory(merged, existing));

        // Step 5: Completed
        const criticalCount = merged.filter(m => m.urgency_score >= 4).length;
        sendEvent({
          step: 5,
          totalSteps: 5,
          phase: 'DONE',
          message: `Tamamlandı! ${merged.length} yorum başarıyla analiz edildi ve panoya aktarıldı.`,
          progress: 100,
          details: {
            total: merged.length,
            criticalCount,
            webhookSent
          }
        });

        controller.close();
      } catch (err: any) {
        console.error('[Pipeline Stream Error]:', err);
        sendEvent({
          step: 5,
          totalSteps: 5,
          phase: 'ERROR',
          message: `Hata oluştu: ${err.message || 'Bilinmeyen hata'}`,
          progress: 100
        });
        controller.close();
      }
    }
  });

  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      'Connection': 'keep-alive'
    }
  });
}
