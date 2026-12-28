import type { NextConfig } from "next";
const config: NextConfig = {
  devIndicators: false,
  serverExternalPackages: ["onnxruntime-node", "sharp"],
  outputFileTracingIncludes: {
    "/api/scan": [
      "./models/vision.onnx",
      "./node_modules/onnxruntime-node/bin/napi-v3/" +
        process.platform +
        "/" +
        process.arch +
        "/*",
    ],
  },
  outputFileTracingExcludes: {
    "/api/scan": [
      "./node_modules/onnxruntime-node/bin/napi-v3/win32/**",
      "./node_modules/onnxruntime-node/bin/napi-v3/linux/arm64/**",
      "./node_modules/onnxruntime-node/bin/napi-v3/**/libonnxruntime_providers_cuda.so",
      ...(process.platform === "linux"
        ? ["./node_modules/onnxruntime-node/bin/napi-v3/darwin/**"]
        : []),
    ],
  },
};
export default config;
