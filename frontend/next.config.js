/** @type {import('next').NextConfig} */
const nextConfig = {
  async rewrites() {
    // Same-origin proxy: browsers never need cross-site cookies or CORS.
    return [{ source: '/backend/:path*', destination: 'http://backend/:path*' }];
  },
};
module.exports = nextConfig;
