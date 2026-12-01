import { afterEach, expect, it, vi } from "vitest";

const config = vi.hoisted(() => ({ provider: "smtp" }));

vi.mock("cloudflare:workers", () => ({
  env: {
    get EMAIL_PROVIDER() {
      return config.provider;
    },
  },
}));

import { loader } from "./docs";

afterEach(() => vi.unstubAllEnvs());

it.each([
  { dev: true, provider: "console", interactive: true },
  { dev: true, provider: "smtp", interactive: false },
  { dev: false, provider: "console", interactive: false },
])(
  "serves Swagger UI (dev=$dev, email=$provider)",
  async ({ dev, provider, interactive }) => {
    vi.stubEnv("DEV", dev);
    config.provider = provider;

    const response = loader();
    expect(response.headers.get("Content-Type")).toBe(
      "text/html; charset=utf-8",
    );
    const html = await response.text();
    expect(html).toContain('url: "/api/docs/openapi.json"');
    expect(html).toContain("validatorUrl: null");
    expect(html).toContain(
      `supportedSubmitMethods: ${interactive ? '["get","post"]' : "[]"}`,
    );
  },
);
