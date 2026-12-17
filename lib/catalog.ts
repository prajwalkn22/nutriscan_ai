import type { FoodItem, Macros } from './types';
import { normalize, scale, scoreName } from './scale';

export type ReferenceFood = {
  id: string;
  name: string;
  aliases: string[];
  portion: string;
  grams: number;
  per100: Macros;
};

// Per 100 g. Banana, orange and mango match FoodData Central responses.
// The rest are standard USDA SR Legacy / FNDDS published compositions.
export const REFERENCE: ReferenceFood[] = [
  { id: 'rice', name: 'Rice, white, cooked', aliases: ['rice', 'white rice', 'steamed rice', 'chawal', 'cooked rice'], portion: '1 cup', grams: 158, per100: { calories: 130, protein: 2.7, carbs: 28.2, fat: 0.3, fiber: 0.4 } },
  { id: 'lentils', name: 'Lentils, cooked (dal)', aliases: ['dal', 'daal', 'toor dal', 'lentil', 'lentils', 'cooked dal'], portion: '¾ cup', grams: 150, per100: { calories: 116, protein: 9, carbs: 20.1, fat: 0.4, fiber: 7.9 } },
  { id: 'roti', name: 'Roti, whole wheat', aliases: ['roti', 'chapati', 'chappati', 'phulka', 'chapathi'], portion: '1 roti', grams: 40, per100: { calories: 299, protein: 11.3, carbs: 46.4, fat: 7.5, fiber: 6.1 } },
  { id: 'yogurt', name: 'Plain yogurt (curd)', aliases: ['yogurt', 'yoghurt', 'curd', 'dahi', 'plain yogurt'], portion: '½ cup', grams: 100, per100: { calories: 61, protein: 3.5, carbs: 4.7, fat: 3.3, fiber: 0 } },
  { id: 'milk', name: 'Milk, whole', aliases: ['milk', 'whole milk', 'doodh'], portion: '1 cup', grams: 244, per100: { calories: 61, protein: 3.2, carbs: 4.8, fat: 3.3, fiber: 0 } },
  { id: 'egg', name: 'Egg, hard-boiled', aliases: ['egg', 'boiled egg', 'anda'], portion: '1 large', grams: 50, per100: { calories: 155, protein: 12.6, carbs: 1.1, fat: 10.6, fiber: 0 } },
  { id: 'chicken', name: 'Chicken breast, roasted', aliases: ['chicken', 'chicken breast', 'grilled chicken'], portion: '1 piece', grams: 120, per100: { calories: 165, protein: 31, carbs: 0, fat: 3.6, fiber: 0 } },
  { id: 'banana', name: 'Banana, raw', aliases: ['banana', 'bananas', 'banana raw'], portion: '1 medium', grams: 118, per100: { calories: 97, protein: 0.7, carbs: 22.7, fat: 0.3, fiber: 1.7 } },
  { id: 'apple', name: 'Apple, raw', aliases: ['apple', 'apples'], portion: '1 medium', grams: 182, per100: { calories: 52, protein: 0.3, carbs: 13.8, fat: 0.2, fiber: 2.4 } },
  { id: 'orange', name: 'Orange, raw', aliases: ['orange', 'oranges'], portion: '1 medium', grams: 131, per100: { calories: 50, protein: 0.9, carbs: 11.8, fat: 0.1, fiber: 2.2 } },
  { id: 'mango', name: 'Mango, raw', aliases: ['mango', 'aam'], portion: '1 cup', grams: 165, per100: { calories: 60, protein: 0.8, carbs: 15, fat: 0.4, fiber: 1.6 } },
  { id: 'bread', name: 'White bread', aliases: ['bread', 'white bread'], portion: '1 slice', grams: 28, per100: { calories: 265, protein: 9, carbs: 49, fat: 3.2, fiber: 2.7 } },
  { id: 'broccoli', name: 'Broccoli, cooked', aliases: ['broccoli'], portion: '½ cup', grams: 78, per100: { calories: 35, protein: 2.4, carbs: 7.2, fat: 0.4, fiber: 3.3 } },
  { id: 'spinach', name: 'Spinach, cooked', aliases: ['spinach', 'palak'], portion: '½ cup', grams: 90, per100: { calories: 23, protein: 3, carbs: 3.8, fat: 0.3, fiber: 2.4 } },
  { id: 'potato', name: 'Potato, baked', aliases: ['potato', 'baked potato', 'aloo'], portion: '1 medium', grams: 173, per100: { calories: 93, protein: 2.5, carbs: 21.2, fat: 0.1, fiber: 2.2 } },
  { id: 'tomato', name: 'Tomato, raw', aliases: ['tomato', 'tomatoes'], portion: '1 medium', grams: 123, per100: { calories: 18, protein: 0.9, carbs: 3.9, fat: 0.2, fiber: 1.2 } },
  { id: 'cucumber', name: 'Cucumber, raw', aliases: ['cucumber'], portion: '½ cup', grams: 52, per100: { calories: 15, protein: 0.7, carbs: 3.6, fat: 0.1, fiber: 0.5 } },
  { id: 'strawberry', name: 'Strawberries, raw', aliases: ['strawberry', 'strawberries'], portion: '1 cup', grams: 152, per100: { calories: 32, protein: 0.7, carbs: 7.7, fat: 0.3, fiber: 2 } },
  { id: 'pasta', name: 'Pasta, cooked', aliases: ['pasta', 'spaghetti', 'noodles'], portion: '1 cup', grams: 140, per100: { calories: 158, protein: 5.8, carbs: 30.9, fat: 0.9, fiber: 1.8 } },
  { id: 'oats', name: 'Oats, dry', aliases: ['oats', 'oatmeal', 'porridge'], portion: '½ cup dry', grams: 40, per100: { calories: 379, protein: 13.2, carbs: 67.7, fat: 6.5, fiber: 10.1 } },
  { id: 'peanut', name: 'Peanut butter', aliases: ['peanut butter', 'peanut'], portion: '2 tbsp', grams: 32, per100: { calories: 588, protein: 25, carbs: 20, fat: 50, fiber: 6 } },
  { id: 'almonds', name: 'Almonds', aliases: ['almonds', 'almond', 'badam'], portion: '1 oz', grams: 28, per100: { calories: 579, protein: 21.2, carbs: 21.6, fat: 49.9, fiber: 12.5 } },
  { id: 'avocado', name: 'Avocado, raw', aliases: ['avocado'], portion: '⅓ fruit', grams: 50, per100: { calories: 160, protein: 2, carbs: 8.5, fat: 14.7, fiber: 6.7 } },
  { id: 'cheddar', name: 'Cheddar cheese', aliases: ['cheddar', 'cheese'], portion: '1 oz', grams: 28, per100: { calories: 403, protein: 25, carbs: 1.3, fat: 33.1, fiber: 0 } },
  { id: 'pizza', name: 'Cheese pizza', aliases: ['pizza', 'cheese pizza'], portion: '1 slice', grams: 107, per100: { calories: 266, protein: 11.4, carbs: 33.3, fat: 9.7, fiber: 2.3 } },
  { id: 'fries', name: 'French fries', aliases: ['fries', 'french fries'], portion: '100 g', grams: 100, per100: { calories: 312, protein: 3.4, carbs: 41.4, fat: 14.8, fiber: 3.8 } },
  { id: 'salmon', name: 'Salmon, cooked', aliases: ['salmon', 'fish'], portion: '1 fillet', grams: 154, per100: { calories: 206, protein: 22.1, carbs: 0, fat: 12.4, fiber: 0 } },
  { id: 'beef', name: 'Ground beef, cooked', aliases: ['beef', 'ground beef', 'mince'], portion: '3 oz', grams: 85, per100: { calories: 254, protein: 25.6, carbs: 0, fat: 16.2, fiber: 0 } },
  { id: 'hummus', name: 'Hummus', aliases: ['hummus'], portion: '2 tbsp', grams: 30, per100: { calories: 166, protein: 7.9, carbs: 14.3, fat: 9.6, fiber: 6 } },
  { id: 'chickpeas', name: 'Chickpeas, cooked', aliases: ['chickpeas', 'chana', 'chole'], portion: '1 cup', grams: 164, per100: { calories: 164, protein: 8.9, carbs: 27.4, fat: 2.6, fiber: 7.6 } },
  { id: 'coffee', name: 'Coffee, black', aliases: ['coffee', 'black coffee', 'espresso'], portion: '1 cup', grams: 240, per100: { calories: 1, protein: 0.1, carbs: 0, fat: 0, fiber: 0 } },
  { id: 'icecream', name: 'Vanilla ice cream', aliases: ['ice cream', 'vanilla ice cream'], portion: '½ cup', grams: 66, per100: { calories: 207, protein: 3.5, carbs: 23.6, fat: 11, fiber: 0.7 } },
  { id: 'grapes', name: 'Grapes, raw', aliases: ['grapes', 'grape'], portion: '1 cup', grams: 151, per100: { calories: 69, protein: 0.7, carbs: 18.1, fat: 0.2, fiber: 0.9 } },
  { id: 'watermelon', name: 'Watermelon, raw', aliases: ['watermelon'], portion: '1 cup', grams: 152, per100: { calories: 30, protein: 0.6, carbs: 7.6, fat: 0.2, fiber: 0.4 } },
  { id: 'sweetpotato', name: 'Sweet potato, baked', aliases: ['sweet potato'], portion: '1 medium', grams: 114, per100: { calories: 90, protein: 2, carbs: 20.7, fat: 0.2, fiber: 3.3 } },
  { id: 'corn', name: 'Sweet corn, cooked', aliases: ['corn', 'sweet corn'], portion: '1 ear', grams: 90, per100: { calories: 96, protein: 3.4, carbs: 21, fat: 1.5, fiber: 2.4 } },
  { id: 'cashews', name: 'Cashews', aliases: ['cashews', 'cashew', 'kaju'], portion: '1 oz', grams: 28, per100: { calories: 553, protein: 18.2, carbs: 30.2, fat: 43.8, fiber: 3.3 } },
  { id: 'honey', name: 'Honey', aliases: ['honey'], portion: '1 tbsp', grams: 21, per100: { calories: 304, protein: 0.3, carbs: 82.4, fat: 0, fiber: 0.2 } },
  { id: 'orangejuice', name: 'Orange juice', aliases: ['orange juice', 'juice'], portion: '1 cup', grams: 248, per100: { calories: 45, protein: 0.7, carbs: 10.4, fat: 0.2, fiber: 0.2 } },
  { id: 'pineapple', name: 'Pineapple, raw', aliases: ['pineapple'], portion: '1 cup', grams: 165, per100: { calories: 50, protein: 0.5, carbs: 13.1, fat: 0.1, fiber: 1.4 } },
  { id: 'peanuts', name: 'Peanuts, roasted', aliases: ['peanuts', 'groundnut'], portion: '1 oz', grams: 28, per100: { calories: 587, protein: 24.4, carbs: 21.5, fat: 49.7, fiber: 8.4 } },
  { id: 'butter', name: 'Butter', aliases: ['butter'], portion: '1 tbsp', grams: 14, per100: { calories: 717, protein: 0.9, carbs: 0.1, fat: 81.1, fiber: 0 } },
];

export function catalogScore(query: string, food: ReferenceFood) {
  const q = normalize(query);
  if (!q) return 0;
  if (normalize(food.name) === q || food.aliases.some((alias) => normalize(alias) === q)) return 100;
  return Math.max(scoreName(query, food.name), ...food.aliases.map((alias) => scoreName(query, alias)));
}

export function rankCatalog(query: string) {
  return REFERENCE
    .map((food) => ({ food, score: catalogScore(query, food) }))
    .filter((row) => row.score >= 42)
    .sort((a, b) => b.score - a.score);
}

export function toFoodItem(food: ReferenceFood, id = food.id): FoodItem {
  return {
    id,
    name: food.name,
    portion: food.portion,
    grams: food.grams,
    ...scale(food.per100, food.grams),
    per100: food.per100,
    dataSource: 'usda-reference',
  };
}

export function sampleMealItems(): FoodItem[] {
  return ['rice', 'lentils', 'yogurt', 'spinach'].map((id) => {
    const food = REFERENCE.find((entry) => entry.id === id);
    if (!food) throw new Error(`Missing sample food ${id}`);
    return toFoodItem(food, `sample-${id}`);
  });
}
