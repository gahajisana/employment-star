import { type } from "arktype";
import { RouterContextProvider } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { classesContracts } from "../../../classes/classes.contracts";
import { createTestD1 } from "../../../test/d1";

const state = vi.hoisted(() => ({ db: null as unknown as D1Database }));
vi.mock("cloudflare:workers", () => ({
  env: {
    get DB() {
      return state.db;
    },
    SESSION_SECRET: "test-session-secret-0123456789",
  },
}));

import { createUserSessionHeader } from "../../../lib/auth/session.server";
import { loader as detailLoader } from "./detail";
import { action as listAction, loader as listLoader } from "./index";
import { action as progressAction } from "./progress";

const BASE = "https://example.com";
const CV = "cv-yang-dibaca-recruiter";

// Loose JSON body: contracts do the real shape checks.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Res = Omit<Response, "json"> & { json(): Promise<any> };

function call(
  fn: unknown,
  path: string,
  params: Record<string, string>,
  init: RequestInit = {},
): Promise<Res> {
  const request = new Request(`${BASE}${path}`, init);
  return (fn as (a: unknown) => Promise<Res>)({
    request,
    params,
    context: new RouterContextProvider(),
    url: new URL(request.url),
    pattern: path,
  });
}

let cookie = "";
beforeEach(async () => {
  state.db = createTestD1();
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

const put = (body: unknown, withCookie = true): RequestInit => ({
  method: "PUT",
  headers: {
    "Content-Type": "application/json",
    ...(withCookie ? { Cookie: cookie } : {}),
  },
  body: JSON.stringify(body),
});
const progress = (n: string, init: RequestInit) =>
  call(
    progressAction,
    `/api/classes/${CV}/chapters/${n}/progress`,
    {
      classId: CV,
      chapter: n,
    },
    init,
  );

describe("classes API", () => {
  it("lists classes publicly", async () => {
    const res = await call(listLoader, "/api/classes", {});
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(
      classesContracts.listClasses.responses[200](body),
    ).not.toBeInstanceOf(type.errors);
    expect(body.classes[0].done).toBeNull();
    expect(
      (await call(listAction, "/api/classes", {}, { method: "POST" })).status,
    ).toBe(405);
  });

  it("hides locked chapter content from guests only", async () => {
    const guest = await (
      await call(detailLoader, `/api/classes/${CV}`, { classId: CV })
    ).json();
    expect(classesContracts.getClass.responses[200](guest)).not.toBeInstanceOf(
      type.errors,
    );
    expect(guest.class.chapters[2]).not.toHaveProperty("body");
    const member = await (
      await call(
        detailLoader,
        `/api/classes/${CV}`,
        { classId: CV },
        {
          headers: { Cookie: cookie },
        },
      )
    ).json();
    expect(member.class.chapters[2]).toHaveProperty("body");
    expect(
      (await call(detailLoader, "/api/classes/nope", { classId: "nope" }))
        .status,
    ).toBe(404);
  });

  it("saves progress for a signed-in user", async () => {
    expect((await progress("3", put({ done: true }, false))).status).toBe(401);
    expect((await progress("3", put({ done: "yes" }))).status).toBe(400);
    expect((await progress("99", put({ done: true }))).status).toBe(404);
    const res = await progress("3", put({ done: true }));
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(
      classesContracts.setProgress.responses[200](body),
    ).not.toBeInstanceOf(type.errors);
    expect(body).toMatchObject({ done: 1, total: 8 });
  });
});
