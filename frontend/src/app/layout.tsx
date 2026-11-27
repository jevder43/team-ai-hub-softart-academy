import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import './globals.css';

export const metadata: Metadata = {
  title: 'Team AI Hub | SoftArt Academy',
  description: 'Вътрешна библиотека за споделяне на AI инструменти в екипа.',
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return <html lang="bg"><body>{children}</body></html>;
}
