import { env } from "cloudflare:workers";
import { Link, useLoaderData } from "react-router";

import { listClasses } from "../classes/classes.server";
import { CATEGORY } from "../classes/category";
import { ProgressBar } from "../classes/ui";
import { createDb } from "../db/index.server";
import { DEFAULT_LANG, isLang, translate, useLang, useT } from "../i18n";
import { getCurrentUser } from "../lib/auth/session.server";
import type { Route } from "./+types/classes";

export const headers: Route.HeadersFunction = () => ({
  "Cache-Control": "private, no-store",
});

export async function loader({ request, params }: Route.LoaderArgs) {
  const user = await getCurrentUser(request, env);
  return {
    classes: await listClasses(
      createDb(env.DB),
      user?.id ?? null,
      isLang(params.lang) ? params.lang : DEFAULT_LANG,
    ),
  };
}

export function meta({ params }: Route.MetaArgs) {
  const lang = isLang(params.lang) ? params.lang : DEFAULT_LANG;
  return [{ title: `${translate(lang, "careerClasses")} | Employment Star` }];
}

export default function Classes() {
  const { classes } = useLoaderData<typeof loader>();
  const t = useT();
  const lang = useLang();
  return (
    <main>
      <div className="hero-wash plain-headings">
        <div className="page-wrap px-gutter pt-8 pb-7">
          <h1 className="m-0 text-[clamp(22px,2.4vw,28px)] font-semibold tracking-[-0.02em] capitalize">
            {t("careerClasses")}
          </h1>
          <p className="m-0 mt-2 max-w-[620px] text-base text-[#475569]">
            {t("prepareForCvReviewsInterviewsAndTechnicalTests")}
          </p>
        </div>
      </div>
      <ul className="page-wrap m-0 grid list-none gap-6 px-gutter pt-6 pb-12 sm:grid-cols-2 lg:grid-cols-3">
        {classes.map((c) => {
          const tone = CATEGORY[c.category];
          return (
            <li key={c.id}>
              <Link
                to={`/${lang}/classes/${c.id}`}
                className="lift group flex h-full flex-col overflow-hidden rounded-2xl border border-solid border-[#E5E7EB] bg-white text-ink no-underline hover:border-[#BFD3FE]"
              >
                <span
                  aria-hidden
                  className={`relative flex h-[120px] items-end overflow-hidden px-5 pb-3.5 ${tone.tile}`}
                >
                  <span
                    className="truncate font-serif text-5xl leading-none tracking-[-0.01em] italic"
                    style={{ color: tone.icon }}
                  >
                    {c.cover}
                  </span>
                  <svg
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke={tone.icon}
                    strokeWidth="1.75"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    className="absolute top-[18px] right-5 h-6 w-6"
                  >
                    <path d={tone.glyph} />
                  </svg>
                </span>
                <span className="flex grow flex-col gap-2.5 px-5 pt-5 pb-5">
                  <span
                    className={`self-start rounded-full px-2.5 py-0.5 text-xs font-semibold ${tone.tag}`}
                  >
                    {t(tone.label)}
                  </span>
                  <span className="text-[19px] leading-snug font-semibold group-hover:text-brand">
                    {c.title}
                  </span>
                  <span className="flex gap-1.5 text-sm text-[#64748B]">
                    <span>{t("countChapters", { count: c.chapterCount })}</span>
                    <span aria-hidden>·</span>
                    <span>{t("aboutMinutesMin", { minutes: c.minutes })}</span>
                  </span>
                  <span className="mt-auto border-0 border-t border-solid border-[#F1F3F5] pt-3">
                    {c.done === null ? (
                      <span className="text-[13px] font-semibold text-[#15803D]">
                        {t("chapters1And2AreFree")}
                      </span>
                    ) : (
                      <span className="flex flex-col gap-1.5">
                        <span className="flex justify-between text-[13px]">
                          <span className="font-semibold text-[#334155]">
                            {t("doneOfTotalChaptersDone", {
                              done: c.done,
                              total: c.chapterCount,
                            })}
                          </span>
                          {c.done > 0 && (
                            <span className="font-semibold text-brand">
                              {t("continue")}
                            </span>
                          )}
                        </span>
                        <ProgressBar
                          done={c.done}
                          total={c.chapterCount}
                          label={c.title}
                        />
                      </span>
                    )}
                  </span>
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </main>
  );
}
