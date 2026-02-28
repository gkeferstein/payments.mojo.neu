import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

// CDN: Set NEXT_PUBLIC_CDN_URL to serve static assets from a CDN
// Example: NEXT_PUBLIC_CDN_URL=https://cdn.payments.mojo-institut.de
const cdnUrl = process.env.NEXT_PUBLIC_CDN_URL || '';

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@gkeferstein/design'],
  typescript: {
    ignoreBuildErrors: false,
  },
  eslint: {
    ignoreDuringBuilds: false,
  },
  // CDN: Serve _next/static assets from CDN when configured
  ...(cdnUrl ? { assetPrefix: cdnUrl } : {}),
  // output: 'standalone' nur für Self-Hosting (Docker, VPS) - nicht auf Vercel
  // Vercel hat eine eigene Build-Pipeline, die mit standalone kollidieren kann
  ...(process.env.NODE_ENV === 'production' && !process.env.VERCEL ? { output: 'standalone' } : {}),
  // Turbopack hat Probleme mit build-manifest - verwende Webpack
  // PERFORMANCE: Image optimization
  images: {
    formats: ['image/avif', 'image/webp'],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048, 3840],
    imageSizes: [16, 32, 48, 64, 96, 128, 256, 384],
    minimumCacheTTL: 60,
    dangerouslyAllowSVG: true,
    contentSecurityPolicy: "default-src 'self'; script-src 'none'; sandbox;",
    // CDN: Allow images from CDN domain
    ...(cdnUrl ? { remotePatterns: [{ protocol: 'https', hostname: new URL(cdnUrl).hostname }] } : {}),
  },
  
  webpack: (config, { isServer, dev }) => {
    // Für lokale File-Links - Symlinks auflösen
    config.resolve.symlinks = true;
    
    // Module Resolution verbessern für lokale Packages
    config.resolve.modules = [
      'node_modules',
      ...(config.resolve.modules || []),
    ];
    
    // Alias für bessere Resolution
    config.resolve.alias = {
      ...config.resolve.alias,
      '@gkeferstein/design': path.resolve(__dirname, 'node_modules/@gkeferstein/design'),
    };
    
    // PERFORMANCE: Bundle optimization
    if (!dev && !isServer) {
      config.optimization = {
        ...config.optimization,
        splitChunks: {
          chunks: 'all',
          cacheGroups: {
            default: false,
            vendors: false,
            // Vendor chunks
            react: {
              name: 'react',
              chunks: 'all',
              test: /[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/,
              priority: 40,
            },
            clerk: {
              name: 'clerk',
              chunks: 'all',
              test: /[\\/]node_modules[\\/]@clerk[\\/]/,
              priority: 30,
            },
            tanstack: {
              name: 'tanstack',
              chunks: 'all',
              test: /[\\/]node_modules[\\/]@tanstack[\\/]/,
              priority: 30,
            },
            ui: {
              name: 'ui',
              chunks: 'all',
              test: /[\\/]node_modules[\\/](@radix-ui|class-variance-authority|clsx|tailwind-merge)[\\/]/,
              priority: 20,
            },
            // Shared chunks
            commons: {
              name: 'commons',
              minChunks: 2,
              chunks: 'all',
              priority: 10,
              reuseExistingChunk: true,
            },
          },
        },
      };
    }
    
    // FIX: Optimize webpack output to prevent syntax errors in dev mode
    if (dev && !isServer) {
      config.optimization = {
        ...config.optimization,
        minimize: false, // Disable minification in dev mode to prevent syntax errors
      };
    }
    
    return config;
  },
  // Environment variables - WICHTIG: Für Middleware-Zugriff
  env: {
    NEXT_PUBLIC_AUTH_MOJO_URL: process.env.NEXT_PUBLIC_AUTH_MOJO_URL || 'http://localhost:3010',
  },
  // Proxy API requests to backend (development)
  async rewrites() {
    // In production, API requests are handled by Traefik/nginx
    // Only use rewrites in development
    if (process.env.NODE_ENV === 'development') {
      return [
        {
          source: '/api/:path*',
          destination: 'http://localhost:3000/api/:path*',
        },
      ];
    }
    return [];
  },
  // Security Headers: CSP is now handled dynamically in middleware.ts with per-request nonces.
  // Only non-CSP security headers are set here (static headers).
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
    ];
  },
};

export default nextConfig;
