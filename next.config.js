/** @type {import('next').NextConfig} */
/* tslint:disable no-var-requires */
const path = require('path');

const NOINDEX_HEADER = {
  key: 'X-Robots-Tag',
  value: 'noindex, nofollow',
};

const NOINDEX_SOURCES = [
  '/login',
  '/create-account',
  '/forgot-password',
  '/auth/:path*',
  '/new-post',
  '/cv-studio',
  '/interviews',
  '/interviews/:path*',
  '/messenger',
  '/messenger/:path*',
  '/api/:path*',
  '/runtime-env.js',
];

const nextConfig = {
  reactStrictMode: false,
  swcMinify: true,
  poweredByHeader: false,
  sassOptions: {
    includePaths: [path.join(__dirname, 'styles')],
  },
  experimental: {
    typedRoutes: false,
  },
  // Enable standalone output for Docker (all URLs resolved at container runtime)
  output: 'standalone',
  // Image domains for avatars, brand media, and API-hosted uploads
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'api.codeandcafe.com',
      },
      {
        protocol: 'https',
        hostname: 'codeandcafe.com',
      },
      {
        protocol: 'https',
        hostname: '**',
      },
      {
        protocol: 'http',
        hostname: 'localhost',
      },
    ],
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
        ],
      },
      ...NOINDEX_SOURCES.map((source) => ({
        source,
        headers: [NOINDEX_HEADER],
      })),
      {
        source: '/brand/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
        ],
      },
      {
        source: '/icons/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
        ],
      },
    ];
  },
  async redirects() {
    return [
      {
        source: '/:path*',
        has: [
          {
            type: 'host',
            value: 'www.codeandcafe.com',
          },
        ],
        destination: 'https://codeandcafe.com/:path*',
        statusCode: 301,
      },
    ];
  },
};

module.exports = nextConfig;
