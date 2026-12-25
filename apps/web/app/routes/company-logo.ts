import { env } from "cloudflare:workers";

import { companyLogoResponse } from "@employment-star/db/company-logo.server";

import type { Route } from "./+types/company-logo";

/**
 * Serves employer-uploaded company logos from the shared R2 bucket.
 * Bundled seed logos in `public/company-logos/` are served by static assets
 * before requests reach this route.
 */
export async function loader({ params }: Route.LoaderArgs) {
  const key = `company-logos/${params["*"] ?? ""}`;
  return companyLogoResponse(env.COMPANY_LOGOS, key);
}
