import { connection, NextResponse } from 'next/server';
import { getAiSettings, getAppSettings, updateAppSettings } from '@/lib/app-settings';

export async function GET() {
  await connection();
  const ai = getAiSettings();
  return NextResponse.json({
    lang: getAppSettings().lang ?? null,
    ai: ai ? { provider: ai.provider, model: ai.model ?? null, baseUrl: ai.baseUrl ?? null, key: ai.apiKey ? `••••${ai.apiKey.slice(-4)}` : null, fromEnv: !getAppSettings().ai } : null,
  });
}

export async function PUT(req: Request) {
  const body = await req.json().catch(() => ({}));

  if (body.lang === 'tr' || body.lang === 'en') updateAppSettings({ lang: body.lang });

  if (body.disconnectAi === true) updateAppSettings({ ai: undefined });

  return NextResponse.json({ success: true });
}
