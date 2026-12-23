import { env } from "cloudflare:workers";
import { useState } from "react";
import { useLoaderData } from "react-router";

import { CATEGORY } from "../classes/category";
import type { ClassCategory } from "../classes/catalog.server";
import { listClasses } from "../classes/classes.server";
import { ClassCard } from "../classes/ui";
import { createDb } from "@employment-star/db";
import { DEFAULT_LANG, isLang, translate, useT } from "../i18n";
import { getCurrentUser } from "../lib/auth/session.server";
import type { Route } from "./+types/classes";

export const headers: Route.HeadersFunction = () => ({
  "Cache-Control": "private, no-store",
});

export async function loader({ request, params }: Route.LoaderArgs) {
  const user = await getCurrentUser(request, env);
  const lang = isLang(params.lang) ? params.lang : DEFAULT_LANG;
  return {
    classes: await listClasses(createDb(env.DB), user?.id ?? null, lang),
  };
}

export function meta({ params }: Route.MetaArgs) {
  const lang = isLang(params.lang) ? params.lang : DEFAULT_LANG;
  return [{ title: `${translate(lang, "careerClasses")} | Employment Star` }];
}

export default function Classes() {
  const { classes } = useLoaderData<typeof loader>();
  const t = useT();
  const [selectedCategory, setSelectedCategory] = useState<
    ClassCategory | "all"
  >("all");
  const categories: (ClassCategory | "all")[] = [
    "all",
    "resume",
    "interview",
    "technical",
    "workplace",
  ];
  const filteredClasses =
    selectedCategory === "all"
      ? classes
      : classes.filter((c) => c.category === selectedCategory);

  return (
    <main>
      <div className="plain-headings">
        <div className="page-wrap px-gutter pt-8 pb-7">
          <h1 className="m-0 text-[clamp(22px,2.4vw,28px)] font-semibold tracking-[-0.02em] capitalize">
            {t("careerClasses")}
          </h1>
          <p className="m-0 mt-2 max-w-[620px] text-base text-[#475569]">
            {t("prepareForCvReviewsInterviewsAndTechnicalTests")}
          </p>
        </div>
      </div>
      <div
        role="group"
        aria-label={t("careerClasses")}
        className="page-wrap flex flex-wrap gap-2 px-gutter pt-6"
      >
        {categories.map((category) => {
          const label =
            category === "all" ? t("all") : t(CATEGORY[category].label);
          const selected = selectedCategory === category;
          return (
            <button
              key={category}
              type="button"
              aria-pressed={selected}
              onClick={() => setSelectedCategory(category)}
              className={`cursor-pointer rounded-full border border-solid px-4 py-2 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand ${
                selected
                  ? "border-brand bg-brand text-white"
                  : "border-[#E5E7EB] bg-white text-[#475569] hover:border-brand hover:text-brand"
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>
      <ul className="page-wrap m-0 grid list-none gap-6 px-gutter pt-6 pb-12 sm:grid-cols-2 lg:grid-cols-3">
        {filteredClasses.map((c) => (
          <li key={c.id}>
            <ClassCard c={c} />
          </li>
        ))}
      </ul>
    </main>
  );
}
