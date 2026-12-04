import { setTimeout as delay } from "node:timers/promises";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { smokeApiDocs } from "./smoke-api-docs.mjs";

vi.mock("node:timers/promises", () => ({ setTimeout: vi.fn() }));

const base = "https://worker.example";
const cssPath = "/api/docs/assets/swagger-ui.css";
const missing = () => new Response("Not found", { status: 404 });

function stubDocs(stylesheet) {
  const request = vi.fn(async (url) => {
    switch (url.pathname) {
      case "/api/docs":
        return new Response('<div id="swagger-ui"></div>', {
          headers: { "Content-Type": "text/html" },
        });
      case "/api/docs/openapi.json":
        return Response.json({
          openapi: "3.1.0",
          paths: {
            "/api/auth/send-code": { post: {} },
            "/api/auth/verify": { post: {} },
            "/api/auth/logout": { post: {} },
            "/api/auth/session": { get: {} },
            "/api/jobs": { get: {} },
            "/api/jobs/{jobId}": { get: {} },
          },
        });
      case "/api/docs/assets/swagger-ui-bundle.js":
        return new Response("", {
          headers: { "Content-Type": "application/javascript" },
        });
      case cssPath:
        return stylesheet();
      default:
        throw new Error(`Unexpected request: ${url}`);
    }
  });
  vi.stubGlobal("fetch", request);
  return request;
}

beforeEach(() => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "log").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

it("waits for a Swagger asset that returns 404 while the docs page is ready", async () => {
  const stylesheet = vi
    .fn(() => new Response("", { headers: { "Content-Type": "text/css" } }))
    .mockImplementationOnce(missing);
  const request = stubDocs(stylesheet);

  await smokeApiDocs(base, { waitForRollout: true });

  expect(stylesheet).toHaveBeenCalledTimes(2);
  expect(request).toHaveBeenCalledTimes(5);
  expect(delay).toHaveBeenCalledExactlyOnceWith(2_000);
});

it("fails when an asset is still missing after the rollout retries", async () => {
  const stylesheet = vi.fn(missing);
  stubDocs(stylesheet);

  await expect(smokeApiDocs(base, { waitForRollout: true })).rejects.toThrow(
    `${base}${cssPath} should return HTTP 200`,
  );
  expect(stylesheet).toHaveBeenCalledTimes(11);
  expect(delay).toHaveBeenCalledTimes(10);
});

it("fails immediately on 404 without rollout mode", async () => {
  const stylesheet = vi.fn(missing);
  stubDocs(stylesheet);

  await expect(smokeApiDocs(base)).rejects.toThrow(
    `${base}${cssPath} should return HTTP 200`,
  );
  expect(stylesheet).toHaveBeenCalledTimes(1);
  expect(delay).not.toHaveBeenCalled();
});

it("still rejects incorrect content types in rollout mode", async () => {
  stubDocs(() => new Response("not CSS"));

  await expect(smokeApiDocs(base, { waitForRollout: true })).rejects.toThrow(
    `${base}${cssPath} content type`,
  );
  expect(delay).not.toHaveBeenCalled();
});
