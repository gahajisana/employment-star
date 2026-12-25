import {
  badBody,
  isBaseVersion,
  methodNotAllowed,
  notFound,
  readJsonBody,
  requireApiUser,
  saveResponse,
} from "../../../resume/api.server";
import { saveSection } from "../../../resume/resume.server";
import { isSectionId } from "../../../resume/sections";
import type { Route } from "./+types/sections.$section";

export async function action({ request, params }: Route.ActionArgs) {
  if (request.method !== "PUT") return methodNotAllowed();
  const auth = await requireApiUser(request);
  if (auth instanceof Response) return auth;
  if (!isSectionId(params.section)) return notFound();
  const body = await readJsonBody(request);
  if (!body || !("data" in body) || !isBaseVersion(body.baseVersion))
    return badBody();
  return saveResponse(
    await saveSection(
      auth.db,
      auth.userId,
      params.section,
      body.data,
      body.baseVersion,
    ),
  );
}

export const loader = methodNotAllowed;
