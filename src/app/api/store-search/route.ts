import { NextResponse } from 'next/server';
import { STORE_COUNTRIES } from '@/lib/store-countries';
import { searchStoreApps } from '@/lib/store-search';

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const q = (searchParams.get('q') || '').trim();
  const country = searchParams.get('country') || 'tr';
  if (!(country in STORE_COUNTRIES)) return NextResponse.json({ error: 'Unknown country' }, { status: 400 });
  if (q.length < 2) return NextResponse.json({ ios: [], android: [] });
  const results = await searchStoreApps(q, country);
  return NextResponse.json(results);
}
