import type { Lang, MessageKey } from "../i18n";
import type { ClassCategory } from "./catalog.server";

export const CATEGORY: Record<
  ClassCategory,
  { label: MessageKey; tag: string; tile: string; icon: string }
> = {
  resume: {
    label: "resume",
    tag: "bg-brand-soft text-brand-dark",
    tile: "bg-linear-to-br from-[#EEF3FF] to-[#D3E0FF]",
    icon: "#1E3A8A",
  },
  interview: {
    label: "interview",
    tag: "bg-teal-soft text-[#0F766E]",
    tile: "bg-linear-to-br from-[#E6F6F4] to-[#C5EAE4]",
    icon: "#0F766E",
  },
  technical: {
    label: "technical",
    tag: "bg-amber-soft text-[#B45309]",
    tile: "bg-linear-to-br from-[#FDF3E3] to-[#F8DFB8]",
    icon: "#B45309",
  },
  workplace: {
    label: "workplace",
    tag: "bg-violet-soft text-[#6D28D9]",
    tile: "bg-linear-to-br from-[#F1EBFE] to-[#DDD0FC]",
    icon: "#6D28D9",
  },
};

export const loginLink = (lang: Lang, path: string) =>
  `/${lang}/login?redirectTo=${encodeURIComponent(path)}`;
