import { env } from "cloudflare:workers";

import { listClasses } from "../../../classes/classes.server";
import { createDb } from "../../../db/index.server";
import { pickLang } from "../../../i18n";
import { getCurrentUser } from "../../../lib/auth/session.server";
import { apiOk } from "../../../lib/http/api-result";
import { methodNotAllowed, respond } from "../../../resume/api.server";
import type { Route } from "./+types/index";

export async function loader({ request }: Route.LoaderArgs) {
  const user = await getCurrentUser(request, env);
  const classes = await listClasses(
    createDb(env.DB),
    user?.id ?? null,
    pickLang(request),
  );
  return respond(apiOk({ classes }));
}

export const action = methodNotAllowed;
