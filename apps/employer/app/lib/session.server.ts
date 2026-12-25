import {
  createSessionStorage,
  data,
  redirect,
  type SessionStorage,
} from "react-router";

import { createDb, type AppDb } from "@employment-star/db";
import {
  createEmployerSessionRecord,
  findActiveEmployerSessionRecord,
  findEmployerUserById,
  revokeEmployerSessionRecord,
  updateEmployerSessionExpiry,
} from "@employment-star/db/repositories/employer.server";
import type { EmployerUserRecord } from "@employment-star/db/schema";

import { APPLICANTS_ENABLED } from "./constants";

/** Deliberately distinct from the seeker cookie in apps/web (`__es_session`). */
export const EMPLOYER_SESSION_COOKIE_NAME = "__es_employer_session";

const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const DEV_FALLBACK_SECRET = "dev-only-employer-session-secret-change-me";

export interface EmployerSessionData {
  employerUserId: string;
}

export interface EmployerSessionEnv {
  DB: D1Database;
  SESSION_SECRET?: string;
}

export function resolveEmployerSessionSecret(
  env: EmployerSessionEnv,
  isDev = import.meta.env.DEV,
): string {
  if (env.SESSION_SECRET && env.SESSION_SECRET.length >= 16) {
    return env.SESSION_SECRET;
  }
  if (isDev) {
    return env.SESSION_SECRET || DEV_FALLBACK_SECRET;
  }
  throw new Error(
    "SESSION_SECRET must be set (at least 16 characters) in production.",
  );
}

function createEmployerSessionStorage(
  db: AppDb,
  secret: string,
  secure: boolean,
): SessionStorage<EmployerSessionData> {
  return createSessionStorage<EmployerSessionData>({
    cookie: {
      name: EMPLOYER_SESSION_COOKIE_NAME,
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: Math.floor(SESSION_TTL_MS / 1000),
      secrets: [secret],
      secure,
    },
    async createData(data, expires) {
      if (!data.employerUserId) {
        throw new Error("Cannot create session without employerUserId");
      }
      const id = crypto.randomUUID();
      const now = new Date();
      await createEmployerSessionRecord(db, {
        id,
        employerUserId: data.employerUserId,
        expiresAt: expires ?? new Date(now.getTime() + SESSION_TTL_MS),
        createdAt: now,
      });
      return id;
    },
    async readData(id) {
      const record = await findActiveEmployerSessionRecord(db, id, new Date());
      if (!record) return null;
      return { employerUserId: record.employerUserId };
    },
    async updateData(id, _data, expires) {
      const nextExpiry = expires ?? new Date(Date.now() + SESSION_TTL_MS);
      await updateEmployerSessionExpiry(db, id, nextExpiry);
    },
    async deleteData(id) {
      await revokeEmployerSessionRecord(db, id, new Date());
    },
  });
}

function getStorageForRequest(request: Request, env: EmployerSessionEnv) {
  const url = new URL(request.url);
  const secure = url.protocol === "https:";
  const db = createDb(env.DB);
  const secret = resolveEmployerSessionSecret(env);
  return {
    db,
    storage: createEmployerSessionStorage(db, secret, secure),
  };
}

/** Returns the signed-in employer account for this request, or null. */
export async function getCurrentEmployer(
  request: Request,
  env: EmployerSessionEnv,
): Promise<EmployerUserRecord | null> {
  const cookieHeader = request.headers.get("Cookie");
  if (!cookieHeader) return null;

  const { db, storage } = getStorageForRequest(request, env);
  const session = await storage.getSession(cookieHeader);
  const employerUserId = session.get("employerUserId");
  if (!employerUserId) return null;

  const user = await findEmployerUserById(db, employerUserId);
  if (!user) return null;
  return user;
}

/** The signed-in employer, or a redirect to the sign-in form. */
export async function requireEmployer(
  request: Request,
  env: EmployerSessionEnv,
): Promise<EmployerUserRecord> {
  const employer = await getCurrentEmployer(request, env);
  if (!employer) throw redirect("/");
  return employer;
}

/** Same, for pages that show applicants' personal data. */
export async function requireApplicantAccess(
  request: Request,
  env: EmployerSessionEnv,
  enabled = APPLICANTS_ENABLED,
): Promise<EmployerUserRecord> {
  if (!enabled) throw data(null, { status: 404 });
  return requireEmployer(request, env);
}

/** Persists a new employer session in D1 and returns the Set-Cookie value. */
export async function createEmployerSessionHeader(
  request: Request,
  env: EmployerSessionEnv,
  employerUserId: string,
): Promise<string> {
  const { storage } = getStorageForRequest(request, env);
  const cookieHeader = request.headers.get("Cookie");
  if (cookieHeader) {
    const previous = await storage.getSession(cookieHeader);
    if (previous.id) {
      await storage.destroySession(previous);
    }
  }
  // Always start a fresh session so switching accounts cannot keep the
  // previous cookie's session id (and therefore the previous employer).
  const session = await storage.getSession();
  session.set("employerUserId", employerUserId);
  return storage.commitSession(session);
}

/** Revokes the active employer session (if any) and returns the clearing cookie. */
export async function destroyEmployerSessionHeader(
  request: Request,
  env: EmployerSessionEnv,
): Promise<string> {
  const { storage } = getStorageForRequest(request, env);
  const session = await storage.getSession(request.headers.get("Cookie"));
  return storage.destroySession(session);
}
