import { mainIndustry } from "./industry";

// Same 3-column grid as jobs: 9 per page, no lone card on the last row.
export const COMPANIES_PAGE_SIZE = 9;
export const COMPANY_KEYWORD_MAX = 100;
export const POPULAR_INDUSTRY_COUNT = 6;
const INDUSTRY_MAX = 150;

export interface CompanyFilters {
  keyword: string;
  industry: string;
  page: number;
}

export const DEFAULT_COMPANY_FILTERS: CompanyFilters = {
  keyword: "",
  industry: "",
  page: 1,
};

export function readCompanyFilters(params: URLSearchParams): CompanyFilters {
  const rawPage = params.get("page") ?? "";
  const page = Number(rawPage);
  return {
    keyword: (params.get("q") ?? "").trim().slice(0, COMPANY_KEYWORD_MAX),
    industry: mainIndustry(
      (params.get("industry") ?? "").slice(0, INDUSTRY_MAX),
    ),
    page:
      /^\d+$/.test(rawPage) && Number.isSafeInteger(page) && page > 0
        ? page
        : 1,
  };
}

export function writeCompanyFilters(
  filters: CompanyFilters,
  current: URLSearchParams,
) {
  const params = new URLSearchParams(current);
  const values = {
    q: filters.keyword.trim().slice(0, COMPANY_KEYWORD_MAX),
    industry: filters.industry,
    page: filters.page > 1 ? String(filters.page) : "",
  };
  for (const [key, value] of Object.entries(values)) {
    if (value) params.set(key, value);
    else params.delete(key);
  }
  return params;
}
