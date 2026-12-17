import { NextResponse, type NextRequest } from 'next/server';

export function proxy(request: NextRequest) {
  // Other websites open in the same browser must not be able to change anything here.
  if (!['GET', 'HEAD', 'OPTIONS'].includes(request.method)) {
    const origin = request.headers.get('origin');
    if (origin && (!URL.canParse(origin) || new URL(origin).host !== request.headers.get('host'))) {
      return NextResponse.json({ success: false, error: 'Cross-site request refused.' }, { status: 403 });
    }
  }

  return NextResponse.next();
}

export const config = { matcher: ['/((?!_next/|icon.svg).*)'] };
