import { NextResponse } from 'next/server';
import { connection } from 'next/server';
import { checkPassword, createSession, getAppSettings, getGeminiKey, hasPassword, SESSION_COOKIE, setPassword, updateAppSettings } from '@/lib/app-settings';
import { t } from '@/lib/i18n';

const MIN_PASSWORD = 8;

export async function GET() {
  await connection();
  const key = getGeminiKey();
  return NextResponse.json({
    lang: getAppSettings().lang ?? null,
    hasPassword: hasPassword(),
    geminiKey: key ? `••••${key.slice(-4)}` : null,
    keyFromEnv: !getAppSettings().geminiKey && !!key,
  });
}

/** null when Google accepts the key, otherwise what is wrong with it. */
async function keyProblem(key: string): Promise<string | null> {
  try {
    const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=1', {
      headers: { 'x-goog-api-key': key },
      signal: AbortSignal.timeout(10_000),
    });
    return res.ok || res.status === 429 || res.status >= 500 ? null : t('Google bu anahtarı kabul etmedi. Kopyaladığınız anahtarı kontrol edin.');
  } catch {
    return t('Google’a ulaşılamadı. İnternet bağlantınızı kontrol edin.');
  }
}

export async function PUT(req: Request) {
  const body = await req.json().catch(() => ({}));
  const fail = (error: string, status = 400) => NextResponse.json({ success: false, error }, { status });

  if (body.lang === 'tr' || body.lang === 'en') updateAppSettings({ lang: body.lang });

  if (typeof body.geminiKey === 'string') {
    const key = body.geminiKey.trim();
    if (key) {
      const problem = await keyProblem(key);
      if (problem) return fail(problem);
    }
    updateAppSettings({ geminiKey: key || undefined });
  }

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
