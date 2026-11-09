import type { MetadataRoute } from 'next';

const base = process.env.NEXTAUTH_URL ?? 'https://alma-ed-1.vercel.app';

export default function robots(): MetadataRoute.Robots {
  return { rules: { userAgent: '*', allow: '/', disallow: ['/admin', '/teacher', '/student', '/api'] }, sitemap: `${base}/sitemap.xml` };
}
