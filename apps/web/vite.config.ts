import { reactRouter } from "@react-router/dev/vite";
import { cloudflare } from "@cloudflare/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [
    cloudflare({
      viteEnvironment: { name: "ssr" },
      // Share the local D1 state with apps/employer so a job posted in one
      // dev server is immediately visible in the other.
      persistState: { path: "../../.wrangler/state" },
    }),
    tailwindcss(),
    reactRouter(),
  ],
  resolve: {
    tsconfigPaths: true,
  },
  // Pre-bundle dayjs (antd DatePicker) so Vite doesn't re-optimize mid-session
  // and load a second React copy ("Invalid hook call").
  optimizeDeps: {
    include: ["dayjs"],
  },
});
