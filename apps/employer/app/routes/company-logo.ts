import { env } from "cloudflare:workers";

import { companyLogoResponse } from "@employment-star/db/company-logo.server";

import type { Route } from "./+types/company-logo";

/** Serves uploaded company logos from the shared R2 bucket. */
export async function loader({ params }: Route.LoaderArgs) {
  const key = `company-logos/${params["*"] ?? ""}`;
  return companyLogoResponse(env.COMPANY_LOGOS, key);
}
