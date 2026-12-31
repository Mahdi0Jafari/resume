/** @type {import('next').NextConfig} */
const nextConfig = {
  output: 'standalone',
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'najvagram.ir',
        pathname: '/**',
      },
    ],
  },
  async headers() {
    return [
      {
        // The character's layers. Raise the ?v= in Character.tsx when the art changes.
        source: '/images/character/:path*',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }],
      },
      {
        // The owner's panel: never framed, never leaks its address.
        source: '/admin/:path*',
        headers: [
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'no-referrer' },
          { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
        ],
      },
    ]
  },
  async rewrites() {
    // In production the proxy sends /api to FastAPI; do the same locally.
    if (process.env.NODE_ENV !== 'development') return []
    const target = process.env.DEV_API_URL || 'http://127.0.0.1:8000'
    return [{ source: '/api/v1/:path*', destination: `${target}/api/v1/:path*` }]
  },
}

module.exports = nextConfig
