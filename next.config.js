/**
 * Next.js 16.1.4 Configuration
 * Migrated from Next.js 15.1.4 on 2026-01-23
 *
 * Breaking changes applied:
 * - Turbopack is now default for dev/build (no --turbo flag needed)
 * - middleware.ts renamed to proxy.ts
 * - experimental.typedRoutes promoted to stable
 * - Using --webpack flag for build due to custom webpack config
 *
 * @type {import('next').NextConfig}
 */
const contentSecurityPolicy = [
  "default-src 'self'",
  "base-uri 'self'",
  "object-src 'none'",
  "frame-ancestors 'none'",
  "form-action 'self'",
  "script-src 'self' 'unsafe-inline' 'unsafe-eval' blob:",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' data: https://fonts.gstatic.com",
  "img-src 'self' data: blob: https:",
  "media-src 'self' data: blob:",
  "connect-src 'self' https://recherche-entreprises.api.gouv.fr",
  "worker-src 'self' blob:",
  "manifest-src 'self'",
  'upgrade-insecure-requests',
].join('; ');

/**
 * @typedef {{
 *   externals?: unknown[];
 *   resolve?: {
 *     alias?: Record<string, string | false | string[]>;
 *   };
 * }} WebpackMutableConfig
 */

/**
 * Configure Webpack externals and client alias exclusions.
 *
 * @param {WebpackMutableConfig} config
 * @param {{ isServer: boolean }} context
 * @returns {WebpackMutableConfig}
 */
function configureWebpack(config, context) {
  const currentExternals = Array.isArray(config.externals) ? config.externals : [];
  config.externals = [...currentExternals, 'bufferutil', 'utf-8-validate'];

  // Exclude client/src from compilation except when explicitly imported
  if (!context.isServer) {
    const currentResolve = config.resolve ?? {};
    const currentAlias = currentResolve.alias ?? {};
    config.resolve = {
      ...currentResolve,
      alias: {
        ...currentAlias,
        // Prevent Webpack from trying to resolve client/src imports
        '@/client/src': false,
      },
    };
  }

  return config;
}

const nextConfig = {
  // Monorepo - Backend NestJS séparé sur port 5001
  output: 'standalone',

  // TypeScript strict
  typescript: {
    ignoreBuildErrors: false,
  },

  // Next.js 16: Turbopack config (moved from experimental)
  // Note: Turbopack is default in dev, but we use webpack for build
  // due to custom webpack configuration below
  turbopack: {
    // Turbopack-specific options if needed
  },

  // Allow cross-origin requests in development
  allowedDevOrigins: ['komuno.rbw.ovh', 'https://komuno.rbw.ovh'],

  // Next.js 16: typedRoutes promoted from experimental
  typedRoutes: true,

  // Images optimization
  images: {
    remotePatterns: [
      {
        protocol: 'http',
        hostname: 'localhost',
        port: '9000',
        pathname: '/**',
      },
      {
        protocol: 'http',
        hostname: 'dev_minio',
        port: '9000',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'komuno.rbw.ovh',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'cjd80.fr',
        pathname: '/**',
      },
    ],
    // Next.js 16: Restore old cache TTL behavior if needed
    // minimumCacheTTL: 60,
  },

  // Headers de sécurité appliqués par le serveur Next.js.
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'Content-Security-Policy', value: contentSecurityPolicy },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
          { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains; preload' },
          { key: 'X-DNS-Prefetch-Control', value: 'off' },
        ],
      },
    ];
  },

  // Rewrites pour backend NestJS (port 5000)
  async rewrites() {
    return [
      // Toutes les routes API vers backend NestJS
      {
        source: '/api/:path*',
        destination: 'http://localhost:5000/api/:path*',
      },
    ];
  },

  // Webpack config pour support de certains packages
  // Note: Pour utiliser Turbopack en build, supprimer cette section
  // et utiliser `next build --turbopack`
  // Avec cette config webpack, utiliser `next build --webpack`
  webpack: configureWebpack,

  // Désactiver x-powered-by header
  poweredByHeader: false,
};

module.exports = nextConfig;

// Build cache invalidation: 2026-02-09T11:15:00Z
