import { env } from "cloudflare:workers";

import { createDb } from "../../../db/index.server";
import { jobApiError, methodNotAllowed } from "../../../jobs/api.server";
import { getJobDetail } from "../../../jobs/catalog.server";
import { API_ERROR_CODES, apiOk } from "../../../lib/http/api-result";
import type { Route } from "./+types/detail";

export async function loader({ params }: Route.LoaderArgs) {
  const detail = await getJobDetail(createDb(env.DB), params.jobId);
  return detail
    ? Response.json(apiOk({ detail }))
    : jobApiError(404, API_ERROR_CODES.NOT_FOUND);
}

export const action = methodNotAllowed;
