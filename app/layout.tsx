import type { Metadata } from 'next';
import './globals.css';
export const metadata: Metadata = { title: 'NutriScan AI — Eat with insight', description: 'AI-powered food recognition and nutrition insights.' };
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
