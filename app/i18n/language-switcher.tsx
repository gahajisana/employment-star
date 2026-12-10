import { Link, useLocation } from "react-router";

import {
  LANG_COOKIE,
  LANGS,
  switchLangPath,
  translate,
  useLang,
  useT,
} from ".";

// Each language is named in its own language (glossary rule).
const LANG_NAMES = { en: "english", id: "indonesian" } as const;

/**
 * EN / ID switch (F03). Client-side navigation to the same route under the
 * other language, so the page, query string and typed form state survive.
 */
export function LanguageSwitcher({ dark = false }: { dark?: boolean }) {
  const lang = useLang();
  const t = useT();
  const { pathname, search, hash } = useLocation();

  return (
    <nav
      aria-label={t("language")}
      className={`flex rounded-full border-2 border-solid p-0.5 text-sm ${
        dark ? "border-white/30" : "border-[#CBD5E1]"
      }`}
    >
      {LANGS.map((code) => (
        <Link
          key={code}
          to={`${switchLangPath(pathname, code)}${search}${hash}`}
          replace
          preventScrollReset
          hrefLang={code}
          lang={code}
          aria-current={code === lang ? "true" : undefined}
          aria-label={translate(code, LANG_NAMES[code])}
          className={`rounded-full px-2.5 py-1 text-xs font-bold no-underline ${
            code === lang
              ? dark
                ? "bg-white text-navy"
                : "bg-navy text-white"
              : dark
                ? "text-white/65 hover:text-white"
                : "text-[#6B7280] hover:text-ink"
          }`}
          onClick={() => {
            document.cookie = `${LANG_COOKIE}=${code}; path=/; max-age=31536000; samesite=lax`;
          }}
        >
          {code.toUpperCase()}
        </Link>
      ))}
    </nav>
  );
}
