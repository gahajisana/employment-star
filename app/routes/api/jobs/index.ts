import { env } from "cloudflare:workers";

import { createDb } from "../../../db/index.server";
import { jobApiError, methodNotAllowed } from "../../../jobs/api.server";
import { readFilters } from "../../../jobs/browse";
import { browseCatalog } from "../../../jobs/catalog.server";
import { API_ERROR_CODES, apiOk } from "../../../lib/http/api-result";
import type { Route } from "./+types/index";

export async function loader({ url }: Route.LoaderArgs) {
  const { filters, errors } = readFilters(url.searchParams);
  if (Object.keys(errors).length)
    return jobApiError(400, API_ERROR_CODES.VALIDATION_FAILED, { errors });

  const listing = await browseCatalog(createDb(env.DB), filters);
  return Response.json(apiOk(listing));
}

export const action = methodNotAllowed;
