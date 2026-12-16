import { categoryLabel, urgencyLabel } from './review-labels';
import { AnalyzedReview, ProjectSettings } from './types';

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

  const headline = `${project.name}: ${criticalReviews.length} acil yorum`;
  const area = (r: AnalyzedReview) => r.dev_insight?.suspected_component || 'Belirsiz';
  const advice = (r: AnalyzedReview) => r.dev_insight?.recommended_action || 'Yorumu inceleyin';
  const author = (r: AnalyzedReview) => r.user_name || 'Adsız kullanıcı';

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
        'text': `> "${(r.original_text || r.summary).substring(0, 300)}"\n\n**Alan:** ${area(r)}\n**Öneri:** ${advice(r)}`
      })),
      'potentialAction': [
        {
          '@type': 'OpenUri',
          'name': 'VoCus’ta aç',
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
        description: `> "${(r.original_text || r.summary).substring(0, 250)}..."\n\n**Alan:** ${area(r)}\n**Öneri:** ${advice(r)}`,
        color: r.urgency_score === 5 ? 15158332 : 15844367, // Red or Amber
        fields: [
          { name: 'Aciliyet', value: urgencyLabel(r.urgency_score), inline: true },
          { name: 'Yazan', value: author(r), inline: true },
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
            text: `*${r.platform} v${r.app_version}* • ${'★'.repeat(r.rating)} • *Aciliyet: ${urgencyLabel(r.urgency_score)}*\n> "${r.original_text || r.summary}"\n*Alan:* ${area(r)} | *Öneri:* ${advice(r)}`
          }
        })),
        {
          type: 'context',
          elements: [
            {
              type: 'mrkdwn',
              text: `VoCus · ${new Date().toLocaleString('tr-TR')}`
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
