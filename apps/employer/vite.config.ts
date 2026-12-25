import { reactRouter } from "@react-router/dev/vite";
import { cloudflare } from "@cloudflare/vite-plugin";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [
    cloudflare({
      viteEnvironment: { name: "ssr" },
      // Share the local D1 state with apps/web so jobs posted here show up
      // on the seeker site during `npm run dev`.
      persistState: { path: "../../.wrangler/state" },
    }),
    reactRouter(),
  ],
  resolve: {
    tsconfigPaths: true,
  },
  server: {
    port: 5174,
    strictPort: true,
  },
});
