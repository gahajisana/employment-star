import type { Config } from "@react-router/dev/config";

export default {
  ssr: true,
  // No prerendering: static pages skip the Worker, and with it the HTTPS redirect.
} satisfies Config;
