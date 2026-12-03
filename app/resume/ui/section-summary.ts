import type { MessageKey } from "../../i18n";
import {
  LIST_SECTION_IDS,
  type ListSectionId,
  type ResumeContent,
  type SectionId,
} from "../types";

type T = (key: MessageKey, vars?: Record<string, string | number>) => string;

/** One short line under a section name on the CV overview. */
export function summarize(
  content: ResumeContent,
  section: SectionId,
  t: T,
): string {
  if (section === "basicInformation")
    return content.basicInformation?.fullName ?? "";
  if (!(LIST_SECTION_IDS as readonly string[]).includes(section)) return "";
  const { entries, none } = content[section as ListSectionId];
  if (entries.length) return t("countEntries", { count: entries.length });
  return none ? t("iDonTHaveAnyYet") : "";
}
