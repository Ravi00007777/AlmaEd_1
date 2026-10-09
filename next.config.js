/** @type {import('next').NextConfig} */
const nextConfig = {
  // The class's recorded voices: browsers keep them for a day (and use a stale copy while
  // checking for a newer one), so a returning visitor's class starts without downloading them.
  async headers() {
    return [{ source: '/voice/:file*', headers: [{ key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' }] }];
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**.supabase.co',
      },
    ],
  },
};

module.exports = nextConfig;
