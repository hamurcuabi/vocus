import { NextResponse } from 'next/server';
import { checkPassword, createSession, SESSION_COOKIE } from '@/lib/app-settings';
import { t } from '@/lib/i18n';

const MAX_TRIES = 5;
const LOCK_MS = 60_000;
let failures = 0;
let lockedUntil = 0;

export async function POST(req: Request) {
  if (Date.now() < lockedUntil) {
    return NextResponse.json({ success: false, error: t('Çok fazla yanlış deneme oldu. Bir dakika sonra yeniden deneyin.') }, { status: 429 });
  }
  const { password } = await req.json().catch(() => ({}));
  if (typeof password !== 'string' || !checkPassword(password)) {
    if (++failures >= MAX_TRIES) {
      failures = 0;
      lockedUntil = Date.now() + LOCK_MS;
    }
    return NextResponse.json({ success: false, error: t('Şifre yanlış.') }, { status: 401 });
  }
  failures = 0;
  const session = createSession();
  const res = NextResponse.json({ success: true });
  res.cookies.set(SESSION_COOKIE, session.value, { httpOnly: true, sameSite: 'lax', path: '/', maxAge: session.maxAge });
  return res;
}

/** Signs this browser out. */
export async function DELETE() {
  const res = NextResponse.json({ success: true });
  res.cookies.delete(SESSION_COOKIE);
  return res;
}
