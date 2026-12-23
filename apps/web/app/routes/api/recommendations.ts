import { apiOk } from "../../lib/http/api-result";
import { getRecommendations } from "../../matching/recommendations.server";
import {
  methodNotAllowed,
  requireApiUser,
  respond,
} from "../../resume/api.server";
import type { Route } from "./+types/recommendations";

export async function loader({ request }: Route.LoaderArgs) {
  const auth = await requireApiUser(request);
  if (auth instanceof Response) return auth;
  return respond(apiOk(await getRecommendations(auth.db, auth.userId)));
}

export const action = methodNotAllowed;
