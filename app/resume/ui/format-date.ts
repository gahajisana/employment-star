import type { Lang } from "../../i18n";

/** Version timestamps in WIB, whatever timezone the server or browser runs in. */
export function formatVersionDate(date: Date, lang: Lang): string {
  return new Intl.DateTimeFormat(lang === "id" ? "id-ID" : "en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Jakarta",
  }).format(date);
}
