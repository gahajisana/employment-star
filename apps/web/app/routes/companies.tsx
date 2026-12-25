import {
  EnvironmentOutlined,
  SearchOutlined,
  TeamOutlined,
} from "@ant-design/icons";
import { env } from "cloudflare:workers";
import { Button, ConfigProvider, Flex, Input } from "antd";
import { useId, useState } from "react";
import {
  Link,
  useLoaderData,
  useLocation,
  useNavigation,
  useSearchParams,
} from "react-router";

import {
  COMPANIES_PAGE_SIZE,
  COMPANY_KEYWORD_MAX,
  DEFAULT_COMPANY_FILTERS,
  POPULAR_INDUSTRY_COUNT,
  readCompanyFilters,
  writeCompanyFilters,
  type CompanyFilters,
} from "../companies/browse";
import { browseCompanies } from "../companies/catalog.server";
import styles from "../companies/companies.module.css";
import { CompaniesLoadError } from "../companies/company-ui";
import { formatCompanySize, formatListingCount } from "../companies/format";
import {
  CountHeading,
  ListingGrid,
  Pagination,
  ShowingRange,
} from "../components/listing";
import { createDb } from "@employment-star/db";
import { HOME_THEME } from "../home/theme";
import {
  DEFAULT_LANG,
  isLang,
  LOCALES,
  translate,
  useLang,
  useT,
} from "../i18n";
import { CompanyLogo } from "../jobs/company-logo";
import type { Route } from "./+types/companies";

export async function loader({ url }: Route.LoaderArgs) {
  const filters = readCompanyFilters(url.searchParams);
  return { filters, listing: await browseCompanies(createDb(env.DB), filters) };
}

export function meta({ params }: Route.MetaArgs) {
  const lang = isLang(params.lang) ? params.lang : DEFAULT_LANG;
  return [{ title: `${translate(lang, "companies")} | Employment Star` }];
}

export function ErrorBoundary() {
  return <CompaniesLoadError message="couldNotLoadCompanies" />;
}

function IndustryFilter({
  industries,
  value,
  onChange,
}: {
  industries: string[];
  value: string;
  onChange: (value: string) => void;
}) {
  const t = useT();
  const lang = useLang();
  const moreId = useId();
  const [expanded, setExpanded] = useState(false);
  const featured = industries.slice(0, POPULAR_INDUSTRY_COUNT);
  const more = industries.slice(POPULAR_INDUSTRY_COUNT);
  const primary = ["", ...featured];
  if (!expanded && more.includes(value)) primary.splice(1, 0, value);

  const capsule = (industry: string) => (
    <Button
      key={industry}
      size="small"
      shape="round"
      className={styles.industryChip}
      type={value === industry ? "primary" : "default"}
      aria-label={industry ? undefined : t("allIndustries")}
      aria-pressed={value === industry}
      onClick={() => onChange(industry)}
    >
      {industry || t("all")}
    </Button>
  );

  return (
    <Flex role="group" aria-label={t("industry")} vertical gap="small">
      <Flex align="center" gap="small" wrap>
        <Flex align="center" gap="small" className={styles.industryPrimary}>
          {primary.map(capsule)}
        </Flex>
        {more.length > 0 && (
          <Button
            type="link"
            size="small"
            className={styles.industryDisclosure}
            aria-controls={moreId}
            aria-expanded={expanded}
            onClick={() => setExpanded(!expanded)}
          >
            {t(expanded ? "showLess" : "moreIndustries")}
          </Button>
        )}
      </Flex>
      {more.length > 0 && (
        <div id={moreId} hidden={!expanded}>
          {expanded && (
            <Flex wrap gap="small" className={styles.industryMore}>
              {more
                .sort((a, b) => a.localeCompare(b, LOCALES[lang]))
                .map(capsule)}
            </Flex>
          )}
        </div>
      )}
    </Flex>
  );
}

type Company = Awaited<ReturnType<typeof browseCompanies>>["items"][number];

function CompanyCard({
  company,
  search,
}: {
  company: Company;
  search: string;
}) {
  const lang = useLang();
  const id = useId();
  const size = company.size ? formatCompanySize(company.size, lang) : null;
  return (
    <Link
      to={{
        pathname: `/${lang}/companies/${encodeURIComponent(company.id)}`,
        search,
      }}
      aria-labelledby={`${id}-name`}
      aria-describedby={`${id}-industry ${id}-city ${id}-size ${id}-jobs`}
      className="group flex h-full flex-col overflow-hidden rounded-2xl border border-solid border-[#E5E7EB] bg-white text-ink no-underline transition-[box-shadow,border-color] duration-300 hover:border-[#BFD3FE] hover:shadow-[0_18px_36px_-24px_rgba(15,23,42,0.35)] motion-reduce:transition-none"
    >
      {/* Profile-style cover, so companies read differently from job cards. */}
      <span
        aria-hidden
        className="h-16 bg-[linear-gradient(120deg,#E3ECFF,#F4F7FD_55%,#FFEDE8)]"
      />
      <span className="flex flex-1 flex-col gap-4 px-6 pb-5 sm:px-7">
        <span className="-mt-8 flex items-end justify-between gap-3">
          <span className="rounded-[14px] bg-white p-1 shadow-[0_6px_16px_-10px_rgba(15,23,42,0.45)]">
            <CompanyLogo company={company} large />
          </span>
          <span
            id={`${id}-jobs`}
            className={`mb-1 rounded-full px-3 py-1 text-xs font-semibold ${company.jobCount > 0 ? "bg-brand-soft text-brand-dark" : "bg-[#F1F5F9] text-[#475569]"}`}
          >
            {formatListingCount(company.jobCount, lang)}
          </span>
        </span>
        <span className="flex flex-col gap-1">
          <span
            id={`${id}-name`}
            className="text-lg leading-snug font-semibold tracking-[-0.01em] wrap-break-word transition-colors duration-300 group-hover:text-brand-dark"
          >
            {company.name}
          </span>
          <span id={`${id}-industry`} className="text-[13px] text-[#64748B]">
            {company.industry}
          </span>
        </span>
        <span className="mt-auto flex flex-wrap gap-x-5 gap-y-1.5 border-0 border-t border-dashed border-[#E5E7EB] pt-4 text-sm text-[#475569]">
          <span id={`${id}-city`} className="inline-flex items-center gap-1.5">
            <EnvironmentOutlined aria-hidden className="text-[#94A3B8]" />
            {company.city}
          </span>
          {size && (
            <span
              id={`${id}-size`}
              className="inline-flex items-center gap-1.5"
            >
              <TeamOutlined aria-hidden className="text-[#94A3B8]" />
              {size}
            </span>
          )}
        </span>
      </span>
    </Link>
  );
}

export default function Companies() {
  const t = useT();
  const { filters: committed, listing } = useLoaderData<typeof loader>();
  const { pathname, search } = useLocation();
  const navigation = useNavigation();
  const [params, setParams] = useSearchParams();
  const pending = navigation.location?.pathname === pathname;
  const pendingParams = pending
    ? new URLSearchParams(navigation.location?.search)
    : null;
  const filters = pendingParams ? readCompanyFilters(pendingParams) : committed;
  const { items, total, page, industries } = listing;

  const [draft, setDraft] = useState(filters.keyword);
  const [seen, setSeen] = useState(filters.keyword);
  if (seen !== filters.keyword) {
    setSeen(filters.keyword);
    setDraft(filters.keyword);
  }

  function commit(next: CompanyFilters, preventScrollReset = true) {
    const current = pendingParams ?? params;
    const updated = writeCompanyFilters(next, current);
    if (updated.toString() !== current.toString()) {
      setParams(updated, { preventScrollReset });
    }
  }

  const searchFor = (keyword: string) =>
    commit({ ...filters, keyword, page: 1 });
  const clear = () => {
    setDraft("");
    commit(DEFAULT_COMPANY_FILTERS);
  };

  const filtered = Boolean(committed.keyword || committed.industry);
  return (
    <ConfigProvider theme={HOME_THEME}>
      <main className="plain-headings">
        <section aria-label={t("companies")}>
          <div>
            <div className="page-wrap flex flex-col gap-5 px-gutter pt-8 pb-9">
              <h1
                role="status"
                aria-live="polite"
                className="m-0 text-[clamp(22px,2.4vw,28px)] font-semibold tracking-[-0.02em] capitalize"
              >
                {pending ? (
                  t("loading")
                ) : (
                  <CountHeading
                    total={total}
                    one="countCompany"
                    many="countCompanies"
                  />
                )}
              </h1>
              <form
                role="search"
                className="search-pill flex items-center gap-2 rounded-full border border-solid border-[#DCE3EE] bg-white py-1.5 pr-1.5 pl-5 shadow-[0_12px_32px_-22px_rgba(15,27,61,0.35)]"
                onSubmit={(event) => {
                  event.preventDefault();
                  setDraft(draft.trim());
                  searchFor(draft);
                }}
              >
                <Input
                  type="search"
                  aria-label={t("searchForACompany")}
                  variant="borderless"
                  className="min-w-0 flex-1 px-0 text-base"
                  placeholder={t("searchForACompany")}
                  value={draft}
                  maxLength={COMPANY_KEYWORD_MAX}
                  allowClear
                  onChange={(event) => setDraft(event.target.value)}
                  onClear={() => searchFor("")}
                />
                <Button
                  type="primary"
                  shape="round"
                  htmlType="submit"
                  className="h-12 shrink-0 px-8 text-base font-semibold"
                >
                  {t("search")}
                </Button>
              </form>
            </div>
          </div>

          {industries.length > 0 && (
            <div className="z-10 border-0 border-b border-solid border-[#E5E7EB] lg:sticky lg:bg-[#EEF3FC]/75 lg:backdrop-blur-xl lg:top-[68px]">
              <div className="page-wrap px-gutter py-3.5">
                <IndustryFilter
                  industries={industries}
                  value={filters.industry}
                  onChange={(industry) =>
                    commit({ ...filters, industry, page: 1 })
                  }
                />
              </div>
            </div>
          )}

          <div aria-busy={pending} className="page-wrap px-gutter pt-6 pb-16">
            {items.length > 0 ? (
              <>
                <ListingGrid dim={pending}>
                  {items.map((company) => (
                    <li key={company.id}>
                      <CompanyCard company={company} search={search} />
                    </li>
                  ))}
                </ListingGrid>
                <Pagination
                  page={page}
                  pageCount={Math.ceil(total / COMPANIES_PAGE_SIZE)}
                  onPage={(page) => commit({ ...filters, page }, false)}
                />
                <ShowingRange
                  page={page}
                  pageSize={COMPANIES_PAGE_SIZE}
                  total={total}
                />
              </>
            ) : (
              <div className="mx-auto flex max-w-xl flex-col items-center gap-3 rounded-2xl border border-solid border-[#E5E7EB] bg-white px-8 py-12 text-center">
                <span
                  aria-hidden
                  className="grid size-16 place-items-center rounded-full bg-brand-soft text-2xl text-brand"
                >
                  <SearchOutlined />
                </span>
                <p className="m-0 text-base font-medium">
                  {t(
                    filtered
                      ? "noCompaniesMatchYourSearch"
                      : "noCompaniesAreListedYet",
                  )}
                </p>
                {filtered && <Button onClick={clear}>{t("clearAll")}</Button>}
              </div>
            )}
          </div>
        </section>
      </main>
    </ConfigProvider>
  );
}
