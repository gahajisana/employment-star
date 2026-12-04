import {
  badBody,
  isBaseVersion,
  methodNotAllowed,
  notFound,
  parseVersionNumber,
  readJsonBody,
  requireApiUser,
  saveResponse,
} from "../../../resume/api.server";
import { restoreVersion } from "../../../resume/resume.server";
import type { Route } from "./+types/versions.$number.restore";

export async function action({ request, params }: Route.ActionArgs) {
  if (request.method !== "POST") return methodNotAllowed();
  const auth = await requireApiUser(request);
  if (auth instanceof Response) return auth;
  const number = parseVersionNumber(params.number);
  if (!number) return notFound();
  const body = await readJsonBody(request);
  if (!body || !isBaseVersion(body.baseVersion)) return badBody();
  return saveResponse(
    await restoreVersion(auth.db, auth.userId, number, body.baseVersion),
  );
}

export const loader = methodNotAllowed;
