/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    // src/instrumentation.ts: refuses to start production with the dev-only Gemini provider.
    instrumentationHook: true,
    // The AI class teacher's voice (src/lib/piper-voice.ts): a native module, and its model files.
    serverComponentsExternalPackages: ['sherpa-onnx-node'],
    outputFileTracingIncludes: { '/api/lesson/voice': ['./tts/en_US-kristin-medium/**/*', './node_modules/sherpa-onnx-*/**/*'] },
    // Admin → Calendar's "Import classes from Google" posts a year of events (~1 KB each); the
    // 1 MB default cuts it off past ~1,000. Vercel takes up to 4.5 MB.
    serverActions: { bodySizeLimit: '4mb' },
  },
  // The class's recorded voices: browsers keep them for a day (and use a stale copy while
  // checking for a newer one), so a returning visitor's class starts without downloading them.
  async headers() {
    return [
      { source: '/voice/:file*', headers: [{ key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' }] },
      // AI general classes' narration (scripts/generate-narration.ts).
      { source: '/ai-classes/audio/:file*', headers: [{ key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' }] },
    ];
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
