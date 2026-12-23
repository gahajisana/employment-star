// Shared plumbing for the /api/resume/* routes.
import { env } from "cloudflare:workers";

import { createDb, type AppDb } from "@employment-star/db";
import { getCurrentUser } from "../lib/auth/session.server";
import {
  API_ERROR_CODES,
  apiError,
  apiOk,
  type ApiErrorCode,
  type ApiErrorStatus,
} from "../lib/http/api-result";
import type { SaveResult } from "./resume.server";

/** Every resume response is per-user, so it must never be cached. */
export function respond(body: unknown, status = 200): Response {
  return Response.json(body, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}

export const fail = (
  status: ApiErrorStatus,
  code: ApiErrorCode,
  extra?: Record<string, unknown>,
) => respond(apiError(status, code, extra as Record<string, unknown>), status);

export const methodNotAllowed = () =>
  fail(405, API_ERROR_CODES.METHOD_NOT_ALLOWED);
export const notFound = () => fail(404, API_ERROR_CODES.NOT_FOUND);
export const validationFailed = (errors: unknown) =>
  fail(400, API_ERROR_CODES.VALIDATION_FAILED, { errors });
export const badBody = () =>
  validationFailed({ form: { key: "somethingWentWrong" } });

/** Signed-in user and DB, or the 401 response to return. */
export async function requireApiUser(
  request: Request,
): Promise<{ userId: string; db: AppDb } | Response> {
  const user = await getCurrentUser(request, env);
  if (!user) return fail(401, API_ERROR_CODES.UNAUTHORIZED);
  return { userId: user.id, db: createDb(env.DB) };
}

/** Parsed JSON object, or null for anything else (bad JSON, array, too big). */
export async function readJsonBody(
  request: Request,
  maxBytes = 65536,
): Promise<Record<string, unknown> | null> {
  const type = request.headers.get("Content-Type")?.toLowerCase();
  if (!type?.includes("application/json")) return null;
  // Reject early on a declared size, then measure the text: the header can be absent or wrong.
  if (Number(request.headers.get("Content-Length")) > maxBytes) return null;
  const text = await request.text().catch(() => null);
  if (text === null || new TextEncoder().encode(text).length > maxBytes)
    return null;
  try {
    const body: unknown = JSON.parse(text);
    return body && typeof body === "object" && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

export { parseVersionNumber } from "./version-number";

export const isBaseVersion = (v: unknown): v is number =>
  typeof v === "number" && Number.isInteger(v) && v >= 0;

/** Maps a service save/restore result to its HTTP response. */
export function saveResponse(result: SaveResult): Response {
  if (result.ok)
    return respond(
      apiOk({ version: result.version, completeness: result.completeness }),
    );
  if (result.status === 400) return validationFailed(result.errors);
  if (result.status === 409) return fail(409, API_ERROR_CODES.VERSION_CONFLICT);
  return notFound();
}
