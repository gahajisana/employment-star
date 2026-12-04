import { apiOk } from "../../../lib/http/api-result";
import {
  methodNotAllowed,
  notFound,
  parseVersionNumber,
  requireApiUser,
  respond,
} from "../../../resume/api.server";
import { getVersion } from "../../../resume/resume.server";
import type { Route } from "./+types/versions.$number";

export async function loader({ request, params }: Route.LoaderArgs) {
  const auth = await requireApiUser(request);
  if (auth instanceof Response) return auth;
  const number = parseVersionNumber(params.number);
  const version = number && (await getVersion(auth.db, auth.userId, number));
  if (!version) return notFound();
  return respond(
    apiOk({ ...version, createdAt: version.createdAt.toISOString() }),
  );
}

export const action = methodNotAllowed;
