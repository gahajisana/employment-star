import { type } from "arktype";
import { RouterContextProvider } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { matchingContracts } from "../../matching/matching.contracts";
import { createTestJobCatalog } from "../../test/jobs";

const state = vi.hoisted(() => ({ db: null as unknown as D1Database }));
vi.mock("cloudflare:workers", () => ({
  env: {
    get DB() {
      return state.db;
    },
    SESSION_SECRET: "test-session-secret-0123456789",
  },
}));

import { createDb } from "../../db/index.server";
import { createUserSessionHeader } from "../../lib/auth/session.server";
import { saveJobIntention, saveSection } from "../../resume/resume.server";
import { action, loader } from "./recommendations";

const BASE = "https://example.com";

function call(fn: unknown, init: RequestInit = {}) {
  const request = new Request(`${BASE}/api/recommendations`, init);
  return (fn as (a: unknown) => Promise<Response>)({
    request,
    params: {},
    context: new RouterContextProvider(),
    url: new URL(request.url),
    pattern: "/api/recommendations",
  });
}

let cookie = "";
beforeEach(async () => {
  state.db = await createTestJobCatalog();
  await state.db
    .prepare(
      "INSERT INTO users (id, preferred_lang, created_at, updated_at) VALUES ('A', 'en', 1, 1)",
    )
    .run();
  cookie = (
    await createUserSessionHeader(
      new Request(BASE),
      { DB: state.db, SESSION_SECRET: "test-session-secret-0123456789" },
      "A",
    )
  ).split(";")[0];
});

describe("GET /api/recommendations", () => {
  it("401 when signed out", async () => {
    const res = await call(loader);
    expect(res.status).toBe(401);
    expect(
      matchingContracts.getRecommendations.responses[401](await res.json()),
    ).not.toBeInstanceOf(type.errors);
  });

  it("200 matches the contract", async () => {
    const db = createDb(state.db);
    await saveSection(
      db,
      "A",
      "professionalSkills",
      { entries: [{ name: "SQL", level: "advanced" }], none: false },
      0,
    );
    await saveJobIntention(db, "A", {
      expectedRole: "Staf Dukungan",
      salaryMin: null,
      salaryMax: null,
      province: "DKI Jakarta",
      city: "Jakarta Selatan",
      jobSeekingStatus: "lookingForAJob",
    });
    const res = await call(loader, { headers: { Cookie: cookie } });
    expect(res.status).toBe(200);
    const body = (await res.json()) as { items: unknown[] };
    expect(body.items.length).toBeGreaterThan(0);
    expect(
      matchingContracts.getRecommendations.responses[200](body),
    ).not.toBeInstanceOf(type.errors);
  });

  it("405 for other methods", async () => {
    const res = await call(action, { method: "POST" });
    expect(res.status).toBe(405);
  });
});
