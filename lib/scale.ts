import type { Macros } from './types';

export function scale(per100: Macros, grams: number): Macros {
  const factor = Math.max(0, grams) / 100;
  const round = (n: number) => Math.round(n * factor * 10) / 10;
  return {
    calories: Math.round(per100.calories * factor),
    protein: round(per100.protein),
    carbs: round(per100.carbs),
    fat: round(per100.fat),
    fiber: round(per100.fiber),
  };
}

export function normalize(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
}

export function scoreName(query: string, name: string) {
  const q = normalize(query);
  const n = normalize(name);
  if (!q || !n) return 0;
  if (n === q) return 100;
  const qt = q.split(' ').filter((token) => token.length > 1);
  const nt = n.split(' ');
  if (!qt.length) return 0;
  let hits = 0;
  for (const token of qt) {
    if (nt.includes(token)) hits += 1;
    else if (nt.some((word) => word.startsWith(token) || token.startsWith(word))) hits += 0.65;
    else if (n.includes(token)) hits += 0.35;
  }
  let score = (hits / qt.length) * 78;
  if (n.startsWith(q)) score += 14;
  if (nt[0] === qt[0]) score += 8;
  if (nt.length > qt.length + 3) score -= (nt.length - qt.length - 1) * 3;
  return Math.max(0, Math.min(100, Math.round(score)));
}

export function fmt(n: number) {
  return Math.round(n).toLocaleString('en-IN');
}
