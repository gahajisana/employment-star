import { reactRouter } from "@react-router/dev/vite";
import { cloudflare } from "@cloudflare/vite-plugin";
import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [
    cloudflare({ viteEnvironment: { name: "ssr" } }),
    tailwindcss(),
    reactRouter(),
  ],
  resolve: {
    tsconfigPaths: true,
  },
  // Pre-bundle dayjs (antd DatePicker) so Vite doesn't re-optimize mid-session
  // and load a second React copy ("Invalid hook call") in dev.
  optimizeDeps: {
    include: ["dayjs"],
  },
});
