import { env } from "cloudflare:workers";
import { data, redirect } from "react-router";

import { firstOpenUndone, getClass } from "../classes/classes.server";
import { createDb } from "@employment-star/db";
import { isLang } from "../i18n";
import { getCurrentUser } from "../lib/auth/session.server";
import type { Route } from "./+types/class-redirect";

/** `/classes/:id` opens chapter 1, or a member's first chapter not done yet. */
export async function loader({ request, params }: Route.LoaderArgs) {
  if (!isLang(params.lang)) throw data(null, { status: 404 });
  const user = await getCurrentUser(request, env);
  const view = await getClass(
    createDb(env.DB),
    params.classId,
    user?.id ?? null,
    params.lang,
  );
  if (!view) throw data(null, { status: 404 });
  return redirect(
    `/${params.lang}/classes/${view.id}/${firstOpenUndone(view)}`,
  );
}

/** Never shown; a page component makes a 404 use the site error screen. */
export default function Redirect() {
  return null;
}
