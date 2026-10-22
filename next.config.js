/** @type {import('next').NextConfig} */
const nextConfig = {
  experimental: {
    // src/instrumentation.ts: refuses to start production with the dev-only Gemini provider.
    instrumentationHook: true,
    // The AI class teacher's voice (src/lib/piper-voice.ts): a native module, and its model files.
    serverComponentsExternalPackages: ['sherpa-onnx-node'],
    outputFileTracingIncludes: { '/api/lesson/voice': ['./tts/**/*', './node_modules/sherpa-onnx-*/**/*'] },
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
  // AI general classes run Whisper and Kokoro in the browser (src/components/ai-classes/*.worker.ts);
  // transformers.js's Node-only backends must stay out of every bundle (the server pass follows the
  // worker imports too, and nothing on the server uses them).
  webpack(config) {
    config.resolve.alias = { ...config.resolve.alias, sharp$: false, 'onnxruntime-node$': false };
    return config;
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
