import { setChapterDone } from "../../../classes/classes.server";
import { apiOk } from "../../../lib/http/api-result";
import {
  badBody,
  methodNotAllowed,
  notFound,
  readJsonBody,
  requireApiUser,
  respond,
} from "../../../resume/api.server";
import type { Route } from "./+types/progress";

export async function action({ request, params }: Route.ActionArgs) {
  if (request.method !== "PUT") return methodNotAllowed();
  const auth = await requireApiUser(request);
  if (auth instanceof Response) return auth;
  const body = await readJsonBody(request);
  if (typeof body?.done !== "boolean") return badBody();
  const result = await setChapterDone(
    auth.db,
    auth.userId,
    params.classId,
    Number(params.chapter),
    body.done,
  );
  return result === "notFound" ? notFound() : respond(apiOk(result));
}

export const loader = methodNotAllowed;
