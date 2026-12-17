import { NextRequest, NextResponse } from 'next/server';
import { searchFoods } from '@/lib/nutrition';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const query = new URL(req.url).searchParams.get('q')?.trim() || '';
  if (query.length < 2) return NextResponse.json({ items: [] });
  try {
    const { items, degraded } = await searchFoods(query, 6);
    const notice = !items.length
      ? (degraded
        ? 'The public USDA demo key is at its hourly limit. Try rice, dal, roti, banana, egg, or chicken.'
        : 'No foods matched. Try a simpler name.')
      : degraded
        ? 'Live USDA search is cooling down, so these are published reference values.'
        : undefined;
    return NextResponse.json({ items, notice });
  } catch {
    return NextResponse.json({ error: 'The food library could not be reached. Try again in a moment.' }, { status: 502 });
  }
}
