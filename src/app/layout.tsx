import type { Metadata } from 'next';
import { Lexend } from 'next/font/google';
import './globals.css';

// One font for the whole site, public pages and dashboards.
const lexend = Lexend({ subsets: ['latin'], variable: '--font-sans', display: 'swap' });

export const metadata: Metadata = {
  title: 'AlmaEd',
  description: 'One-on-one coaching by IITians and Ivy League students.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={lexend.variable}>
      <body className="min-h-screen bg-canvas font-[family-name:var(--font-sans)] text-ink antialiased">
        {children}
      </body>
    </html>
  );
}
