import { Fragment, type ReactNode } from "react";

import { LOCALES, type MessageKey, useLang, useT } from "../i18n";

export function ShowingRange({
  page,
  pageSize,
  total,
}: {
  page: number;
  pageSize: number;
  total: number;
}) {
  const lang = useLang();
  const t = useT();
  const format = new Intl.NumberFormat(LOCALES[lang]);
  const start = total ? (page - 1) * pageSize + 1 : 0;
  const end = Math.min(page * pageSize, total);

  return (
    <p className="mt-3 mb-0 text-right text-sm text-[#64748B]">
      {t("showingStartEndOfTotal", {
        start: format.format(start),
        end: format.format(end),
        total: format.format(total),
      })}
    </p>
  );
}

/** "{count} jobs found" with the number set in the serif accent, in any word order. */
export function CountHeading({
  total,
  one,
  many,
}: {
  total: number;
  one: MessageKey;
  many: MessageKey;
}) {
  const t = useT();
  const lang = useLang();
  const [before, after] = t(total === 1 ? one : many, {
    count: "\u0000",
  }).split("\u0000");
  return (
    <>
      {before}
      <span className="count-accent">
        {new Intl.NumberFormat(LOCALES[lang]).format(total)}
      </span>
      {after}
    </>
  );
}

const pageButton =
  "grid size-10 cursor-pointer place-items-center rounded-[10px] border border-solid border-[#E5E7EB] bg-white text-sm font-medium text-[#334155] hover:border-brand hover:text-brand";

export function Pagination({
  page,
  pageCount,
  onPage,
}: {
  page: number;
  pageCount: number;
  onPage: (value: number) => void;
}) {
  const t = useT();
  const pages = [...new Set([1, page - 1, page, page + 1, pageCount])]
    .filter((n) => n >= 1 && n <= pageCount)
    .sort((a, b) => a - b);
  if (pageCount <= 1) return null;
  return (
    <nav
      aria-label={t("countPages", { count: pageCount })}
      className="mt-8 flex justify-center"
    >
      <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
        {page > 1 && (
          <li>
            <button
              type="button"
              aria-label={t("previous")}
              className={pageButton}
              onClick={() => onPage(page - 1)}
            >
              ←
            </button>
          </li>
        )}
        {pages.map((number, index) => (
          <Fragment key={number}>
            {index > 0 && number - pages[index - 1] > 1 && (
              <li
                aria-hidden
                className="grid size-10 place-items-center text-[#64748B]"
              >
                …
              </li>
            )}
            <li>
              {number === page ? (
                <span
                  aria-current="page"
                  className="grid size-10 place-items-center rounded-[10px] bg-brand text-sm font-medium text-white"
                >
                  {number}
                </span>
              ) : (
                <button
                  type="button"
                  className={pageButton}
                  onClick={() => onPage(number)}
                >
                  {number}
                </button>
              )}
            </li>
          </Fragment>
        ))}
        {page < pageCount && (
          <li>
            <button
              type="button"
              aria-label={t("next")}
              className={pageButton}
              onClick={() => onPage(page + 1)}
            >
              →
            </button>
          </li>
        )}
      </ul>
    </nav>
  );
}

/** Card grid shared by the jobs and companies listings: 9 per page fills 3 columns evenly. */
export function ListingGrid({
  dim,
  children,
}: {
  dim: boolean;
  children: ReactNode;
}) {
  return (
    <ul
      className={`m-0 grid list-none grid-cols-1 gap-5 p-0 sm:grid-cols-[repeat(auto-fill,minmax(min(100%,400px),1fr))] ${dim ? "opacity-60" : ""}`}
    >
      {children}
    </ul>
  );
}
