import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Next 16 blocks cross-origin dev resources by default. Allow 127.0.0.1
  // alongside the implicit `localhost` so `next dev` works regardless of
  // which hostname the browser uses.
  allowedDevOrigins: ["127.0.0.1", "localhost"],
};

export default nextConfig;
