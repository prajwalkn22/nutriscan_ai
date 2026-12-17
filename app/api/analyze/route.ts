import { NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';

export async function POST(req: NextRequest) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return NextResponse.json({ error: 'AI is not configured yet. Add OPENAI_API_KEY to .env.local to enable live photo analysis.' }, { status: 503 });
  }
  try {
    const body = await req.json();
    const image = body?.image as string | undefined;
    if (!image || !image.startsWith('data:image/')) return NextResponse.json({ error: 'Please upload a valid food image.' }, { status: 400 });

    const prompt = `You are a careful food-image nutrition estimation assistant. Inspect the meal photo and return ONLY valid JSON with this shape: {"mealName":"short meal title","items":[{"name":"food name","portion":"e.g. 1 medium bowl","grams":150,"calories":200,"protein":8,"carbs":30,"fat":5,"fiber":4,"confidence":0.8}]}. Identify each visible food separately. Estimate plausible edible portion sizes and approximate nutrition values per identified portion. Use numeric values. Do not claim exact measurement. If the food cannot be identified confidently, say so in the item name and use a conservative estimate. Do not infer hidden ingredients. Return an empty items array if no food is visible. Keep the total to 1-8 items.`;
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || 'gpt-4o-mini',
        temperature: 0.2,
        response_format: { type: 'json_object' },
        messages: [{ role: 'user', content: [{ type: 'text', text: prompt }, { type: 'image_url', image_url: { url: image, detail: 'high' } }] }]
      })
    });
    const payload = await response.json();
    if (!response.ok) return NextResponse.json({ error: payload?.error?.message || 'The AI service could not analyze this image.' }, { status: response.status });
    const content = payload?.choices?.[0]?.message?.content;
    if (!content) return NextResponse.json({ error: 'The AI returned an empty response. Please try another image.' }, { status: 502 });
    const parsed = JSON.parse(content);
    const items = Array.isArray(parsed.items) ? parsed.items.slice(0, 8).map((item: any, index: number) => ({
      id: `ai-${Date.now()}-${index}`,
      name: String(item.name || 'Unidentified food'),
      portion: String(item.portion || 'Estimated serving'),
      grams: Math.max(0, Number(item.grams) || 0),
      calories: Math.max(0, Number(item.calories) || 0),
      protein: Math.max(0, Number(item.protein) || 0),
      carbs: Math.max(0, Number(item.carbs) || 0),
      fat: Math.max(0, Number(item.fat) || 0),
      fiber: Math.max(0, Number(item.fiber) || 0),
      confidence: Math.min(1, Math.max(0, Number(item.confidence) || 0.5))
    })) : [];
    return NextResponse.json({ mealName: String(parsed.mealName || 'Your meal'), items });
  } catch {
    return NextResponse.json({ error: 'Something went wrong while analyzing the image. Please try again.' }, { status: 500 });
  }
}
