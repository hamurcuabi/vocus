import { connection, NextResponse } from 'next/server';
import { checkPassword, createSession, getAiSettings, getAppSettings, hasPassword, SESSION_COOKIE, setPassword, updateAppSettings } from '@/lib/app-settings';
import { t } from '@/lib/i18n';

const MIN_PASSWORD = 8;

export async function GET() {
  await connection();
  const ai = getAiSettings();
  return NextResponse.json({
    lang: getAppSettings().lang ?? null,
    hasPassword: hasPassword(),
    ai: ai ? { provider: ai.provider, model: ai.model ?? null, baseUrl: ai.baseUrl ?? null, key: ai.apiKey ? `••••${ai.apiKey.slice(-4)}` : null, fromEnv: !getAppSettings().ai } : null,
  });
}

export async function PUT(req: Request) {
  const body = await req.json().catch(() => ({}));
  const fail = (error: string, status = 400) => NextResponse.json({ success: false, error }, { status });

  if (body.lang === 'tr' || body.lang === 'en') updateAppSettings({ lang: body.lang });

  if (body.disconnectAi === true) updateAppSettings({ ai: undefined });

  const res = NextResponse.json({ success: true });
  if (body.newPassword !== undefined) {
    if (hasPassword() && !checkPassword(String(body.currentPassword ?? ''))) return fail(t('Şu anki şifre yanlış.'), 403);
    if (body.newPassword !== null && (typeof body.newPassword !== 'string' || body.newPassword.length < MIN_PASSWORD)) {
      return fail(t('Şifre en az {0} karakter olmalı.', MIN_PASSWORD));
    }
    setPassword(body.newPassword);
    if (body.newPassword) {
      const session = createSession();
      res.cookies.set(SESSION_COOKIE, session.value, { httpOnly: true, sameSite: 'lax', path: '/', maxAge: session.maxAge });
    }
  }
  return res;
}
