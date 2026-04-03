import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Allow HMR from local network (WSL/VM dev environments)
  allowedDevOrigins: ["172.24.224.1"],

  // Silence workspace root warning — this project's lockfile is the correct one
  turbopack: {
    root: __dirname,
  },
};

export default nextConfig;
