import { apiOk } from "../../../lib/http/api-result";
import {
  methodNotAllowed,
  requireApiUser,
  respond,
} from "../../../resume/api.server";
import { listVersions } from "../../../resume/resume.server";
import type { Route } from "./+types/versions";

export async function loader({ request }: Route.LoaderArgs) {
  const auth = await requireApiUser(request);
  if (auth instanceof Response) return auth;
  const versions = await listVersions(auth.db, auth.userId);
  return respond(
    apiOk({
      versions: versions.map((v) => ({
        ...v,
        createdAt: v.createdAt.toISOString(),
      })),
    }),
  );
}

export const action = methodNotAllowed;
