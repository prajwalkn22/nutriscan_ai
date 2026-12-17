import { rankCatalog, toFoodItem, type ReferenceFood } from './catalog';
import { scale, scoreName } from './scale';
import type { FoodItem, Macros } from './types';

type UsdaNutrient = { nutrientId?: number; nutrientName?: string; value?: number; unitName?: string };
type UsdaFood = { fdcId: number; description: string; dataType?: string; foodNutrients?: UsdaNutrient[] };
type OffProduct = { product_name?: string; nutriments?: Record<string, number | string> };

type Hit = { item: FoodItem; score: number };

const cache = new Map<string, { at: number; foods: UsdaFood[] }>();
let usdaPausedUntil = 0;

function key() {
  return process.env.USDA_API_KEY || 'DEMO_KEY';
}

function macrosOf(food: UsdaFood): Macros | null {
  const nuts = food.foodNutrients || [];
  const pick = (ids: number[], namePart: string, unit: string) => {
    const byId = nuts.find((nutrient) => ids.includes(Number(nutrient.nutrientId)) && nutrient.value != null);
    if (byId) return Number(byId.value);
    const byName = nuts.find((nutrient) => (nutrient.nutrientName || '').toLowerCase().includes(namePart) && (nutrient.unitName || '').toLowerCase().includes(unit) && nutrient.value != null);
    return byName ? Number(byName.value) : 0;
  };
  let calories = pick([1008], 'energy', 'kcal');
  if (!calories) {
    const kj = pick([1062], 'energy', 'kj');
    if (kj) calories = kj / 4.184;
  }
  const macros = {
    calories: Math.round(calories),
    protein: pick([1003], 'protein', 'g'),
    carbs: pick([1005], 'carbohydrate', 'g'),
    fat: pick([1004], 'lipid', 'g') || pick([1004], 'fat', 'g'),
    fiber: pick([1079], 'fiber', 'g'),
  };
  if (!macros.calories && (macros.protein || macros.carbs || macros.fat)) {
    macros.calories = Math.round(macros.protein * 4 + macros.carbs * 4 + macros.fat * 9);
  }
  if (macros.calories <= 0 && macros.protein <= 0 && macros.carbs <= 0 && macros.fat <= 0) return null;
  return macros;
}

function typeBonus(dataType?: string) {
  if (dataType === 'SR Legacy') return 10;
  if (dataType === 'Foundation') return 8;
  if (dataType === 'Survey (FNDDS)') return 6;
  if (dataType === 'Branded') return -8;
  return 0;
}

function fromReference(food: ReferenceFood, score: number): Hit {
  return { item: toFoodItem(food, `ref-${food.id}`), score };
}

function withPortion(query: string, name: string, id: string, per100: Macros, dataSource: FoodItem['dataSource']): Hit {
  const named = scoreName(query, name);
  const local = rankCatalog(query)[0];
  const typical = local && local.score >= 80 && named >= 60 ? local.food : null;
  const grams = typical ? typical.grams : 100;
  const portion = typical ? typical.portion : '100 g';
  return {
    score: named,
    item: { id, name, portion, grams, ...scale(per100, grams), per100, dataSource },
  };
}

async function searchUsda(query: string): Promise<UsdaFood[]> {
  const cacheKey = query.toLowerCase().trim();
  const cached = cache.get(cacheKey);
  if (cached && Date.now() - cached.at < 1000 * 60 * 60 * 6) return cached.foods;
  if (Date.now() < usdaPausedUntil) return [];
  const url = new URL('https://api.nal.usda.gov/fdc/v1/foods/search');
  url.searchParams.set('api_key', key());
  url.searchParams.set('query', query);
  url.searchParams.set('pageSize', '8');
  const response = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(8000) });
  if (response.status === 429) {
    usdaPausedUntil = Date.now() + 1000 * 60 * 25;
    return [];
  }
  if (!response.ok) return [];
  const payload = await response.json() as { foods?: UsdaFood[] };
  const foods = Array.isArray(payload.foods) ? payload.foods : [];
  cache.set(cacheKey, { at: Date.now(), foods });
  return foods;
}

async function searchOff(query: string): Promise<Hit[]> {
  const url = new URL('https://world.openfoodfacts.org/cgi/search.pl');
  url.searchParams.set('search_terms', query);
  url.searchParams.set('search_simple', '1');
  url.searchParams.set('action', 'process');
  url.searchParams.set('json', '1');
  url.searchParams.set('page_size', '5');
  url.searchParams.set('fields', 'product_name,nutriments');
  const response = await fetch(url, {
    cache: 'no-store',
    signal: AbortSignal.timeout(8000),
    headers: { 'User-Agent': 'NutriScanAI/1.0 (local education demo)' },
  });
  if (!response.ok) return [];
  const payload = await response.json() as { products?: OffProduct[] };
  const hits: Hit[] = [];
  for (const product of payload.products || []) {
    const name = String(product.product_name || '').trim();
    const nutriments = product.nutriments || {};
    const num = (field: string) => {
      const value = Number(nutriments[field]);
      return Number.isFinite(value) ? value : 0;
    };
    let calories = num('energy-kcal_100g');
    if (!calories && num('energy-kj_100g')) calories = num('energy-kj_100g') / 4.184;
    const per100: Macros = {
      calories: Math.round(calories),
      protein: num('proteins_100g'),
      carbs: num('carbohydrates_100g'),
      fat: num('fat_100g'),
      fiber: num('fiber_100g'),
    };
    if (!name || per100.calories <= 0) continue;
    const scored = withPortion(query, name, `off-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 48)}`, per100, 'openfoodfacts');
    scored.score = scoreName(query, name);
    if (scored.score >= 36) hits.push(scored);
  }
  return hits;
}

function dedupe(hits: Hit[]) {
  const seen = new Map<string, Hit>();
  for (const hit of hits.sort((a, b) => b.score - a.score)) {
    const slug = hit.item.name.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().split(' ').slice(0, 4).join(' ');
    const current = seen.get(slug);
    if (!current || hit.score > current.score) seen.set(slug, hit);
  }
  return [...seen.values()].sort((a, b) => b.score - a.score);
}

export async function searchFoods(query: string, limit = 6) {
  const clean = query.trim().slice(0, 80);
  if (clean.length < 2) return { items: [] as FoodItem[], degraded: false };
  const local = rankCatalog(clean).slice(0, limit).map((row) => fromReference(row.food, row.score));
  const best = local[0]?.score || 0;
  let degraded = false;
  let remote: Hit[] = [];
  if (best < 92) {
    if (Date.now() < usdaPausedUntil) degraded = true;
    else {
      try {
        const foods = await searchUsda(clean);
        if (Date.now() < usdaPausedUntil) degraded = true;
        remote = foods.flatMap((food) => {
          const per100 = macrosOf(food);
          if (!per100) return [];
          const hit = withPortion(clean, food.description, `usda-${food.fdcId}`, per100, 'usda');
          hit.score = Math.max(0, scoreName(clean, food.description) + typeBonus(food.dataType));
          return hit.score >= 40 ? [hit] : [];
        });
      } catch {
        degraded = true;
      }
    }
  }
  let hits = dedupe([...local, ...remote]);
  if ((hits[0]?.score || 0) < 72) {
    try {
      const off = await searchOff(clean);
      if (!off.length && !hits.length) degraded = degraded || Date.now() < usdaPausedUntil;
      hits = dedupe([...hits, ...off]);
    } catch {
      degraded = true;
    }
  }
  return { items: hits.slice(0, limit).map((hit) => hit.item), degraded };
}
