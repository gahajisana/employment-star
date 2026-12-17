import { Link } from "react-router";

import { useLang, useT } from "../i18n";

/** Shown inside the site shell when a page is missing or fails to load. */
export function PageError({ notFound }: { notFound: boolean }) {
  const t = useT();
  const lang = useLang();
  return (
    <main className="page-wrap px-gutter py-16">
      <section className="flex flex-col items-start gap-3 rounded-2xl border border-solid border-[#E5E7EB] bg-white p-8">
        <h1 className="m-0 text-2xl font-semibold">
          {t(notFound ? "pageNotFound" : "error")}
        </h1>
        <p className="m-0 text-[#4B5563]">
          {t(
            notFound ? "theRequestedPageCouldNotBeFound" : "somethingWentWrong",
          )}
        </p>
        <Link
          to={`/${lang}`}
          className="mt-2 rounded-[10px] bg-brand px-5 py-2.5 text-sm font-semibold text-white no-underline hover:bg-brand-dark"
        >
          {t("goToHome")}
        </Link>
      </section>
    </main>
  );
}
