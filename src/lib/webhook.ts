import { categoryLabel, urgencyLabel } from './review-labels';
import { AnalyzedReview, ProjectSettings } from './types';
import { locale, t } from './i18n';

export async function sendWebhookAlert(
  reviews: AnalyzedReview[],
  project: ProjectSettings
): Promise<{ success: boolean; sentCount: number }> {
  if (!project.webhook?.enabled || !project.webhook.url) {
    return { success: false, sentCount: 0 };
  }

  const minUrgency = project.webhook.minUrgency || 4;
  const criticalReviews = reviews.filter(r => (r.urgency_score || 0) >= minUrgency);

  if (criticalReviews.length === 0) {
    return { success: true, sentCount: 0 };
  }

  const webhookUrl = project.webhook.url;
  const isDiscord = webhookUrl.includes('discord.com');
  const isSlack = webhookUrl.includes('slack.com') || webhookUrl.includes('hooks.slack');
  const isTeams = webhookUrl.includes('office.com') || webhookUrl.includes('webhook.office') || webhookUrl.includes('logic.azure.com') || webhookUrl.includes('microsoft.com');

  const topReviews = criticalReviews.slice(0, 5); // limit payload size

  const headline = t('{0}: {1} acil yorum', project.name, criticalReviews.length);
  const area = (r: AnalyzedReview) => r.dev_insight?.suspected_component || t('Belirsiz');
  const advice = (r: AnalyzedReview) => r.dev_insight?.recommended_action || t('Yorumu inceleyin');
  const author = (r: AnalyzedReview) => r.user_name || t('Adsız kullanıcı');

  let payload: any;

  if (isTeams) {
    // Microsoft Teams MessageCard / AdaptiveCard format
    payload = {
      '@type': 'MessageCard',
      '@context': 'http://schema.org/extensions',
      'themeColor': criticalReviews.some(r => r.urgency_score === 5) ? 'D9383A' : 'F59E0B',
      'summary': headline,
      'title': `🚨 ${headline}`,
      'sections': topReviews.map(r => ({
        'activityTitle': `**${r.platform} v${r.app_version}** • ${'★'.repeat(r.rating)} (${categoryLabel(r.primary_category)})`,
        'activitySubtitle': `${author(r)} · Aciliyet: ${urgencyLabel(r.urgency_score)}`,
        'text': t('> "{0}"\n\n**Alan:** {1}\n**Öneri:** {2}', (r.original_text || r.summary).substring(0, 300), area(r), advice(r))
      })),
      'potentialAction': [
        {
          '@type': 'OpenUri',
          'name': t('VoCus’ta aç'),
          'targets': [
            { 'os': 'default', 'uri': `http://localhost:${process.env.PORT || 3000}/projects/${project.id}` }
          ]
        }
      ]
    };
  } else if (isDiscord) {
    payload = {
      content: `🚨 **${headline}**`,
      embeds: topReviews.map(r => ({
        title: `[${r.platform}] v${r.app_version} - ${'★'.repeat(r.rating)} (${categoryLabel(r.primary_category)})`,
        description: t('> "{0}..."\n\n**Alan:** {1}\n**Öneri:** {2}', (r.original_text || r.summary).substring(0, 250), area(r), advice(r)),
        color: r.urgency_score === 5 ? 15158332 : 15844367, // Red or Amber
        fields: [
          { name: t('Aciliyet'), value: urgencyLabel(r.urgency_score), inline: true },
          { name: t('Yazan'), value: author(r), inline: true },
        ],
        footer: { text: `VoCus · ${project.name}` }
      }))
    };
  } else {
    // Slack or Universal Webhook format
    payload = {
      text: `🚨 *${headline}*`,
      blocks: [
        {
          type: 'header',
          text: {
            type: 'plain_text',
            text: `🚨 ${headline}`,
            emoji: true
          }
        },
        ...topReviews.map(r => ({
          type: 'section',
          text: {
            type: 'mrkdwn',
            text: t('*{0} v{1}* • {2} • *Aciliyet: {3}*\n> "{4}"\n*Alan:* {5} | *Öneri:* {6}', r.platform, r.app_version, '★'.repeat(r.rating), urgencyLabel(r.urgency_score), r.original_text || r.summary, area(r), advice(r))
          }
        })),
        {
          type: 'context',
          elements: [
            {
              type: 'mrkdwn',
              text: `VoCus · ${new Date().toLocaleString(locale())}`
            }
          ]
        }
      ]
    };
  }

  try {
    const res = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    });

    if (!res.ok) {
      const errTxt = await res.text();
      console.error(`[Webhook] Failed to send alert: ${res.status} - ${errTxt}`);
      return { success: false, sentCount: 0 };
    }

    console.log(`[Webhook] Successfully dispatched alert for ${criticalReviews.length} reviews to ${project.name}`);
    return { success: true, sentCount: criticalReviews.length };
  } catch (err: any) {
    console.error(`[Webhook] Network error sending alert:`, err.message);
    return { success: false, sentCount: 0 };
  }
}
