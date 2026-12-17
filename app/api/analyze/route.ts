import { NextRequest, NextResponse } from 'next/server';
import { searchFoods } from '@/lib/nutrition';
import { scale } from '@/lib/scale';
import type { FoodItem } from '@/lib/types';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Guess = { name?: string; query?: string; confidence?: number };

function cleanGuesses(value: unknown): Guess[] {
  if (!Array.isArray(value)) return [];
  return value.slice(0, 4).flatMap((guess) => {
    if (!guess || typeof guess !== 'object') return [];
    const row = guess as Guess;
    const query = String(row.query || row.name || '').trim();
    if (query.length < 2) return [];
    return [{
      name: String(row.name || query),
      query,
      confidence: Math.min(1, Math.max(0, Number(row.confidence) || 0)),
    }];
  });
}

async function lookup(query: string, confidence?: number) {
  const { items } = await searchFoods(query, 1);
  const item = items[0];
  if (!item) return null;
  return { ...item, id: `${item.id}-${Math.random().toString(36).slice(2, 7)}`, confidence } satisfies FoodItem;
}

async function nameWithVision(image: string, apiKey: string) {
  const prompt = 'You name foods in a meal photo. Return ONLY JSON: {"mealName":"short title","items":[{"name":"generic searchable food","grams":150}]}. Use 1 to 6 visible foods. Grams are estimated edible portions. Do not invent nutrition numbers.';
  const response = await fetch('https://api.openai.com/v1/chat/completions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(25000),
    body: JSON.stringify({
      model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
      temperature: 0.2,
      response_format: { type: 'json_object' },
      messages: [{ role: 'user', content: [{ type: 'text', text: prompt }, { type: 'image_url', image_url: { url: image, detail: 'low' } }] }],
    }),
  });
  const payload = await response.json();
  if (!response.ok) throw new Error(payload?.error?.message || 'Vision naming failed');
  const parsed = JSON.parse(payload?.choices?.[0]?.message?.content || '{}') as { mealName?: string; items?: { name?: string; grams?: number }[] };
  const items: FoodItem[] = [];
  const unmatched: string[] = [];
  for (const row of (parsed.items || []).slice(0, 6)) {
    const name = String(row.name || '').trim();
    if (!name) continue;
    const found = await lookup(name);
    if (!found) { unmatched.push(name); continue; }
    const grams = Math.max(0, Number(row.grams) || found.grams);
    items.push(found.per100 ? { ...found, grams, portion: `${Math.round(grams)} g`, ...scale(found.per100, grams) } : found);
  }
  return { mealName: String(parsed.mealName || 'Your meal'), items, unmatched };
}

export async function GET() {
  return NextResponse.json({
    vision: Boolean(process.env.OPENAI_API_KEY),
    nutrition: ['usda-fooddata-central', 'open-food-facts'],
    visionModel: 'mobilenet-v2',
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const image = typeof body?.image === 'string' ? body.image : '';
    const guesses = cleanGuesses(body?.guesses);
    const apiKey = process.env.OPENAI_API_KEY;

    if (image && apiKey) {
      if (!image.startsWith('data:image/')) return NextResponse.json({ error: 'Please upload a valid food image.' }, { status: 400 });
      try {
        const named = await nameWithVision(image, apiKey);
        if (named.items.length) {
          return NextResponse.json({ ...named, engine: 'openai+usda' });
        }
      } catch {
        if (!guesses.length) return NextResponse.json({ error: 'The vision service could not name this plate. Search the food instead.' }, { status: 502 });
      }
    }

    if (!guesses.length) {
      return NextResponse.json({ error: 'No food was identified. Search the food name to load calories.' }, { status: 400 });
    }

    const items: FoodItem[] = [];
    const unmatched: string[] = [];
    const seen = new Set<string>();
    for (const guess of guesses) {
      const found = await lookup(guess.query || guess.name || '', guess.confidence);
      if (!found) { unmatched.push(guess.name || guess.query || 'food'); continue; }
      const slug = found.name.toLowerCase();
      if (seen.has(slug)) continue;
      seen.add(slug);
      items.push(found);
    }

    if (!items.length) {
      return NextResponse.json({
        error: `Saw ${unmatched.join(', ')}, but no nutrition record was available. Search the name or enter calories.`,
        unmatched,
      }, { status: 422 });
    }

    const mealName = items.length === 1 ? items[0].name : items.slice(0, 2).map((item) => item.name.split(',')[0]).join(' & ');
    return NextResponse.json({ mealName, items, unmatched, engine: 'mobilenet+usda' });
  } catch {
    return NextResponse.json({ error: 'Something went wrong while reading this plate. Please try again.' }, { status: 500 });
  }
}
