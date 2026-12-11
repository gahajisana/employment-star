import { env } from "cloudflare:workers";
import {
  data,
  Form,
  Link,
  redirect,
  useLoaderData,
  useLocation,
} from "react-router";

import { getClass, setChapterDone } from "../classes/classes.server";
import { CATEGORY, loginLink } from "../classes/category";
import { LockIcon, ProgressBar } from "../classes/ui";
import { createDb } from "../db/index.server";
import { DEFAULT_LANG, isLang, translate, useLang, useT } from "../i18n";
import { getCurrentUser } from "../lib/auth/session.server";
import type { Route } from "./+types/class-chapter";

export const headers: Route.HeadersFunction = () => ({
  "Cache-Control": "private, no-store",
});

/** Whole numbers only: "1.5", "abc" and "01x" are not chapters. */
const chapterNumber = (raw: string) => (/^\d+$/.test(raw) ? Number(raw) : 0);

export async function loader({ request, params }: Route.LoaderArgs) {
  const user = await getCurrentUser(request, env);
  const view = await getClass(
    createDb(env.DB),
    params.classId,
    user?.id ?? null,
    isLang(params.lang) ? params.lang : DEFAULT_LANG,
  );
  const chapter = view?.chapters[chapterNumber(params.chapter) - 1];
  if (!view || !chapter) throw data(null, { status: 404 });
  return { view, chapter, signedIn: !!user };
}

export async function action({ request, params }: Route.ActionArgs) {
  if (!isLang(params.lang)) throw data(null, { status: 404 });
  const user = await getCurrentUser(request, env);
  if (!user)
    throw redirect(loginLink(params.lang, new URL(request.url).pathname));
  const form = await request.formData();
  const result = await setChapterDone(
    createDb(env.DB),
    user.id,
    params.classId,
    chapterNumber(params.chapter),
    form.get("intent") === "done",
  );
  if (result === "notFound") throw data(null, { status: 404 });
  return result;
}

export function meta({ params, loaderData }: Route.MetaArgs) {
  const lang = isLang(params.lang) ? params.lang : DEFAULT_LANG;
  const title = loaderData
    ? `${loaderData.chapter.title} · ${loaderData.view.title}`
    : translate(lang, "pageNotFound");
  return [{ title: `${title} | Employment Star` }];
}

const panel = "rounded-2xl border border-solid border-[#E5E7EB] bg-white";

export default function ClassChapter() {
  const { view, chapter, signedIn } = useLoaderData<typeof loader>();
  const t = useT();
  const lang = useLang();
  const { pathname } = useLocation();
  const total = view.chapters.length;
  const base = `/${lang}/classes/${view.id}`;

  return (
    <main>
      <div className="hero-wash">
        <div className="page-wrap px-gutter pt-6 pb-8">
          <Link
            to={`/${lang}/classes`}
            className="text-sm font-semibold text-brand no-underline"
          >
            ← {t("allClasses")}
          </Link>
          <p className="m-0 mt-4 text-[clamp(22px,2.4vw,28px)] leading-tight font-semibold tracking-[-0.02em]">
            {view.title}
          </p>
        </div>
      </div>
      <div className="page-wrap flex flex-wrap items-start gap-6 px-gutter py-7 sm:py-9">
        <div className="flex min-w-0 flex-[999_1_560px] flex-col gap-5">
          {!chapter.locked && chapter.videoUrl ? (
            <iframe
              src={chapter.videoUrl}
              title={chapter.title}
              allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
              allowFullScreen
              className="aspect-video w-full rounded-2xl border-0 bg-navy"
            />
          ) : (
            <div className="flex aspect-video items-center justify-center rounded-2xl bg-linear-to-br from-navy to-brand p-6 text-center text-white">
              {chapter.locked ? (
                <div className="flex max-w-[440px] flex-col items-center gap-3">
                  <LockIcon className="h-10 w-10" />
                  <h2 className="m-0 text-2xl font-bold">
                    {t("logInToUnlockThisChapter")}
                  </h2>
                  <p className="m-0 text-[15px] text-[#CBD5E1]">
                    {t(
                      "chapters1And2AreFreeForEveryoneLogInWithYourEmailToUnlockEveryChapterAtNoCost",
                    )}
                  </p>
                  <Link
                    to={loginLink(lang, pathname)}
                    className="mt-1 rounded-[10px] bg-brand px-6 py-2.5 font-semibold text-white no-underline"
                  >
                    {t("logIn")}
                  </Link>
                </div>
              ) : (
                <p className="m-0 text-lg font-semibold text-[#CBD5E1]">
                  {t("videoComingSoon")}
                </p>
              )}
            </div>
          )}

          <article className={`${panel} p-6 sm:p-8`}>
            <p className="m-0 text-sm font-semibold text-[#64748B]">
              {t("chapterNOfTotal", { n: chapter.n, total })}
            </p>
            <h1 className="m-0 mt-1 text-3xl leading-tight font-bold tracking-[-0.02em]">
              {chapter.title}
            </h1>
            <p className="m-0 mt-1 text-[15px] text-[#475569]">{view.title}</p>
            {!chapter.locked && (
              <>
                <p className="m-0 mt-5 text-base leading-relaxed text-[#1F2937]">
                  {chapter.body}
                </p>
                <h2 className="m-0 mt-6 text-lg font-semibold">
                  {t("keyPoints")}
                </h2>
                <ul className="m-0 mt-2 flex flex-col gap-1.5 pl-5 text-[15px] text-[#334155]">
                  {chapter.points.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ul>
              </>
            )}
            {(signedIn || chapter.n < total) && (
              <div className="mt-7 flex flex-wrap items-center gap-3 border-0 border-t border-solid border-[#F1F3F5] pt-5">
                {signedIn && (
                  <Form method="post">
                    <button
                      type="submit"
                      name="intent"
                      value={chapter.done ? "undo" : "done"}
                      className={`h-11 cursor-pointer rounded-[10px] border border-solid px-5 text-sm font-semibold ${
                        chapter.done
                          ? "border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]"
                          : "border-brand bg-brand text-white"
                      }`}
                    >
                      {chapter.done ? (
                        <>
                          <span aria-hidden>✓ </span>
                          {t("done")}
                        </>
                      ) : (
                        t("markAsDone")
                      )}
                    </button>
                  </Form>
                )}
                {chapter.n < total && (
                  <Link
                    to={`${base}/${chapter.n + 1}`}
                    className="ml-auto text-sm font-semibold text-brand no-underline"
                  >
                    {t("nextChapter")} →
                  </Link>
                )}
              </div>
            )}
          </article>
        </div>

        <aside className={`${panel} flex-[1_1_340px] p-5`}>
          <span
            className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${CATEGORY[view.category].tag}`}
          >
            {t(CATEGORY[view.category].label)}
          </span>
          <h2 className="m-0 mt-2.5 text-lg leading-snug font-semibold">
            {view.title}
          </h2>
          {view.done !== null && (
            <div className="mt-3 flex flex-col gap-1.5">
              <span className="text-[13px] font-semibold text-[#334155]">
                {t("doneOfTotalChaptersDone", { done: view.done, total })}
              </span>
              <ProgressBar done={view.done} total={total} label={view.title} />
            </div>
          )}
          <ol className="m-0 mt-4 flex list-none flex-col gap-1 p-0">
            {view.chapters.map((c) => {
              const current = c.n === chapter.n;
              return (
                <li key={c.n}>
                  <Link
                    to={`${base}/${c.n}`}
                    aria-current={current ? "page" : undefined}
                    className={`flex items-center gap-3 rounded-[10px] px-3 py-2.5 text-sm no-underline ${
                      current
                        ? "bg-brand-soft font-semibold text-brand-dark"
                        : "text-[#334155] hover:bg-[#F8FAFC]"
                    }`}
                  >
                    <span className="w-5 shrink-0 text-center text-[#64748B]">
                      {c.done ? (
                        <span className="text-[#15803D]" aria-label={t("done")}>
                          ✓
                        </span>
                      ) : (
                        c.n
                      )}
                    </span>
                    <span className="grow">{c.title}</span>
                    {c.locked ? (
                      <LockIcon className="h-4 w-4 shrink-0 text-[#94A3B8]" />
                    ) : (
                      !signedIn && (
                        <span className="shrink-0 rounded-full bg-[#F0FDF4] px-2 py-0.5 text-xs font-semibold text-[#15803D]">
                          {t("free")}
                        </span>
                      )
                    )}
                  </Link>
                </li>
              );
            })}
          </ol>
          {!signedIn && (
            <Link
              to={loginLink(lang, pathname)}
              className="mt-4 flex h-11 items-center justify-center rounded-[10px] border border-solid border-brand text-sm font-semibold text-brand no-underline"
            >
              {t("logInToUnlockAllChapters")}
            </Link>
          )}
        </aside>
      </div>
    </main>
  );
}
