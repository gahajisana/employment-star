import { apiOk } from "../../../lib/http/api-result";
import { completeness } from "../../../resume/completeness";
import {
  methodNotAllowed,
  requireApiUser,
  respond,
} from "../../../resume/api.server";
import { getResume } from "../../../resume/resume.server";
import type { Route } from "./+types/index";

export async function loader({ request }: Route.LoaderArgs) {
  const auth = await requireApiUser(request);
  if (auth instanceof Response) return auth;
  const { content, jobIntention, version } = await getResume(
    auth.db,
    auth.userId,
  );
  return respond(
    apiOk({
      content,
      jobIntention,
      version,
      completeness: completeness(content, jobIntention),
    }),
  );
}

export const action = methodNotAllowed;
