import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import './globals.css';

const inter = Inter({ subsets: ['latin'], variable: '--font-sans', display: 'swap' });

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXTAUTH_URL ?? 'https://alma-ed-1.vercel.app'),
  title: { default: 'AlmaED: 1-on-1 online tutoring by IIT, NIT & AIIMS mentors', template: '%s | AlmaED' },
  description:
    'Live 1-on-1 online tutoring for classes 3–12 and college: Maths, Physics, Chemistry, Biology for CBSE, ICSE, State, IGCSE, IBDP, JEE and NEET. Book a free demo.',
  openGraph: { siteName: 'AlmaED', type: 'website', locale: 'en_IN' },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={inter.variable}>
      <body className="min-h-screen bg-canvas font-[family-name:var(--font-sans)] text-ink antialiased">
        {children}
      </body>
    </html>
  );
}
