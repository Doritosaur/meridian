import type { NextConfig } from "next";

// Backend (Bun/Express) origin. /api is proxied through Next; socket.io connects
// directly to NEXT_PUBLIC_API_URL because Vercel can't proxy WebSockets.
const BACKEND_URL = (process.env.BACKEND_URL || "http://localhost:3000").replace(/\/$/, "");

const nextConfig: NextConfig = {
  reactStrictMode: true,
  turbopack: { root: __dirname },
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${BACKEND_URL}/api/:path*` }];
  },
};

export default nextConfig;
