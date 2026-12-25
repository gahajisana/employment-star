import { apiOk } from "../../../lib/http/api-result";
import {
  methodNotAllowed,
  requireApiUser,
  respond,
} from "../../../resume/api.server";
import { getApplyCheck } from "../../../resume/resume.server";
import type { Route } from "./+types/apply-check";

export async function loader({ request }: Route.LoaderArgs) {
  const auth = await requireApiUser(request);
  if (auth instanceof Response) return auth;
  return respond(apiOk(await getApplyCheck(auth.db, auth.userId)));
}

export const action = methodNotAllowed;
