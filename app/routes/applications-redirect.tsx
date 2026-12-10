import { data, redirect } from "react-router";

import { inboxLink } from "../applications/inbox-links";
import { parseApplicationStatus } from "../applications/types";
import { isLang } from "../i18n";
import { requirePageUser } from "../resume/require-user.server";
import type { Route } from "./+types/applications-redirect";

export async function loader({ request, params, url }: Route.LoaderArgs) {
  if (!isLang(params.lang)) throw data(null, { status: 404 });
  await requirePageUser(request, params.lang, url);
  const status = parseApplicationStatus(url.searchParams.get("status"));
  return redirect(inboxLink(params.lang, { status }));
}
