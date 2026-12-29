import { httpsRedirect } from "@employment-star/db/https";
import { expect, it } from "vitest";

it("sends plain HTTP to the same address on HTTPS", () => {
  const response = httpsRedirect(
    new Request("http://example.com/en/jobs?page=2", { method: "POST" }),
  );
  expect(response?.status).toBe(308);
  expect(response?.headers.get("Location")).toBe(
    "https://example.com/en/jobs?page=2",
  );
});

it.each([
  "https://example.com/en",
  "http://localhost:5173/en",
  "http://127.0.0.1:4173/en",
  "http://[::1]:4173/en",
])("leaves %s alone", (url) => {
  expect(httpsRedirect(new Request(url))).toBeNull();
});
