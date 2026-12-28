import type { NextConfig } from "next";

// Old leaderboard URLs (/?region=US&page=2) that search engines still list. Redirects run at the CDN,
// no function. EU page 1 is "/" itself: redirecting it would loop, its canonical covers it.
function legacyRedirects() {
  const page = { type: 'query' as const, key: 'page', value: '(?<page>[2-9]|1[0-9]|20)' };
  const region = (value: string) => ({ type: 'query' as const, key: 'region', value });
  const rules = [['us', 'US|us'], ['ap', 'AP|ap'], ['cn', 'CN|cn'], ['all', 'all|ALL|.*,.*']];
  return [
    ...rules.flatMap(([slug, value]) => [
      { source: '/', has: [region(value), page], destination: `/region/${slug}/page/:page`, permanent: true },
      { source: '/', has: [region(value)], destination: `/region/${slug}`, permanent: true },
    ]),
    { source: '/', has: [region('EU|eu'), page], destination: '/region/eu/page/:page', permanent: true },
    { source: '/', has: [page], missing: [{ type: 'query' as const, key: 'region' }], destination: '/region/eu/page/:page', permanent: true },
  ];
}

const nextConfig: NextConfig = {
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: '**.blizzard.com',
      },
      {
        protocol: 'https',
        hostname: '**.blizzard.cn',
      },
      {
        protocol: 'https',
        hostname: '**.akamaihd.net',
      },
      {
        protocol: 'https',
        hostname: 'bnetcmsus-a.akamaihd.net',
      },
      {
        protocol: 'https',
        hostname: 'bnetcmsap-a.akamaihd.net',
      },
      {
        protocol: 'https',
        hostname: 'bnetcmeu-a.akamaihd.net',
      },
    ],
  },
  // Optimize package imports for better tree-shaking
  experimental: {
    optimizePackageImports: ['recharts', 'lucide-react'],
    // Serve stale page/segment cache data immediately during navigation
    // while revalidating in the background for faster page transitions
    staleTimes: {
      dynamic: 60,  // 60s stale time for dynamic pages (faster navigation)
    },
  },
  async redirects() {
    return [
      // EU page 1 lives at the root URL; keep the /region/eu aliases canonical
      { source: '/region/eu', destination: '/', permanent: true },
      { source: '/region/eu/page/1', destination: '/', permanent: true },
      ...legacyRedirects(),
    ];
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains; preload' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
          {
            key: 'Content-Security-Policy',
            value: [
              "default-src 'self'",
              // React needs eval only in development
              `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === 'development' ? " 'unsafe-eval'" : ''} https://va.vercel-scripts.com`,
              "style-src 'self' 'unsafe-inline'",
              "img-src 'self' data: https:",
              "font-src 'self' data:",
              "connect-src 'self' https://*.supabase.co https://*.blizzard.com https://*.blizzard.cn https://id.twitch.tv https://api.twitch.tv https://va.vercel-scripts.com",
              "frame-ancestors 'none'",
              "form-action 'self'",
              "base-uri 'self'",
            ].join('; '),
          },
        ],
      },
    ];
  },
};

export default nextConfig;
