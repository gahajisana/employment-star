import { env } from "cloudflare:workers";
import { ConfigProvider } from "antd";
import enUS from "antd/locale/en_US";
import idID from "antd/locale/id_ID";
import {
  data,
  Outlet,
  useLoaderData,
  type ShouldRevalidateFunctionArgs,
} from "react-router";

import { inboxLink } from "../applications/inbox-links";
import { unreadCounts } from "../applications/messages.server";
import { SiteFooter, SiteHeader } from "../components/site-header";
import { createDb } from "../db/index.server";
import { isLang, useLang } from "../i18n";
import { getCurrentUser } from "../lib/auth/session.server";
import { useSiteMotion } from "../lib/site-motion";
import type { Route } from "./+types/lang-layout";

const antdLocales = { en: enUS, id: idID };

export const headers: Route.HeadersFunction = ({ loaderHeaders }) =>
  loaderHeaders;

export async function loader({ request, params }: Route.LoaderArgs) {
  if (!isLang(params.lang)) throw data(null, { status: 404 });
  const user = await getCurrentUser(request, env);
  if (!user) return { email: null, unread: null, unreadTotal: 0 };

  const unread = await unreadCounts(createDb(env.DB), user.id);
  const unreadTotal = Object.values(unread).reduce(
    (total, count) => total + count,
    0,
  );
  return data(
    { email: user.email, unread, unreadTotal },
    {
      headers: { "Cache-Control": "private, no-store" },
    },
  );
}

export function shouldRevalidate({
  currentParams,
  currentUrl,
  nextUrl,
  formMethod,
  defaultShouldRevalidate,
}: ShouldRevalidateFunctionArgs) {
  // Home filters are client-side; changing them does not change the session.
  if (
    !formMethod &&
    currentUrl.pathname === nextUrl.pathname &&
    currentUrl.pathname.replace(/\/$/, "") === `/${currentParams.lang}` &&
    currentUrl.search !== nextUrl.search
  ) {
    return false;
  }
  if (
    isLang(currentParams.lang) &&
    currentUrl.pathname !== nextUrl.pathname &&
    nextUrl.pathname.replace(/\/$/, "") === inboxLink(currentParams.lang)
  ) {
    return true;
  }
  return defaultShouldRevalidate;
}

export default function LangLayout() {
  const lang = useLang();
  const { email, unreadTotal } = useLoaderData<typeof loader>();
  useSiteMotion();
  return (
    <ConfigProvider
      locale={antdLocales[lang]}
      theme={{
        token: {
          colorPrimary: "#1E3A8A",
          borderRadius: 6,
          fontSize: 15,
          fontFamily: '"Inter", ui-sans-serif, system-ui, sans-serif',
        },
      }}
    >
      <div className="site-shell flex min-h-screen flex-col bg-page text-ink">
        <SiteHeader email={email} unreadMessages={unreadTotal} />
        <div className="flex-1">
          <Outlet />
        </div>
        <SiteFooter email={email} />
      </div>
    </ConfigProvider>
  );
}
