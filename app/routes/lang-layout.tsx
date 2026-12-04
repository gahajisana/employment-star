import { env } from "cloudflare:workers";
import { ConfigProvider } from "antd";
import enUS from "antd/locale/en_US";
import idID from "antd/locale/id_ID";
import { data, Outlet, type ShouldRevalidateFunctionArgs } from "react-router";

import { SiteFooter, SiteHeader } from "../components/site-header";
import { isLang, useLang } from "../i18n";
import { getCurrentUser } from "../lib/auth/session.server";
import { useSessionEmail } from "../lib/auth/use-session-email";
import { useSiteMotion } from "../lib/site-motion";
import type { Route } from "./+types/lang-layout";

const antdLocales = { en: enUS, id: idID };

export async function loader({ request, params }: Route.LoaderArgs) {
  if (!isLang(params.lang)) throw data(null, { status: 404 });
  const user = await getCurrentUser(request, env);
  return { email: user?.email ?? null };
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
  return defaultShouldRevalidate;
}

export default function LangLayout() {
  const lang = useLang();
  const email = useSessionEmail();
  useSiteMotion();
  return (
    <ConfigProvider
      locale={antdLocales[lang]}
      theme={{
        token: {
          colorPrimary: "#2563EB",
          borderRadius: 6,
          fontSize: 15,
          fontFamily:
            '"Inter", ui-sans-serif, system-ui, sans-serif',
        },
      }}
    >
      <div className="flex min-h-screen flex-col bg-page text-ink">
        <SiteHeader email={email} />
        <div className="flex-1">
          <Outlet />
        </div>
        <SiteFooter email={email} />
      </div>
    </ConfigProvider>
  );
}
