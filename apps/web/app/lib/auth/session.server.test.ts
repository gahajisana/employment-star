import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createTestD1 } from "../../test/d1";
import {
  createUserSessionHeader,
  getCurrentUser,
  type SessionEnv,
} from "./session.server";

describe("getCurrentUser in production", () => {
  beforeEach(() => {
    vi.stubEnv("DEV", false);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("treats a cookie-free request as a guest without runtime session bindings", async () => {
    const env: SessionEnv = {
      get DB(): D1Database {
        throw new Error("Unexpected database access for a guest request");
      },
    };
    const request = new Request("https://example.test/en/login");

    await expect(getCurrentUser(request, env)).resolves.toBeNull();
  });

  it("still requires a secret when a session cookie is present", async () => {
    const env: SessionEnv = { DB: {} as D1Database };
    const request = new Request("https://example.test/en", {
      headers: { Cookie: "__es_session=test" },
    });

    await expect(getCurrentUser(request, env)).rejects.toThrow(
      "SESSION_SECRET must be set",
    );
  });

  it("switches users when a new login carries an existing session cookie", async () => {
    const db = createTestD1();
    await db
      .prepare(
        "INSERT INTO users (id, created_at, updated_at) VALUES (?, 1, 1)",
      )
      .bind("A")
      .run();
    await db
      .prepare(
        "INSERT INTO users (id, created_at, updated_at) VALUES (?, 1, 1)",
      )
      .bind("B")
      .run();
    const env: SessionEnv = {
      DB: db,
      SESSION_SECRET: "test-session-secret-0123456789",
    };
    const base = "https://example.test";

    const cookieA = (
      await createUserSessionHeader(new Request(base), env, "A")
    ).split(";")[0];
    const cookieB = (
      await createUserSessionHeader(
        new Request(base, { headers: { Cookie: cookieA } }),
        env,
        "B",
      )
    ).split(";")[0];

    await expect(
      getCurrentUser(new Request(base, { headers: { Cookie: cookieA } }), env),
    ).resolves.toBeNull();
    const user = await getCurrentUser(
      new Request(base, { headers: { Cookie: cookieB } }),
      env,
    );
    expect(user?.id).toBe("B");
  });
});
