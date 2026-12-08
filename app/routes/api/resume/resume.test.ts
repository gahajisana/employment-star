import { RouterContextProvider } from "react-router";
import { type } from "arktype";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { resumeContracts } from "../../../resume/resume.contracts";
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
import {
  action as applyCheckAction,
  loader as applyCheckLoader,
} from "./apply-check";
import { action as indexAction, loader as indexLoader } from "./index";
import {
  action as intentionAction,
  loader as intentionLoader,
} from "./job-intention";
import {
  action as sectionAction,
  loader as sectionLoader,
} from "./sections.$section";
import {
  action as versionAction,
  loader as versionLoader,
} from "./versions.$number";
import {
  action as restoreAction,
  loader as restoreLoader,
} from "./versions.$number.restore";
import { action as versionsAction, loader as versionsLoader } from "./versions";

const BASE = "https://example.com";
const edu = (major: string) => ({
  entries: [
    {
      institution: "Universitas Indonesia",
      degree: "bachelorSDegree",
      major,
      start: "2020-09",
      end: "2024-06",
      gpa: 3.5,
    },
  ],
  none: false,
});
const intention = {
  expectedRole: "Frontend Developer",
  salaryMin: null,
  salaryMax: null,
  province: "DKI Jakarta",
  city: "Jakarta Selatan",
  jobSeekingStatus: "lookingForAJob",
};

// Loose JSON body type: contracts do the real shape checks.
type Res = Omit<Response, "json"> & {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  json(): Promise<any>;
};

async function call(
  fn: unknown,
  path: string,
  params: Record<string, string>,
  init: RequestInit & { cookie?: string } = {},
): Promise<Res> {
  const { cookie, ...rest } = init;
  const request = new Request(`${BASE}${path}`, {
    ...rest,
    headers: {
      ...(rest.body ? { "Content-Type": "application/json" } : {}),
      ...(rest.headers as Record<string, string> | undefined),
      ...(cookie ? { Cookie: cookie } : {}),
    },
  });
  return (fn as (a: unknown) => Promise<Response> | Response)({
    request,
    params,
    context: new RouterContextProvider(),
    url: new URL(request.url),
    pattern: path,
  });
}

const put = (cookie: string, body: unknown) => ({
  method: "PUT",
  cookie,
  body: typeof body === "string" ? body : JSON.stringify(body),
});

let cookie = "";
let otherCookie = "";
async function signIn(id: string) {
  await state.db
    .prepare(
      "INSERT INTO users (id, preferred_lang, created_at, updated_at) VALUES (?, 'en', 1, 1)",
    )
    .bind(id)
    .run();
  const header = await createUserSessionHeader(
    new Request(BASE),
    { DB: state.db, SESSION_SECRET: "test-session-secret-0123456789" },
    id,
  );
  return header.split(";")[0];
}

beforeEach(async () => {
  state.db = createTestD1();
  cookie = await signIn("A");
  otherCookie = await signIn("B");
});

const saveEdu = (c: string, major: string, baseVersion: number) =>
  call(
    sectionAction,
    "/api/resume/sections/education",
    { section: "education" },
    put(c, { data: edu(major), baseVersion }),
  );

describe("resume API", () => {
  it("returns 401 for guests on all 7 routes", async () => {
    const res = await Promise.all([
      call(indexLoader, "/api/resume", {}),
      call(
        sectionAction,
        "/api/resume/sections/education",
        { section: "education" },
        { method: "PUT", body: "{}" },
      ),
      call(
        intentionAction,
        "/api/resume/job-intention",
        {},
        { method: "PUT", body: "{}" },
      ),
      call(versionsLoader, "/api/resume/versions", {}),
      call(versionLoader, "/api/resume/versions/1", { number: "1" }),
      call(
        restoreAction,
        "/api/resume/versions/1/restore",
        { number: "1" },
        { method: "POST", body: "{}" },
      ),
      call(applyCheckLoader, "/api/resume/apply-check", {}),
    ]);
    for (const r of res) {
      expect(r.status).toBe(401);
      expect(r.headers.get("Cache-Control")).toBe("no-store");
      expect(await r.json()).toEqual({
        ok: false,
        status: 401,
        code: "UNAUTHORIZED",
      });
    }
  });

  it("returns 405 on the wrong method", async () => {
    for (const r of [
      await indexAction(),
      await applyCheckAction(),
      await versionsAction(),
      await versionAction(),
      await sectionLoader(),
      await intentionLoader(),
      await restoreLoader(),
    ] as Response[]) {
      expect(r.status).toBe(405);
      expect(r.headers.get("Cache-Control")).toBe("no-store");
    }
    const r = await call(
      sectionAction,
      "/x",
      { section: "education" },
      { method: "POST", cookie, body: "{}" },
    );
    expect(r.status).toBe(405);
  });

  it("gets an empty resume matching the contract", async () => {
    const r = await call(indexLoader, "/api/resume", {}, { cookie });
    expect(r.status).toBe(200);
    expect(r.headers.get("Cache-Control")).toBe("no-store");
    const body = await r.json();
    expect(resumeContracts.getResume.responses[200](body)).not.toBeInstanceOf(
      type.errors,
    );
    expect(body.version).toBe(0);
  });

  it("saves, conflicts and validates a section", async () => {
    const ok = await saveEdu(cookie, "CS", 0);
    expect(ok.status).toBe(200);
    const okBody = await ok.json();
    expect(
      resumeContracts.saveSection.responses[200](okBody),
    ).not.toBeInstanceOf(type.errors);
    expect(okBody.version).toBe(1);

    const stale = await saveEdu(cookie, "Math", 0);
    expect(stale.status).toBe(409);
    expect(
      resumeContracts.saveSection.responses[409](await stale.json()),
    ).not.toBeInstanceOf(type.errors);

    const bad = await call(
      sectionAction,
      "/x",
      { section: "education" },
      put(cookie, { data: { entries: [{}], none: false }, baseVersion: 1 }),
    );
    expect(bad.status).toBe(400);
    const badBody = await bad.json();
    expect(
      resumeContracts.saveSection.responses[400](badBody),
    ).not.toBeInstanceOf(type.errors);
    expect(badBody).toMatchObject({ code: "VALIDATION_FAILED" });
    expect(badBody.errors).toBeTruthy();
  });

  it("rejects a non-JSON content type and an oversized Content-Length", async () => {
    const body = JSON.stringify({ data: edu("CS"), baseVersion: 0 });
    const plain = await call(
      sectionAction,
      "/x",
      { section: "education" },
      {
        ...put(cookie, body),
        headers: { "Content-Type": "text/plain" },
      },
    );
    expect(plain.status).toBe(400);
    const big = await call(
      sectionAction,
      "/x",
      { section: "education" },
      {
        ...put(cookie, body),
        headers: { "Content-Length": "70000" },
      },
    );
    expect(big.status).toBe(400);
  });

  it("accepts a JSON content type in any letter case", async () => {
    const res = await call(
      sectionAction,
      "/x",
      { section: "education" },
      {
        ...put(cookie, { data: edu("CS"), baseVersion: 0 }),
        headers: { "Content-Type": "Application/JSON; charset=UTF-8" },
      },
    );
    expect(res.status).toBe(200);
  });

  it("answers garbage bodies with 400, never 500", async () => {
    const bodies = [
      "not json",
      '"x"',
      "[]",
      "null",
      "{}",
      JSON.stringify({ data: edu("CS") }),
      JSON.stringify({ baseVersion: 0 }),
      JSON.stringify({ data: edu("CS"), baseVersion: "1" }),
      JSON.stringify({ data: edu("CS"), baseVersion: -1 }),
      JSON.stringify({ data: edu("CS"), baseVersion: 1.5 }),
      JSON.stringify({
        data: edu("CS"),
        baseVersion: 0,
        pad: "x".repeat(70000),
      }),
    ];
    for (const body of bodies) {
      const r = await call(
        sectionAction,
        "/x",
        { section: "education" },
        put(cookie, body),
      );
      expect(r.status, body.slice(0, 40)).toBe(400);
      expect(await r.json()).toMatchObject({
        code: "VALIDATION_FAILED",
        errors: { form: { key: "somethingWentWrong" } },
      });
    }
    for (const body of ["not json", "[]", "null", '"x"']) {
      const r = await call(intentionAction, "/x", {}, put(cookie, body));
      expect(r.status).toBe(400);
    }
    const r = await call(
      restoreAction,
      "/x",
      { number: "1" },
      { method: "POST", cookie, body: "{}" },
    );
    expect(r.status).toBe(400);
  });

  it("returns 404 for unknown sections and bad version numbers", async () => {
    const s = await call(
      sectionAction,
      "/x",
      { section: "photo" },
      put(cookie, { data: null, baseVersion: 0 }),
    );
    expect(s.status).toBe(404);
    expect(await s.json()).toEqual({
      ok: false,
      status: 404,
      code: "NOT_FOUND",
    });
    for (const n of ["abc", "-1", "1.5", "0", "99"]) {
      expect(
        (await call(versionLoader, "/x", { number: n }, { cookie })).status,
      ).toBe(404);
      expect(
        (
          await call(
            restoreAction,
            "/x",
            { number: n },
            {
              method: "POST",
              cookie,
              body: JSON.stringify({ baseVersion: 0 }),
            },
          )
        ).status,
      ).toBe(404);
    }
  });

  it("hides another user's versions", async () => {
    await saveEdu(cookie, "CS", 0);
    expect(
      (
        await call(
          versionLoader,
          "/x",
          { number: "1" },
          { cookie: otherCookie },
        )
      ).status,
    ).toBe(404);
    const restore = await call(
      restoreAction,
      "/x",
      { number: "1" },
      {
        method: "POST",
        cookie: otherCookie,
        body: JSON.stringify({ baseVersion: 0 }),
      },
    );
    expect(restore.status).toBe(404);
    const list = await call(versionsLoader, "/x", {}, { cookie: otherCookie });
    expect((await list.json()).versions).toEqual([]);
  });

  it("lists, reads and restores versions", async () => {
    await saveEdu(cookie, "CS", 0);
    await saveEdu(cookie, "Math", 1);
    const list = await call(versionsLoader, "/x", {}, { cookie });
    const listBody = await list.json();
    expect(
      resumeContracts.listVersions.responses[200](listBody),
    ).not.toBeInstanceOf(type.errors);
    expect(listBody.versions.map((v: { number: number }) => v.number)).toEqual([
      2, 1,
    ]);

    const one = await call(versionLoader, "/x", { number: "1" }, { cookie });
    const oneBody = await one.json();
    expect(
      resumeContracts.getVersion.responses[200](oneBody),
    ).not.toBeInstanceOf(type.errors);
    expect(oneBody.content.education.entries[0].major).toBe("CS");

    const restored = await call(
      restoreAction,
      "/x",
      { number: "1" },
      { method: "POST", cookie, body: JSON.stringify({ baseVersion: 2 }) },
    );
    expect(restored.status).toBe(200);
    const rb = await restored.json();
    expect(
      resumeContracts.restoreVersion.responses[200](rb),
    ).not.toBeInstanceOf(type.errors);
    expect(rb.version).toBe(3);
    const stale = await call(
      restoreAction,
      "/x",
      { number: "1" },
      { method: "POST", cookie, body: JSON.stringify({ baseVersion: 2 }) },
    );
    expect(stale.status).toBe(409);
  });

  it("saves the job intention and checks apply readiness", async () => {
    const before = await call(applyCheckLoader, "/x", {}, { cookie });
    const b = await before.json();
    expect(resumeContracts.applyCheck.responses[200](b)).not.toBeInstanceOf(
      type.errors,
    );
    expect(b).toMatchObject({ percent: 0, canApply: false });

    const bad = await call(
      intentionAction,
      "/x",
      {},
      put(cookie, { expectedRole: "" }),
    );
    expect(bad.status).toBe(400);
    expect(await bad.json()).toMatchObject({ code: "VALIDATION_FAILED" });

    const ok = await call(intentionAction, "/x", {}, put(cookie, intention));
    expect(ok.status).toBe(200);
    expect(
      resumeContracts.saveJobIntention.responses[200](await ok.json()),
    ).not.toBeInstanceOf(type.errors);

    const after = await (
      await call(applyCheckLoader, "/x", {}, { cookie })
    ).json();
    expect(after.percent).toBe(10);
    expect(after.canApply).toBe(false);
  });

  it("allows apply at or above 70 percent", async () => {
    const basic = {
      fullName: "Nama Lengkap",
      whatsapp: "+6281234567890",
      province: "DKI Jakarta",
      city: "Jakarta Selatan",
      linkedinUrl: "",
    };
    const none = { entries: [], none: true };
    const text = { text: "A".repeat(30) };
    let v = 0;
    const save = async (section: string, data: unknown) => {
      const r = await call(
        sectionAction,
        "/x",
        { section },
        put(cookie, { data, baseVersion: v }),
      );
      expect(r.status).toBe(200);
      v = (await r.json()).version;
    };
    await call(intentionAction, "/x", {}, put(cookie, intention));
    await save("basicInformation", basic);
    await save("education", edu("CS"));
    await save("professionalSkills", {
      entries: [{ name: "React", level: "advanced" }],
      none: false,
    });
    await save("workHistory", none);
    await save("languageProficiency", {
      entries: [{ language: "English", level: "fluent" }],
      none: false,
    });
    await save("selfEvaluation", text);
    const r = await (await call(applyCheckLoader, "/x", {}, { cookie })).json();
    expect(r.percent).toBeGreaterThanOrEqual(70);
    expect(r.canApply).toBe(true);
    expect(typeof r.versionId).toBe("string");
  });
});
