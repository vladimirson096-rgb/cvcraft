import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  // PDF export runs headless Chromium in the route handler and reads fonts from disk
  serverExternalPackages: ["puppeteer-core", "@sparticuz/chromium"],
  outputFileTracingIncludes: { "/api/export/pdf": ["./public/fonts/**/*", "./node_modules/@sparticuz/chromium/bin/**"] },
  partialPrefetching: true,
  // fonts are used by sandboxed previews (opaque origin) and exported/published sites
  async headers() {
    return [{ source: "/fonts/:path*", headers: [{ key: "Access-Control-Allow-Origin", value: "*" }, { key: "Cache-Control", value: "public, max-age=31536000, immutable" }] }];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
