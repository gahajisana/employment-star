import type { Lang, MessageKey } from "../i18n";
import type { ClassCategory } from "./catalog.server";

export const CATEGORY: Record<
  ClassCategory,
  {
    label: MessageKey;
    tag: string;
    tile: string;
    icon: string;
    /** SVG path (24×24 stroke) drawn on the class card. */
    glyph: string;
  }
> = {
  resume: {
    label: "resume",
    glyph:
      "M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M9 13h6M9 17h4",
    tag: "bg-brand-soft text-brand-dark",
    tile: "bg-linear-to-br from-[#EEF3FF] to-[#D3E0FF]",
    icon: "#1E3A8A",
  },
  interview: {
    label: "interview",
    glyph: "M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.4A8 8 0 1 1 21 12z",
    tag: "bg-teal-soft text-[#0F766E]",
    tile: "bg-linear-to-br from-[#E6F6F4] to-[#C5EAE4]",
    icon: "#0F766E",
  },
  technical: {
    label: "technical",
    glyph: "M4 5h16v11H4zM8 20h8M12 16v4",
    tag: "bg-amber-soft text-[#B45309]",
    tile: "bg-linear-to-br from-[#FDF3E3] to-[#F8DFB8]",
    icon: "#B45309",
  },
  workplace: {
    label: "workplace",
    glyph: "M4 8h16v11H4zM9 8V6a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M4 13h16",
    tag: "bg-violet-soft text-[#6D28D9]",
    tile: "bg-linear-to-br from-[#F1EBFE] to-[#DDD0FC]",
    icon: "#6D28D9",
  },
};

export const loginLink = (lang: Lang, path: string) =>
  `/${lang}/login?redirectTo=${encodeURIComponent(path)}`;
