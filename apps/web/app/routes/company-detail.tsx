import { ArrowLeftOutlined, ArrowRightOutlined } from "@ant-design/icons";
import { env } from "cloudflare:workers";
import {
  Breadcrumb,
  Card,
  Col,
  Descriptions,
  Empty,
  Flex,
  Result,
  Row,
  Tag,
  Typography,
  theme,
} from "antd";
import { useCallback, useId, useState } from "react";
import {
  data,
  isRouteErrorResponse,
  Link,
  useLoaderData,
  useLocation,
  useRouteError,
} from "react-router";

import { getCompanyProfile } from "../companies/catalog.server";
import styles from "../companies/companies.module.css";
import {
  CompaniesLoadError,
  CompaniesPage,
  CompanyAvatar,
} from "../companies/company-ui";
import { formatCompanySize, localizedCatalogText } from "../companies/format";
import { createDb } from "@employment-star/db";
import {
  DEFAULT_LANG,
  isLang,
  LOCALES,
  translate,
  useLang,
  useT,
} from "../i18n";
import { formatSalary } from "../jobs/format";
import { jobDetailLink } from "../jobs/links";
import type { Route } from "./+types/company-detail";

export async function loader({ params }: Route.LoaderArgs) {
  const profile = await getCompanyProfile(createDb(env.DB), params.companyId);
  if (!profile) throw data(null, { status: 404 });
  return profile;
}

function isNotFound(error: unknown) {
  return isRouteErrorResponse(error) && error.status === 404;
}

export function meta({ loaderData, params, error }: Route.MetaArgs) {
  const lang = isLang(params.lang) ? params.lang : DEFAULT_LANG;
  const title =
    loaderData?.company.name ??
    translate(lang, isNotFound(error) ? "companyNotFound" : "companies");
  return [{ title: `${title} | Employment Star` }];
}

function useDirectoryLink() {
  const lang = useLang();
  const { search } = useLocation();
  return { pathname: `/${lang}/companies`, search };
}

export function ErrorBoundary() {
  const error = useRouteError();
  const t = useT();
  const directory = useDirectoryLink();
  if (isNotFound(error)) {
    return (
      <CompaniesPage>
        <Result
          status="404"
          title={
            <Typography.Title level={1}>
              {t("companyNotFound")}
            </Typography.Title>
          }
          extra={<Link to={directory}>{t("backToCompanies")}</Link>}
        />
      </CompaniesPage>
    );
  }
  return <CompaniesLoadError message="couldNotLoadThisCompany" />;
}

type Profile = NonNullable<Awaited<ReturnType<typeof getCompanyProfile>>>;

function formatLocation(city: string, province: string) {
  return [...new Set([city, province])].filter(Boolean).join(", ");
}

function CompanyOverview({ company }: { company: Profile["company"] }) {
  const t = useT();
  const lang = useLang();
  const { token } = theme.useToken();
  return (
    <Card
      title={
        <Typography.Title level={2}>{t("companyOverview")}</Typography.Title>
      }
    >
      <Descriptions
        column={1}
        layout="vertical"
        size="small"
        colon={false}
        styles={{
          label: {
            color: token.colorTextSecondary,
            fontSize: token.fontSizeSM,
          },
          content: {
            overflowWrap: "anywhere",
            fontWeight: token.fontWeightStrong,
          },
        }}
        items={[
          { key: "industry", label: t("industry"), children: company.industry },
          ...(company.size
            ? [
                {
                  key: "size",
                  label: t("companySize"),
                  children: formatCompanySize(company.size, lang),
                },
              ]
            : []),
          {
            key: "location",
            label: t("location"),
            children: formatLocation(company.city, company.province),
          },
          ...(company.websiteUrl
            ? [
                {
                  key: "website",
                  label: t("companyWebsite"),
                  children: (
                    <Typography.Link
                      href={company.websiteUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {company.websiteUrl}
                    </Typography.Link>
                  ),
                },
              ]
            : []),
        ]}
      />
    </Card>
  );
}

function JobListing({ job }: { job: Profile["listings"][number] }) {
  const t = useT();
  const lang = useLang();
  const { token } = theme.useToken();
  const id = useId();
  const title = localizedCatalogText(lang, job.title, job.titleEn);
  const location =
    job.workType === "remote"
      ? t("remote")
      : `${formatLocation(job.city, job.province)} · ${t(job.workType)}`;
  const isOpen = job.status === "open";
  return (
    <Link
      to={jobDetailLink(lang, job.id, "")}
      className={styles.cardLink}
      aria-labelledby={id}
      aria-describedby={`${id}-facts`}
    >
      <Card size="small" hoverable>
        <Flex align="center" justify="space-between" wrap gap="small">
          <Flex vertical flex="1 1 18rem" gap="small" style={{ minWidth: 0 }}>
            <Typography.Title
              level={3}
              className={styles.companyName}
              id={id}
              lang={title.language}
            >
              {title.text ?? job.title}
            </Typography.Title>
            <Flex align="center" wrap gap="small" id={`${id}-facts`}>
              <Typography.Text type="secondary">{location}</Typography.Text>
              <Tag color="processing" variant="filled" style={{ margin: 0 }}>
                {t(job.jobType)}
              </Tag>
              <Typography.Text strong>
                {formatSalary(job, lang)}
              </Typography.Text>
              <Typography.Text
                type="secondary"
                style={{ fontSize: token.fontSizeSM }}
              >
                {t(isOpen ? "confirmedOpen" : "vacancyStatusNotConfirmed")}
              </Typography.Text>
            </Flex>
          </Flex>
          <Typography.Text
            strong
            style={{ color: token.colorPrimary, whiteSpace: "nowrap" }}
          >
            {t("viewJob")} <ArrowRightOutlined aria-hidden />
          </Typography.Text>
        </Flex>
      </Card>
    </Link>
  );
}

export default function CompanyDetail() {
  const t = useT();
  const lang = useLang();
  const directory = useDirectoryLink();
  const { company, listings } = useLoaderData<typeof loader>();
  const [bannerColor, setBannerColor] = useState<string | null>(null);
  const handleLogoColor = useCallback((color: string) => {
    setBannerColor(color);
  }, []);
  const intro = localizedCatalogText(
    lang,
    company.descriptionId,
    company.descriptionEn,
  );
  const size = company.size ? formatCompanySize(company.size, lang) : null;
  const facts = [
    company.industry,
    formatLocation(company.city, company.province),
    size,
  ]
    .filter(Boolean)
    .join(" · ");
  const count = new Intl.NumberFormat(LOCALES[lang]).format(listings.length);

  return (
    <CompaniesPage>
      <Flex vertical gap="large">
        <Breadcrumb
          aria-label={t("companies")}
          items={[
            {
              title: (
                <Link to={directory}>
                  <ArrowLeftOutlined aria-hidden /> {t("companies")}
                </Link>
              ),
            },
            { title: <span aria-current="page">{company.name}</span> },
          ]}
        />
        <Card
          cover={
            <div
              className={styles.banner}
              style={
                bannerColor
                  ? {
                      background: `linear-gradient(115deg, ${bannerColor}, #000)`,
                    }
                  : undefined
              }
              aria-hidden
            />
          }
        >
          <Flex align="center" gap="middle" wrap>
            <CompanyAvatar
              company={company}
              size={76}
              onLogoColor={handleLogoColor}
            />
            <Flex vertical gap={4} flex="1 1 14rem" style={{ minWidth: 0 }}>
              <Typography.Title level={1} className={styles.profileTitle}>
                {company.name}
              </Typography.Title>
              <Typography.Text type="secondary">{facts}</Typography.Text>
            </Flex>
          </Flex>
        </Card>

        <Row gutter={[20, 20]} align="top">
          <Col xs={24} lg={16}>
            <Flex vertical gap="large">
              {intro.text && (
                <Card
                  title={
                    <Typography.Title level={2}>
                      {t("companyIntroduction")}
                    </Typography.Title>
                  }
                >
                  <Typography.Paragraph
                    lang={intro.language}
                    className={styles.introduction}
                  >
                    {intro.text}
                  </Typography.Paragraph>
                </Card>
              )}

              <Card
                title={
                  <Typography.Title level={2}>
                    {t("jobListings")} ({count})
                  </Typography.Title>
                }
              >
                {listings.length > 0 ? (
                  <Flex
                    component="ul"
                    vertical
                    gap="small"
                    className={styles.jobList}
                  >
                    {listings.map((job) => (
                      <li key={job.id}>
                        <JobListing job={job} />
                      </li>
                    ))}
                  </Flex>
                ) : (
                  <Empty
                    image={Empty.PRESENTED_IMAGE_SIMPLE}
                    description={t("noJobListingsYet")}
                  />
                )}
              </Card>
            </Flex>
          </Col>
          <Col xs={24} lg={8}>
            <CompanyOverview company={company} />
          </Col>
        </Row>
      </Flex>
    </CompaniesPage>
  );
}
