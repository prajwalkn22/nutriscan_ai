export type FoodItem = {
  id: string;
  name: string;
  portion: string;
  grams: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
  confidence?: number;
};
export type Meal = {
  id: string;
  name: string;
  createdAt: string;
  image?: string;
  items: FoodItem[];
  source: 'ai' | 'sample' | 'manual';
};
