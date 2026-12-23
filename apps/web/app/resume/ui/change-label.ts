import type { MessageKey } from "../../i18n";
import type { VersionChange } from "../resume.server";

type T = (key: MessageKey, vars?: Record<string, string | number>) => string;

/** One-line description of what a version changed, e.g. "Education updated". */
export function changeLabel(change: VersionChange, t: T): string {
  if (change.kind === "restore")
    return t("restoredFromVersionNumber", { number: change.from });
  return t(change.cleared ? "sectionCleared" : "sectionUpdated", {
    section: t(change.section),
  });
}
