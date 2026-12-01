import assert from "node:assert/strict";

const base = process.argv[2];
assert(base, "Usage: npm run docs:smoke -- <base-url>");

async function get(path, mediaType) {
  const url = new URL(path, base);
  const response = await fetch(url, {
    redirect: "error",
    signal: AbortSignal.timeout(15_000),
  });
  assert.equal(response.status, 200, `${url} should return HTTP 200`);
  assert.match(
    response.headers.get("Content-Type") ?? "",
    mediaType,
    `${url} content type`,
  );
  return response;
}

const [page, definition, css, js] = await Promise.all([
  get("/api/docs", /^text\/html\b/i),
  get("/api/docs/openapi.json", /^application\/json\b/i),
  get("/api/docs/assets/swagger-ui.css", /^text\/css\b/i),
  get(
    "/api/docs/assets/swagger-ui-bundle.js",
    /^(?:application|text)\/(?:javascript|ecmascript)\b/i,
  ),
]);

assert.match(await page.text(), /id="swagger-ui"/);
const spec = await definition.json();
assert.match(spec.openapi, /^3\.1\./);
for (const [name, method] of [
  ["send-code", "post"],
  ["verify", "post"],
  ["logout", "post"],
  ["session", "get"],
]) {
  assert.ok(
    spec.paths[`/api/auth/${name}`]?.[method],
    `Missing ${method} /api/auth/${name}`,
  );
}
await Promise.all([css.body?.cancel(), js.body?.cancel()]);
console.log(
  `Swagger UI, OpenAPI spec, and assets OK at ${new URL("/api/docs", base)}`,
);
