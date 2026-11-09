import type { MetadataRoute } from 'next';
import { PROGRAMS } from '@/config/programs';

const base = process.env.NEXTAUTH_URL ?? 'https://alma-ed-1.vercel.app';

export default function sitemap(): MetadataRoute.Sitemap {
  return ['', '/book', '/diagnostic', '/pricing', '/teach', ...PROGRAMS.map((p) => `/programs/${p.slug}`), '/privacy', '/terms'].map((path) => ({ url: `${base}${path}` }));
}
