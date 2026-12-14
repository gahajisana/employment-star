import { env } from "cloudflare:workers";
import { useLoaderData } from "react-router";

import { listClasses } from "../classes/classes.server";
import { ClassCard } from "../classes/ui";
import { createDb } from "../db/index.server";
import { DEFAULT_LANG, isLang, translate, useT } from "../i18n";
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
        {classes.map((c) => (
          <li key={c.id}>
            <ClassCard c={c} />
          </li>
        ))}
      </ul>
    </main>
  );
}
