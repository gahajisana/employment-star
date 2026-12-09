import { data, redirect } from "react-router";

import { isLang } from "../i18n";
import { requirePageUser } from "../resume/require-user.server";
import type { Route } from "./+types/saved-jobs-redirect";

export async function loader({ request, params, url }: Route.LoaderArgs) {
  if (!isLang(params.lang)) throw data(null, { status: 404 });
  await requirePageUser(request, params.lang, url);
  return redirect(`/${params.lang}/profile#savedJobs`);
}
