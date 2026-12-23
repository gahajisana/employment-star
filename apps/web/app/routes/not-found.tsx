import { data } from "react-router";

import { PageError } from "../components/page-error";
import { DEFAULT_LANG, isLang, translate } from "../i18n";
import type { Route } from "./+types/not-found";

// An unmatched URL has no `:lang` on the server, so the root error page came
// out in English and broke hydration on /id. This route keeps the language.
export const loader = () => data(null, { status: 404 });

export function meta({ params }: Route.MetaArgs) {
  const lang = isLang(params.lang) ? params.lang : DEFAULT_LANG;
  return [{ title: `${translate(lang, "pageNotFound")} | Employment Star` }];
}

export default function NotFound() {
  return <PageError notFound />;
}
