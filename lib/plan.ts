import { REFERENCE } from './catalog';
import { fmt, scale } from './scale';
import type { FoodItem, Meal } from './types';

export type Sex = 'male' | 'female';
export type Activity = 'desk' | 'light' | 'active';

export type Person = {
  name: string;
  age: number;
  feet: number;
  inches: number;
  weightKg: number;
  sex: Sex;
  activity: Activity;
};

export type PlannedFood = {
  name: string;
  grams: number;
  calories: number;
  protein: number;
};

export type PlanSlot = {
  time: string;
  title: string;
  waterMl?: number;
  foods?: PlannedFood[];
};

export type DayPlan = {
  calories: number;
  waterMl: number;
  heightCm: number;
  slots: PlanSlot[];
};

const ACTIVITY: Record<Activity, number> = { desk: 1.2, light: 1.375, active: 1.55 };

function byGrams(id: string, grams: number): PlannedFood {
  const food = REFERENCE.find((entry) => entry.id === id);
  if (!food) throw new Error(`Missing food ${id}`);
  const scaled = scale(food.per100, grams);
  return { name: food.name, grams, calories: scaled.calories, protein: scaled.protein };
}

function byCalories(id: string, calories: number): PlannedFood {
  const food = REFERENCE.find((entry) => entry.id === id);
  if (!food) throw new Error(`Missing food ${id}`);
  const grams = Math.max(20, Math.round((calories / food.per100.calories) * 100 / 5) * 5);
  return byGrams(id, grams);
}

function mealFoods(mealCalories: number, items: Array<{ id: string; share?: number; grams?: number }>): PlannedFood[] {
  const fixed = items.filter((item) => item.grams).map((item) => byGrams(item.id, item.grams || 0));
  const flex = items.filter((item) => item.share);
  const used = fixed.reduce((sum, food) => sum + food.calories, 0);
  const remain = Math.max(mealCalories * 0.15, mealCalories - used);
  const shareSum = flex.reduce((sum, item) => sum + (item.share || 0), 0) || 1;
  return [...flex.map((item) => byCalories(item.id, remain * ((item.share || 0) / shareSum))), ...fixed];
}

function splitWater(total: number, parts: number) {
  const base = Math.floor(total / parts);
  const amounts = Array.from({ length: parts }, (_, index) => base + (index < total % parts ? 1 : 0));
  const rounded = amounts.map((amount) => Math.round(amount / 5) * 5);
  rounded[rounded.length - 1] += total - rounded.reduce((sum, amount) => sum + amount, 0);
  return rounded;
}

export function heightCm(feet: number, inches: number) {
  return Math.round((feet * 12 + inches) * 2.54 * 10) / 10;
}

export function buildDayPlan(person: Person): DayPlan {
  const cm = heightCm(person.feet, person.inches);
  const bmr = 10 * person.weightKg + 6.25 * cm - 5 * person.age + (person.sex === 'male' ? 5 : -161);
  const calories = Math.round((bmr * ACTIVITY[person.activity]) / 10) * 10;
  const waterMl = Math.round(person.weightKg * 35);
  const waters = splitWater(waterMl, 6);
  const plate = (share: number, items: Array<{ id: string; share?: number; grams?: number }>) => mealFoods(calories * share, items);

  const slots: PlanSlot[] = [
    { time: '07:00', title: 'Water', waterMl: waters[0] },
    { time: '08:00', title: 'Breakfast', foods: plate(0.25, [{ id: 'oats', share: 0.6 }, { id: 'banana', share: 0.4 }, { id: 'milk', grams: 200 }]) },
    { time: '09:30', title: 'Water', waterMl: waters[1] },
    { time: '11:00', title: 'Snack', foods: plate(0.1, [{ id: 'apple', share: 1 }, { id: 'almonds', grams: 28 }]) },
    { time: '12:15', title: 'Water', waterMl: waters[2] },
    { time: '13:30', title: 'Lunch', foods: plate(0.32, [{ id: 'rice', share: 0.55 }, { id: 'lentils', share: 0.45 }, { id: 'roti', grams: 80 }]) },
    { time: '15:00', title: 'Water', waterMl: waters[3] },
    { time: '16:30', title: 'Snack', foods: plate(0.08, [{ id: 'mango', share: 1 }, { id: 'yogurt', grams: 100 }]) },
    { time: '18:00', title: 'Water', waterMl: waters[4] },
    { time: '19:30', title: 'Dinner', foods: plate(0.25, [{ id: 'chicken', share: 0.7 }, { id: 'roti', share: 0.3 }, { id: 'spinach', grams: 90 }]) },
    { time: '21:00', title: 'Water', waterMl: waters[5] },
  ];

  return { calories, waterMl, heightCm: cm, slots };
}

function plannedItem(food: PlannedFood, id: string): FoodItem {
  const match = REFERENCE.find((entry) => entry.name === food.name);
  const macros = match ? scale(match.per100, food.grams) : { calories: food.calories, protein: food.protein, carbs: 0, fat: 0, fiber: 0 };
  return {
    id,
    name: food.name,
    portion: `${food.grams} g`,
    grams: food.grams,
    ...macros,
    per100: match?.per100,
    dataSource: 'usda-reference',
  };
}

export function samplePastMeals(person: Person): Meal[] {
  const plan = buildDayPlan(person);
  const now = new Date();
  const meals: Meal[] = [];
  for (let daysAgo = 0; daysAgo <= 3; daysAgo += 1) {
    for (const slot of plan.slots) {
      if (!slot.foods?.length) continue;
      if (daysAgo > 0 && slot.title === 'Snack') continue;
      const [hour, minute] = slot.time.split(':').map(Number);
      const when = new Date(now);
      when.setDate(now.getDate() - daysAgo);
      when.setHours(hour, minute, 0, 0);
      if (when.getTime() > now.getTime()) continue;
      meals.push({
        id: `past-${daysAgo}-${slot.time}`,
        name: slot.title,
        createdAt: when.toISOString(),
        source: 'manual',
        items: slot.foods.map((food, index) => plannedItem(food, `past-${daysAgo}-${slot.time}-${index}`)),
      });
    }
  }
  return meals.sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt));
}

export function nextFoodSlot(slots: PlanSlot[], now: Date) {
  const minutes = now.getHours() * 60 + now.getMinutes();
  return slots.find((slot) => {
    if (!slot.foods?.length) return false;
    const [hour, minute] = slot.time.split(':').map(Number);
    return hour * 60 + minute >= minutes;
  }) || null;
}

export function slotDueNow(slots: PlanSlot[], now: Date) {
  const clock = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  return slots.find((slot) => slot.time === clock) || null;
}

export function reminderText(slot: PlanSlot) {
  if (slot.waterMl) return `${slot.time} · Drink ${fmt(slot.waterMl)} ml of water.`;
  const names = (slot.foods || []).map((food) => food.name.split(',')[0]).join(', ');
  return `${slot.time} · ${slot.title} time. ${names}.`;
}
