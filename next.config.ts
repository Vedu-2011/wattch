import type { NextConfig } from "next";
import { securityHeaders } from "./src/lib/securityHeaders";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  headers: async () => [{ source: "/:path*", headers: securityHeaders(process.env.NODE_ENV === "development") }],
  cacheComponents: true,
  // plan pages show the label text the reader saw, read from disk at request time
  outputFileTracingIncludes: { "/plan/*": ["./data/text/**/*", "./data/text-dallas/**/*"] },
  partialPrefetching: true,
  // browsers ask for /favicon.ico on their own; send them to the real icon instead of a 404
  async redirects() {
    return [
      { source: "/favicon.ico", destination: "/icon.svg", permanent: true },
      // the Spanish home lives at /es; ?lang=es works on every other page, so make it work on the home page too
      { source: "/", has: [{ type: "query", key: "lang", value: "es" }], destination: "/es", permanent: false },
    ];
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
