import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // The Quran listener runs on the server (src/app/api/listen) with the
  // model file in models/. Only the Linux build of the runtime is shipped.
  serverExternalPackages: ["onnxruntime-node"],
  outputFileTracingIncludes: {
    "/api/listen": [
      "./models/quran-asr-tiny/model.int8.onnx",
      "./node_modules/onnxruntime-node/bin/napi-v6/linux/x64/**",
    ],
  },
  outputFileTracingExcludes: {
    "/api/listen": [
      "node_modules/onnxruntime-node/bin/napi-v6/win32/**",
      "node_modules/onnxruntime-node/bin/napi-v6/darwin/**",
      "node_modules/onnxruntime-node/bin/napi-v6/linux/arm64/**",
    ],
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
