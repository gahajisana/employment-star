import { env } from "cloudflare:workers";

import { getClass } from "../../../classes/classes.server";
import { createDb } from "../../../db/index.server";
import { pickLang } from "../../../i18n";
import { getCurrentUser } from "../../../lib/auth/session.server";
import { apiOk } from "../../../lib/http/api-result";
import {
  methodNotAllowed,
  notFound,
  respond,
} from "../../../resume/api.server";
import type { Route } from "./+types/detail";

export async function loader({ request, params }: Route.LoaderArgs) {
  const user = await getCurrentUser(request, env);
  const view = await getClass(
    createDb(env.DB),
    params.classId,
    user?.id ?? null,
    pickLang(request),
  );
  return view ? respond(apiOk({ class: view })) : notFound();
}

export const action = methodNotAllowed;
