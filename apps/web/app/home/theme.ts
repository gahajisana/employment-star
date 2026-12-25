import type { ThemeConfig } from "antd";

// Style the search controls and results within the shared site layout.
export const HOME_THEME: ThemeConfig = {
  cssVar: { key: "home" },
  token: {
    colorPrimary: "#1E3A8A",
    colorInfo: "#1E3A8A",
    colorInfoBg: "#bfddff",
    colorError: "#ff3025",
    colorErrorBg: "#fff1f0",
    colorBgLayout: "#FFFFFF",
    colorText: "#111827",
    colorTextSecondary: "#85858f",
    colorTextPlaceholder: "#6b7280",
    colorBorder: "#e2e2e8",
    colorBorderSecondary: "#e7e9f0",
    borderRadius: 6,
    borderRadiusLG: 8,
    controlHeight: 42,
    controlHeightSM: 30,
    fontSize: 16,
    fontSizeSM: 14,
    fontSizeHeading2: 22,
    fontSizeHeading3: 20,
    fontSizeHeading4: 20,
    boxShadowTertiary: "0 3px 12px rgba(25, 35, 65, 0.05)",
  },
  components: {
    Avatar: { borderRadius: 0, colorTextPlaceholder: "#d9d9d9" },
    Button: { primaryShadow: "none", defaultShadow: "none", paddingInline: 18 },
    Card: { bodyPadding: 20, bodyPaddingSM: 18 },
    Form: { itemMarginBottom: 0 },
    Select: {
      colorTextPlaceholder: "#111827",
      // Brand-soft highlight instead of antd's grey for the chosen option.
      optionSelectedBg: "#EEF3FF",
      optionSelectedColor: "#172554",
      optionActiveBg: "#F4F7FD",
      controlItemBgActiveHover: "#E3ECFF",
    },
    Tag: { borderRadiusSM: 4 },
    Typography: { titleMarginTop: 0, titleMarginBottom: 0 },
  },
};
