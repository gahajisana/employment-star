import { apiOk } from "../../../lib/http/api-result";
import {
  badBody,
  methodNotAllowed,
  readJsonBody,
  requireApiUser,
  respond,
  validationFailed,
} from "../../../resume/api.server";
import { saveJobIntention } from "../../../resume/resume.server";
import type { Route } from "./+types/job-intention";

export async function action({ request }: Route.ActionArgs) {
  if (request.method !== "PUT") return methodNotAllowed();
  const auth = await requireApiUser(request);
  if (auth instanceof Response) return auth;
  const body = await readJsonBody(request);
  if (!body) return badBody();
  const result = await saveJobIntention(auth.db, auth.userId, body);
  if (!result.ok) return validationFailed(result.errors);
  return respond(apiOk({ completeness: result.completeness }));
}

export const loader = methodNotAllowed;
