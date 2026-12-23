import { Alert, Avatar, Button, ConfigProvider, theme } from "antd";
import { useState, type ReactNode } from "react";
import { useRevalidator } from "react-router";

import { HOME_THEME } from "../home/theme";
import { useT, type MessageKey } from "../i18n";
import { companyInitials } from "../jobs/logos";
import { sampleLogoColor } from "./logo-color";
import styles from "./companies.module.css";

const COMPANIES_THEME = {
  ...HOME_THEME,
  cssVar: { key: "companies" },
  token: {
    ...HOME_THEME.token,
    borderRadiusLG: 14,
    colorTextSecondary: "#64748B",
    colorTextDescription: "#64748B",
  },
};

export function CompaniesPage({ children }: { children: ReactNode }) {
  return (
    <ConfigProvider theme={COMPANIES_THEME}>
      <main className={`page-wrap px-gutter plain-headings ${styles.page}`}>
        {children}
      </main>
    </ConfigProvider>
  );
}

export function CompanyAvatar({
  company,
  size = 64,
  onLogoColor,
}: {
  company: { name: string; logoUrl: string | null };
  size?: number;
  onLogoColor?: (color: string) => void;
}) {
  const { token } = theme.useToken();
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const logoUrl = company.logoUrl !== failedUrl ? company.logoUrl : null;
  return (
    <Avatar
      aria-hidden
      size={size}
      shape="square"
      icon={<span>{companyInitials(company.name)}</span>}
      src={
        logoUrl && (
          <img
            alt=""
            src={logoUrl}
            className={styles.avatarImage}
            loading="lazy"
            decoding="async"
            onError={() => setFailedUrl(logoUrl)}
            onLoad={(event) => {
              const color = onLogoColor
                ? sampleLogoColor(event.currentTarget)
                : null;
              if (color) onLogoColor?.(color);
            }}
            ref={(image) => {
              if (image?.complete && image.naturalWidth === 0) {
                setFailedUrl(logoUrl);
              } else if (image?.complete && onLogoColor) {
                const color = sampleLogoColor(image);
                if (color) onLogoColor(color);
              }
            }}
          />
        )
      }
      style={{
        flexShrink: 0,
        background: logoUrl ? token.colorBgContainer : token.colorPrimaryBg,
        border: `1px solid ${token.colorBorderSecondary}`,
        borderRadius: token.borderRadiusLG,
        color: token.colorPrimary,
        fontSize: 20,
        fontWeight: token.fontWeightStrong,
      }}
    />
  );
}

export function CompaniesLoadError({ message }: { message: MessageKey }) {
  const t = useT();
  const { state, revalidate } = useRevalidator();
  return (
    <CompaniesPage>
      <Alert
        type="error"
        showIcon
        title={t(message)}
        action={
          <Button
            onClick={() => void revalidate()}
            loading={state === "loading"}
          >
            {t("retry")}
          </Button>
        }
      />
    </CompaniesPage>
  );
}
