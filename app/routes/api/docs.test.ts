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
      `supportedSubmitMethods: ${interactive ? '["get","post","put"]' : "[]"}`,
    );
  },
);

it("documents the Résumé endpoints in the generated spec", async () => {
  const { execFileSync } = await import("node:child_process");
  const { readFileSync } = await import("node:fs");
  execFileSync(process.execPath, [
    "--import",
    "tsx",
    "scripts/generate-openapi.mjs",
  ]);
  const spec = JSON.parse(readFileSync("public/api/docs/openapi.json", "utf8"));
  expect(spec.tags.map((tag: { name: string }) => tag.name)).toContain(
    "Résumé",
  );
  expect(spec.paths["/api/resume/sections/{section}"].put).toBeDefined();
  expect(
    Object.keys(spec.paths).filter((p) => p.startsWith("/api/resume")),
  ).toHaveLength(7);
}, 30_000);
