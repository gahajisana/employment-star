import { Link, NavLink, useLocation, useParams } from "react-router";

import { APPLICANTS_ENABLED } from "./constants";
import { LANGS, translator, useLang } from "./i18n";

export type Account = { email: string; points: number };

export function Topbar({ account }: { account?: Account }) {
  const lang = useLang();
  const t = translator(lang);
  const { pathname, search } = useLocation();
  const translated = useParams().lang !== undefined;

  return (
    <header className="topbar">
      <Link to="/" className="brand button">
        <img src="/logo.png" alt="" width={34} height={34} />
        <span>
          Employment <em>Star</em>
        </span>
      </Link>
      <nav className="menu" aria-label={t("mainMenu")}>
        <NavLink to="/" end>
          {t("workbench")}
        </NavLink>
        <NavLink to={`/${lang}/positions`}>{t("positions")}</NavLink>
        {APPLICANTS_ENABLED ? (
          <>
            <NavLink to={`/${lang}/resumes`}>{t("cvs")}</NavLink>
            <NavLink to={`/${lang}/interviews`}>{t("interviews")}</NavLink>
          </>
        ) : null}
      </nav>
      <div className="account">
        {account ? (
          <>
            <strong>{t("points", { n: account.points })}</strong>
            <span>{account.email}</span>
          </>
        ) : null}
        {translated ? (
          <nav className="menu" aria-label={t("language")}>
            {LANGS.map((code) => (
              <Link
                key={code}
                to={`/${code}${pathname.replace(/^\/[^/]*/, "")}${search}`}
                replace
                preventScrollReset
                hrefLang={code}
                aria-current={code === lang ? "true" : undefined}
              >
                {code.toUpperCase()}
              </Link>
            ))}
          </nav>
        ) : null}
      </div>
    </header>
  );
}
