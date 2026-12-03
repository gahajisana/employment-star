import { Alert, Button, Descriptions, Drawer, Flex, Typography } from "antd";
import { Link, useLocation } from "react-router";

import { useLang, useT, type MessageKey } from "../i18n";
import { jobDetailLink } from "../jobs/links";
import { DEMO_JOBS, type DemoEmployer } from "./demo";

export type HomePreview =
  | { kind: "employer"; item: DemoEmployer }
  | { kind: "feature"; title: MessageKey; description: MessageKey };

interface PreviewDrawerProps {
  preview: HomePreview | null;
  onClose: () => void;
}

export function PreviewDrawer({ preview, onClose }: PreviewDrawerProps) {
  const t = useT();
  const lang = useLang();
  const { search } = useLocation();
  const title =
    preview?.kind === "feature" ? t(preview.title) : t("aboutTheCompany");

  return (
    <Drawer
      title={title}
      size="large"
      open={preview !== null}
      onClose={onClose}
      footer={<Button onClick={onClose}>{t("close")}</Button>}
    >
      {preview?.kind === "feature" ? (
        <Flex vertical gap="large">
          <Typography.Paragraph>{t(preview.description)}</Typography.Paragraph>
          <Alert
            type="info"
            showIcon
            title={t("comingSoon")}
            description={t("thisFeatureWillBeAvailableInALaterUpdate")}
          />
        </Flex>
      ) : preview ? (
        <Flex vertical gap="large">
          <Alert
            type="info"
            showIcon
            title={t("frontEndPreview")}
            description={t(
              "theseAreSampleListingsApplicationsAndLiveCompanyDataWillBeConnectedLater",
            )}
          />

          <Typography.Title level={3}>{preview.item.name}</Typography.Title>
          <Descriptions
            bordered
            column={1}
            size="small"
            items={[
              {
                key: "industry",
                label: t("industry"),
                children: preview.item.industry,
              },
              {
                key: "location",
                label: t("location"),
                children: `${preview.item.city}, ${preview.item.province}`,
              },
            ]}
          />
          <Typography.Paragraph>
            {preview.item.description}
          </Typography.Paragraph>
          <Typography.Title level={4}>{t("openPositions")}</Typography.Title>
          <Flex vertical align="start" gap="small">
            {DEMO_JOBS.filter((job) => job.employerId === preview.item.id).map(
              (job) => (
                <Link
                  key={job.id}
                  to={jobDetailLink(lang, job.id, search)}
                  className="text-[#1D5DD8] no-underline hover:underline"
                >
                  {job.title}
                </Link>
              ),
            )}
          </Flex>
        </Flex>
      ) : null}
    </Drawer>
  );
}
