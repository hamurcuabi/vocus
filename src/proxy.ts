import { NextResponse, type NextRequest } from 'next/server';
import { hasPassword, isValidSession, SESSION_COOKIE } from '@/lib/app-settings';

const OPEN_PATHS = ['/login', '/api/app/login', '/api/app/health'];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Other websites open in the same browser must not be able to change anything here.
  if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method)) {
    const origin = request.headers.get('origin');
    if (origin && (!URL.canParse(origin) || new URL(origin).host !== request.headers.get('host'))) {
      return NextResponse.json({ success: false, error: 'Cross-site request refused.' }, { status: 403 });
    }
  }

  if (OPEN_PATHS.includes(pathname) || !hasPassword() || isValidSession(request.cookies.get(SESSION_COOKIE)?.value)) {
    return NextResponse.next();
  }
  if (pathname.startsWith('/api/')) return NextResponse.json({ success: false, error: 'Login required.' }, { status: 401 });
  return NextResponse.redirect(new URL('/login', request.url));
}

export const config = { matcher: ['/((?!_next/|icon.svg).*)'] };
