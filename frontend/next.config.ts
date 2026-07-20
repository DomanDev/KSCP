import type {
  NextConfig,
} from "next";

import path from "path";

const API_PROXY_TARGET =
  process.env.API_PROXY_TARGET ??
  "http://127.0.0.1:8000";

const nextConfig: NextConfig = {
  allowedDevOrigins: [
      "titanium-arising-language-wild.trycloudflare.com",
    ],

  turbopack: {
    root: path.resolve(
      __dirname
    ),
  },

  async rewrites() {
    return [
      {
        source:
          "/api/:path*",
        destination:
          `${API_PROXY_TARGET}/api/:path*`,
      },
    ];
  },
};

export default nextConfig;