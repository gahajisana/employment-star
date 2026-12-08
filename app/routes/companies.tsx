import { SearchOutlined } from "@ant-design/icons";
import { env } from "cloudflare:workers";
import {
  Button,
  Card,
  Col,
  Divider,
  Empty,
  Flex,
  Input,
  Pagination,
  Row,
  Spin,
  Tag,
  Typography,
} from "antd";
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
import {
  CompaniesLoadError,
  CompaniesPage,
  CompanyAvatar,
} from "../companies/company-ui";
import {
  formatCompanyCount,
  formatCompanySize,
  formatListingCount,
} from "../companies/format";
import { createDb } from "../db/index.server";
import {
  DEFAULT_LANG,
  isLang,
  LOCALES,
  translate,
  useLang,
  useT,
} from "../i18n";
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

function CompanyCard({
  company,
  search,
}: {
  company: Awaited<ReturnType<typeof browseCompanies>>["items"][number];
  search: string;
}) {
  const lang = useLang();
  const id = useId();
  const size = company.size ? formatCompanySize(company.size, lang) : null;
  return (
    <Link
      className={styles.cardLink}
      to={{
        pathname: `/${lang}/companies/${encodeURIComponent(company.id)}`,
        search,
      }}
      aria-labelledby={id}
      aria-describedby={`${id}-facts ${id}-listings`}
    >
      <Card
        hoverable
        style={{ height: "100%" }}
        styles={{ body: { height: "100%" } }}
      >
        <Flex
          vertical
          align="center"
          gap="small"
          style={{ height: "100%", textAlign: "center" }}
        >
          <CompanyAvatar company={company} />
          <Typography.Title level={2} className={styles.companyName} id={id}>
            {company.name}
          </Typography.Title>
          <Flex
            vertical
            gap={2}
            id={`${id}-facts`}
            style={{ marginBlockEnd: 4 }}
          >
            <Typography.Text>{company.industry}</Typography.Text>
            <Typography.Text type="secondary" style={{ fontSize: "0.875rem" }}>
              {company.city}
              {size ? ` · ${size}` : ""}
            </Typography.Text>
          </Flex>
          <Tag
            color="processing"
            variant="outlined"
            className={styles.listingPill}
            id={`${id}-listings`}
            style={{ marginBlockStart: "auto" }}
          >
            {formatListingCount(company.jobCount, lang)}
          </Tag>
        </Flex>
      </Card>
    </Link>
  );
}

export default function Companies() {
  const t = useT();
  const lang = useLang();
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

  const updateIndustry = (industry: string) =>
    commit({ ...filters, industry, page: 1 });
  const clear = () => {
    setDraft("");
    commit(DEFAULT_COMPANY_FILTERS);
  };

  const filtered = Boolean(committed.keyword || committed.industry);
  const pageCount = Math.ceil(total / COMPANIES_PAGE_SIZE);
  return (
    <CompaniesPage>
      <Flex vertical gap="large">
        <Typography.Title level={1} className={styles.directoryTitle}>
          {t("companies")}
        </Typography.Title>
        <Card>
          <Flex vertical gap="large">
            <Flex align="center" justify="space-between" wrap gap="middle">
              <div role="search" className={styles.search}>
                <Input.Search
                  aria-label={t("searchForACompany")}
                  placeholder={t("searchForACompany")}
                  maxLength={COMPANY_KEYWORD_MAX}
                  allowClear
                  value={draft}
                  onChange={(event) => setDraft(event.target.value)}
                  onSearch={(value) => {
                    setDraft(value.trim());
                    commit({ ...filters, keyword: value, page: 1 });
                  }}
                  enterButton={
                    <Button
                      aria-label={t("search")}
                      icon={<SearchOutlined />}
                    />
                  }
                />
              </div>
              <Typography.Text type="secondary" role="status">
                {pending ? t("loading") : formatCompanyCount(total, lang)}
              </Typography.Text>
            </Flex>

            {industries.length > 0 && (
              <>
                <Divider style={{ margin: 0 }} />
                <IndustryFilter
                  industries={industries}
                  value={filters.industry}
                  onChange={updateIndustry}
                />
              </>
            )}

            <div aria-busy={pending}>
              <Spin spinning={pending} delay={150}>
                <Flex vertical gap="large">
                  {items.length > 0 ? (
                    <Row gutter={[16, 16]} role="list">
                      {items.map((company) => (
                        <Col
                          key={company.id}
                          xs={24}
                          sm={12}
                          lg={8}
                          role="listitem"
                        >
                          <CompanyCard company={company} search={search} />
                        </Col>
                      ))}
                    </Row>
                  ) : (
                    <Empty
                      description={t(
                        filtered
                          ? "noCompaniesMatchYourSearch"
                          : "noCompaniesAreListedYet",
                      )}
                    >
                      {filtered && (
                        <Button onClick={clear}>{t("clearAll")}</Button>
                      )}
                    </Empty>
                  )}
                  {pageCount > 1 && (
                    <nav aria-label={t("countPages", { count: pageCount })}>
                      <Pagination
                        className={styles.pagination}
                        current={page}
                        total={total}
                        pageSize={COMPANIES_PAGE_SIZE}
                        showSizeChanger={false}
                        showLessItems
                        size="small"
                        onChange={(page) => commit({ ...filters, page }, false)}
                      />
                    </nav>
                  )}
                </Flex>
              </Spin>
            </div>
          </Flex>
        </Card>
      </Flex>
    </CompaniesPage>
  );
}
