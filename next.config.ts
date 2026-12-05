import type { NextConfig } from 'next';

const config: NextConfig = {
  // PGlite (local test database) must never be bundled into the server code.
  serverExternalPackages: ['@electric-sql/pglite'],
  // …and never shipped to Vercel: the live site always uses Supabase.
  outputFileTracingExcludes: { '*': ['node_modules/@electric-sql/**'] },
  poweredByHeader: false,
  reactStrictMode: true,
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        ],
      },
    ];
  },
};

export default config;
