import { connection, NextResponse } from 'next/server';

/** Lets bin/instance.cjs see that this is the server it is looking for. Open without a password. */
export async function GET() {
  await connection();
  return NextResponse.json({ id: process.env.VOCUS_INSTANCE ?? null });
}
