import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import { Figtree, Gabarito } from 'next/font/google';
import { AppProvider } from '@/components/AppProvider';
import Shell from '@/components/Shell';
import './globals.css';

const body = Figtree({ subsets: ['latin'], variable: '--font-body' });
const display = Gabarito({ subsets: ['latin'], variable: '--font-display' });

export const metadata: Metadata = {
  title: 'FrostShield: your personal cold forecast',
  description:
    'For people on oxaliplatin chemotherapy. See what today\u2019s cold means for you, on this day of your cycle.',
};

export const viewport: Viewport = { width: 'device-width', initialScale: 1, themeColor: '#0C2431' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${body.variable} ${display.variable}`}>
      <body>
        <AppProvider>
          <Shell>{children}</Shell>
        </AppProvider>
      </body>
    </html>
  );
}
