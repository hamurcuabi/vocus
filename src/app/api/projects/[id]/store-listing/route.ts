import { NextResponse } from 'next/server';
import { getStoreListing } from '@/lib/store-listing';

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const listing = await getStoreListing(id);
  if (!listing) return NextResponse.json({ error: 'Uygulama bulunamadı.' }, { status: 404 });
  return NextResponse.json({ listing });
}
