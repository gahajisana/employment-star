import { beforeEach, describe, expect, it } from "vitest";

import { createDb, type AppDb } from "@employment-star/db";
import { upsertEmployerUserByEmail } from "@employment-star/db/repositories/employer.server";

import { createTestD1 } from "../test/d1";
import {
  createEmployerSessionHeader,
  getCurrentEmployer,
  type EmployerSessionEnv,
} from "./session.server";

const SECRET = "test-employer-session-secret-0123456789";

let env: EmployerSessionEnv;
let db: AppDb;

beforeEach(() => {
  env = { DB: createTestD1(), SESSION_SECRET: SECRET };
  db = createDb(env.DB);
});

async function sessionCookie(
  employerUserId: string,
  cookieHeader?: string,
): Promise<string> {
  const request = new Request("https://employer.example.test/", {
    headers: cookieHeader ? { Cookie: cookieHeader } : undefined,
  });
  const header = await createEmployerSessionHeader(
    request,
    env,
    employerUserId,
  );
  return header.split(";")[0];
}

async function currentEmployer(cookieHeader: string) {
  return getCurrentEmployer(
    new Request("https://employer.example.test/", {
      headers: { Cookie: cookieHeader },
    }),
    env,
  );
}

describe("employer sessions", () => {
  it("switches accounts when signing in while another session cookie is present", async () => {
    const now = new Date();
    const accountA = await upsertEmployerUserByEmail(db, "a@example.com", now);
    const accountB = await upsertEmployerUserByEmail(db, "b@example.com", now);

    const cookieA = await sessionCookie(accountA.id);
    await expect(currentEmployer(cookieA)).resolves.toMatchObject({
      id: accountA.id,
      email: "a@example.com",
    });

    const cookieB = await sessionCookie(accountB.id, cookieA);
    await expect(currentEmployer(cookieB)).resolves.toMatchObject({
      id: accountB.id,
      email: "b@example.com",
    });
    // The previous session is revoked when the account changes.
    await expect(currentEmployer(cookieA)).resolves.toBeNull();
  });
});
