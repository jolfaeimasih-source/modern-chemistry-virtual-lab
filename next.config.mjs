/** @type {import('next').NextConfig} */
const nextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{
      source: '/:path*',
      headers: [{
        key: 'Permissions-Policy',
        value: 'loopback-network=(self)',
      }],
    }];
  },
};

export default nextConfig;
