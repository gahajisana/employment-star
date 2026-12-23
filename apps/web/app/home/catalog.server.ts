import { listHiringCompanies } from "../companies/catalog.server";
import type { AppDb } from "@employment-star/db";
import { readFilters } from "../jobs/browse";
import { browseCatalog } from "../jobs/catalog.server";
import { HOME_COMPANY_COUNT, HOME_JOB_COUNT } from "./search";

/** Latest real openings and the companies hiring, narrowed by the Home search. */
export async function loadHomeCatalog(db: AppDb, url: URL) {
  const { filters } = readFilters(url.searchParams);
  const [jobs, companies] = await Promise.all([
    browseCatalog(db, { ...filters, page: 1, size: HOME_JOB_COUNT }),
    listHiringCompanies(db, filters.keyword, HOME_COMPANY_COUNT),
  ]);
  return { jobs, companies };
}
export type HomeCatalog = Awaited<ReturnType<typeof loadHomeCatalog>>;
