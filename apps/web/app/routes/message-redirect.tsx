import { env } from "cloudflare:workers";
import { data, redirect } from "react-router";

import { inboxLink } from "../applications/inbox-links";
import { getMessage } from "../applications/messages.server";
import { createDb } from "@employment-star/db";
import { isLang } from "../i18n";
import { requirePageUser } from "../resume/require-user.server";
import type { Route } from "./+types/message-redirect";

export async function loader({ request, params, url }: Route.LoaderArgs) {
  if (!isLang(params.lang)) throw data(null, { status: 404 });
  const user = await requirePageUser(request, params.lang, url);
  const message = await getMessage(createDb(env.DB), user.id, params.messageId);
  if (!message) throw data(null, { status: 404 });
  return redirect(
    inboxLink(params.lang, { tab: message.type, message: message.id }),
    {
      headers: { "Cache-Control": "private, no-store" },
    },
  );
}

/** Never shown; a page component makes a 404 use the site error screen. */
export default function Redirect() {
  return null;
}
