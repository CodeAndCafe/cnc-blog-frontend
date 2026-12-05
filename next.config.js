/** @type {import('next').NextConfig} */
/* tslint:disable no-var-requires */
const path = require('path');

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
  // Enable standalone output for Docker (all URLs resolved at container runtime via /runtime-env.js)
  output: 'standalone',
  // Image domains for avatars and API-hosted uploads
  images: {
    remotePatterns: [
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
};

module.exports = nextConfig;
