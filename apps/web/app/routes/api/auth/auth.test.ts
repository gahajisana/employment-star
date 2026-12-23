import { RouterContextProvider } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { authContracts } from "../../../lib/auth/auth.contracts";
import { createTestD1 } from "../../../test/d1";

const state = vi.hoisted(() => ({
  db: null as unknown as D1Database,
  sentCodes: [] as string[],
}));

vi.mock("cloudflare:workers", () => ({
  env: {
    get DB() {
      return state.db;
    },
    SESSION_SECRET: "test-session-secret-0123456789",
    EMAIL_PROVIDER: "console",
    EMAIL_FROM: "noreply@example.com",
    EMAIL_FROM_NAME: "Employment Star",
  },
}));

import { action as logoutAction, loader as logoutLoader } from "./logout";
import {
  action as sendCodeAction,
  loader as sendCodeLoader,
} from "./send-code";
import { loader as sessionLoader } from "./session";
import { action as verifyAction, loader as verifyLoader } from "./verify";

function extractCookieHeader(setCookie: string | null): string {
  expect(setCookie).toBeTruthy();
  return (setCookie ?? "").split(";")[0];
}

function makeArgs(request: Request, pattern: string) {
  return {
    request,
    params: {},
    context: new RouterContextProvider(),
    url: new URL(request.url),
    pattern,
  };
}

function jsonPost(path: string, body: unknown) {
  return new Request(`https://example.com${path}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify(body),
  });
}

async function readJson<T>(
  response: Response,
  status: number,
  schema: { assert(value: unknown): T },
): Promise<T> {
  expect(response.status).toBe(status);
  expect(response.headers.get("Content-Type")).toContain("application/json");
  return schema.assert(await response.json());
}

describe("auth API resource routes", () => {
  beforeEach(() => {
    state.db = createTestD1();
    state.sentCodes = [];
  });

  it("rejects GET on mutation endpoints with 405", async () => {
    expect(sendCodeLoader().status).toBe(405);
    expect(verifyLoader().status).toBe(405);
    expect(logoutLoader().status).toBe(405);
  });

  it("returns auth validation errors that match the JSON contracts", async () => {
    const sendPath = "/api/auth/send-code";
    const verifyPath = "/api/auth/verify";
    const sendRes = (await sendCodeAction(
      makeArgs(jsonPost(sendPath, { email: "invalid" }), sendPath),
    )) as Response;
    expect(
      await readJson(sendRes, 400, authContracts.sendCode.responses[400]),
    ).toMatchObject({ code: "INVALID_EMAIL" });

    const verifyRes = (await verifyAction(
      makeArgs(
        jsonPost(verifyPath, { email: "user@example.com", code: "abc" }),
        verifyPath,
      ),
    )) as Response;
    expect(
      await readJson(verifyRes, 400, authContracts.verify.responses[400]),
    ).toMatchObject({ code: "INVALID_CODE" });
  });

  it("completes send-code -> verify -> session -> logout flow via JSON", async () => {
    const infoSpy = vi.spyOn(console, "info").mockImplementation((msg) => {
      const match = String(msg).match(/\b(\d{6})\b/);
      if (match) state.sentCodes.push(match[1]);
    });

    const sendPath = "/api/auth/send-code";
    const sendBody = {
      email: " User@Example.com ",
      lang: "en",
    };
    const sendRes = (await sendCodeAction(
      makeArgs(jsonPost(sendPath, sendBody), sendPath),
    )) as Response;
    expect(
      await readJson(sendRes, 200, authContracts.sendCode.responses[200]),
    ).toEqual({ ok: true, cooldownSeconds: 60 });
    const cooldownRes = (await sendCodeAction(
      makeArgs(jsonPost(sendPath, sendBody), sendPath),
    )) as Response;
    expect(
      await readJson(cooldownRes, 429, authContracts.sendCode.responses[429]),
    ).toMatchObject({
      code: "RATE_LIMITED",
      retryAfterSeconds: expect.any(Number),
    });
    expect(state.sentCodes).toHaveLength(1);
    infoSpy.mockRestore();

    const verifyPath = "/api/auth/verify";
    const verifyReq = jsonPost(verifyPath, {
      email: "user@example.com",
      code: ` ${state.sentCodes[0]} `,
      lang: "unsupported",
    });
    const verifyRes = (await verifyAction(
      makeArgs(verifyReq, verifyPath),
    )) as Response;
    const verifyBody = await readJson(
      verifyRes,
      200,
      authContracts.verify.responses[200],
    );
    expect(verifyBody.user.email).toBe("user@example.com");
    expect(verifyBody.redirectTo).toBe("/en");

    const cookie = extractCookieHeader(verifyRes.headers.get("Set-Cookie"));
    expect(verifyRes.headers.get("Set-Cookie")).toContain("HttpOnly");

    const sessionRes = await sessionLoader(
      makeArgs(
        new Request("https://example.com/api/auth/session", {
          headers: { Cookie: cookie },
        }),
        "/api/auth/session",
      ),
    );
    expect(sessionRes.headers.get("Cache-Control")).toBe("no-store");
    expect(
      await readJson(sessionRes, 200, authContracts.session.responses[200]),
    ).toMatchObject({
      authenticated: true,
      user: { email: "user@example.com", preferredLang: "en" },
    });

    const logoutRes = (await logoutAction(
      makeArgs(
        new Request("https://example.com/api/auth/logout", {
          method: "POST",
          headers: {
            Accept: "application/json",
            Cookie: cookie,
          },
          body: new FormData(),
        }),
        "/api/auth/logout",
      ),
    )) as Response;
    expect(
      await readJson(logoutRes, 200, authContracts.logout.responses[200]),
    ).toEqual({ ok: true });
    expect(logoutRes.headers.get("Set-Cookie")).toMatch(/^__es_session=;/);

    const afterLogoutRes = await sessionLoader(
      makeArgs(
        new Request("https://example.com/api/auth/session", {
          headers: { Cookie: cookie },
        }),
        "/api/auth/session",
      ),
    );
    expect(
      await readJson(afterLogoutRes, 200, authContracts.session.responses[200]),
    ).toEqual({
      authenticated: false,
      user: null,
    });
  });

  it("supports FormData submissions with redirect and sanitizes redirectTo", async () => {
    let sentCode = "";
    const infoSpy = vi.spyOn(console, "info").mockImplementation((msg) => {
      const match = String(msg).match(/\b(\d{6})\b/);
      if (match) sentCode = match[1];
    });

    const sendForm = new FormData();
    sendForm.set("email", "form@example.com");
    sendForm.set("lang", "id");
    await sendCodeAction(
      makeArgs(
        new Request("http://localhost/api/auth/send-code", {
          method: "POST",
          body: sendForm,
        }),
        "/api/auth/send-code",
      ),
    );
    infoSpy.mockRestore();

    const verifyForm = new FormData();
    verifyForm.set("email", "form@example.com");
    verifyForm.set("code", sentCode);
    verifyForm.set("lang", "id");
    verifyForm.set("redirectTo", "https://evil.example/phish");

    const verifyRes = (await verifyAction(
      makeArgs(
        new Request("http://localhost/api/auth/verify", {
          method: "POST",
          body: verifyForm,
        }),
        "/api/auth/verify",
      ),
    )) as Response;

    expect(verifyRes.status).toBe(302);
    expect(verifyRes.headers.get("Location")).toBe("/id");
    const cookie = extractCookieHeader(verifyRes.headers.get("Set-Cookie"));

    const logoutRes = (await logoutAction(
      makeArgs(
        new Request("http://localhost/api/auth/logout", {
          method: "POST",
          headers: { Cookie: cookie },
          body: new URLSearchParams({ redirectTo: "/id/login" }),
        }),
        "/api/auth/logout",
      ),
    )) as Response;
    expect(logoutRes.status).toBe(302);
    expect(logoutRes.headers.get("Location")).toBe("/id/login");
    expect(logoutRes.headers.get("Set-Cookie")).toMatch(/^__es_session=;/);
  });
});
