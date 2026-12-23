import assert from "node:assert/strict";
import { setTimeout as delay } from "node:timers/promises";

async function get(url, mediaType, maxAttempts) {
  for (let attempt = 1; ; attempt++) {
    const response = await fetch(url, {
      redirect: "error",
      signal: AbortSignal.timeout(15_000),
    });
    // An edge still serving the previous Worker version can return a 404
    // for a newly deployed route or asset even when the home page is ready.
    if (response.status === 404 && attempt < maxAttempts) {
      await response.body?.cancel();
      console.warn(
        `${url} returned HTTP 404; retrying in 2s (${attempt}/${maxAttempts - 1})`,
      );
      await delay(2_000);
      continue;
    }
    assert.equal(response.status, 200, `${url} should return HTTP 200`);
    assert.match(
      response.headers.get("Content-Type") ?? "",
      mediaType,
      `${url} content type`,
    );
    return response;
  }
}

export async function smokeApiDocs(base, { waitForRollout = false } = {}) {
  const maxAttempts = waitForRollout ? 11 : 1;
  const check = (path, mediaType) =>
    get(new URL(path, base), mediaType, maxAttempts);
  const [page, definition, css, js] = await Promise.all([
    check("/api/docs", /^text\/html\b/i),
    check("/api/docs/openapi.json", /^application\/json\b/i),
    check("/api/docs/assets/swagger-ui.css", /^text\/css\b/i),
    check(
      "/api/docs/assets/swagger-ui-bundle.js",
      /^(?:application|text)\/(?:javascript|ecmascript)\b/i,
    ),
  ]);

  assert.match(await page.text(), /id="swagger-ui"/);
  const spec = await definition.json();
  assert.match(spec.openapi, /^3\.1\./);
  for (const [path, method] of [
    ["/api/auth/send-code", "post"],
    ["/api/auth/verify", "post"],
    ["/api/auth/logout", "post"],
    ["/api/auth/session", "get"],
    ["/api/jobs", "get"],
    ["/api/jobs/{jobId}", "get"],
  ]) {
    assert.ok(spec.paths[path]?.[method], `Missing ${method} ${path}`);
  }
  await Promise.all([css.body?.cancel(), js.body?.cancel()]);
  console.log(
    `Swagger UI, OpenAPI spec, and assets OK at ${new URL("/api/docs", base)}`,
  );
}

if (import.meta.main) {
  const [base, option] = process.argv.slice(2);
  assert(
    base && (option === undefined || option === "--wait-for-rollout"),
    "Usage: npm run docs:smoke -- <base-url> [--wait-for-rollout]",
  );
  await smokeApiDocs(base, { waitForRollout: option === "--wait-for-rollout" });
}
