import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  allowedDevOrigins: [
    "titanium-arising-language-wild.trycloudflare.com",
  ],

  turbopack: {
    root: path.resolve(__dirname),
  },
};

export default nextConfig;