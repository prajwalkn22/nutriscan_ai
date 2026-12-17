import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'NutriScan AI — See the plate',
  description: 'Scan a meal or search a food. Calories from USDA FoodData Central and Open Food Facts.',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
