import { env } from "cloudflare:workers";
import { redirect } from "react-router";

import type { UserRecord } from "@employment-star/db/schema";
import { DEFAULT_LANG, isLang } from "../i18n";
import { getCurrentUser } from "../lib/auth/session.server";

/** Private page (F04): guests go to login and come back here afterwards. */
export async function requirePageUser(
  request: Request,
  lang: string,
  url?: URL,
): Promise<UserRecord> {
  const user = await getCurrentUser(request, env);
  if (!user) {
    const { pathname, search } = url ?? new URL(request.url);
    const safe = isLang(lang) ? lang : DEFAULT_LANG;
    throw redirect(
      `/${safe}/login?redirectTo=${encodeURIComponent(pathname + search)}`,
    );
  }
  return user;
}
