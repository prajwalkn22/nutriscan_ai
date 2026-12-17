export type Macros = {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  fiber: number;
};

export type DataSource = 'usda' | 'openfoodfacts' | 'usda-reference' | 'manual' | 'sample';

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
  per100?: Macros;
  dataSource?: DataSource;
};

export type MealSource = 'scan' | 'ai' | 'sample' | 'manual';

export type Meal = {
  id: string;
  name: string;
  createdAt: string;
  image?: string;
  items: FoodItem[];
  source: MealSource;
};
