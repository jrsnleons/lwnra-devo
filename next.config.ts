import path from "node:path";
import type { NextConfig } from "next";
import withPWAInit from "@ducanh2912/next-pwa";

const withPWA = withPWAInit({
  dest: "public",
  disable: process.env.NODE_ENV === "development",
  register: true,
  cacheOnFrontEndNav: true,
  aggressiveFrontEndNavCaching: true,
  // Reloading when the connection returns would throw a reader off their place.
  reloadOnOnline: false,
  fallbacks: {
    document: "/~offline",
  },
  customWorkerSrc: "worker",
  extendDefaultRuntimeCaching: true,
  workboxOptions: {
    exclude: [
      /\/_next\/static\/.*(?<!\.p)\.woff2/,
      /\.map$/,
      /^manifest.*\.js$/,
      /_buildManifest\.js$/,
      /_ssgManifest\.js$/,
    ],
    runtimeCaching: [
      {
        urlPattern: /^https:\/\/.*\.r2\.dev\/.*/,
        handler: "NetworkOnly",
      },
      {
        // Audio Worker (direct R2 binding) — never let Workbox cache it.
        urlPattern: /^https:\/\/.*\.workers\.dev\/.*/,
        handler: "NetworkOnly",
      },
      {
        urlPattern: /\.(?:mp3|wav|ogg)(?:\?.*)?$/,
        handler: "NetworkOnly",
      },
    ],
  },
});

const nextConfig: NextConfig = {
  // Explicitly declare Turbopack as the bundler to suppress the
  // webpack-config conflict warning from @ducanh2912/next-pwa
  turbopack: {},
  // Keeps page refreshes (revalidateTag/revalidatePath) in sync across the
  // several Node processes Hostinger runs. See cache-handler.cjs.
  cacheHandler: path.join(process.cwd(), 'cache-handler.cjs'),
  // The share-image route reads its fonts from disk.
  outputFileTracingIncludes: {
    '/api/og': ['./public/fonts/**/*'],
  },
  async redirects() {
    return [
      {
        // Devotional links used to be `/?id=…`; those pages had to be rendered on
        // every visit. Each devotional now has a pre-built page at /d/[id].
        source: '/',
        has: [{ type: 'query', key: 'id', value: '(?<id>.+)' }],
        destination: '/d/:id',
        permanent: true,
      },
    ];
  },
};

export default withPWA(nextConfig);
