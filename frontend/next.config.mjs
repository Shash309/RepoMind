/** @type {import('next').NextConfig} */
const nextConfig = {
  // Act Mode requests can outlast the default 30s proxy timeout
  experimental: { proxyTimeout: 300_000 },
  async rewrites() {
    return [
      {
        source: '/api/:path*',
        destination: 'http://localhost:3001/api/:path*',
      },
    ];
  },
};

export default nextConfig;
