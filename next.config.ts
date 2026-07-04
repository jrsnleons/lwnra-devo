import type { NextConfig } from "next";
import withPWAInit from "@ducanh2912/next-pwa";

const withPWA = withPWAInit({
  dest: "public",
  disable: process.env.NODE_ENV === "development",
  register: true,
  cacheOnFrontEndNav: true,
  aggressiveFrontEndNavCaching: true,
  reloadOnOnline: true,
  fallbacks: {
    document: "/~offline",
  },
  customWorkerSrc: "worker",
  extendDefaultRuntimeCaching: true,
  workboxOptions: {
    runtimeCaching: [
      {
        urlPattern: /^https:\/\/.*\.r2\.dev\/.*/,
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
};

export default withPWA(nextConfig);
