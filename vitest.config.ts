import { resolve } from "node:path";
import { defineConfig } from "vitest/config";

const testFiles = ["app/**/*.{test,spec}.{ts,tsx}", "scripts/**/*.test.mjs"];

export default defineConfig({
  resolve: {
    alias: {
      "cloudflare:workers": resolve(
        import.meta.dirname,
        "./app/test/cloudflare-workers.ts",
      ),
    },
  },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./app/test/setup.ts"],
    // antd + jsdom renders are slow when the whole suite runs in parallel.
    testTimeout: 15000,
    include: testFiles,
    coverage: {
      provider: "v8",
      reporter: ["text", "lcov"],
      exclude: [...testFiles, "app/test/**"],
    },
  },
});
