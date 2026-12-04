import { useSyncExternalStore } from "react";

import { useLang } from "../i18n";
import { formatPosted } from "./format";

const subscribe = () => () => {};
const serverDay = () => new Date().toISOString().slice(0, 10);
function localDay() {
  const now = new Date();
  return new Date(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()))
    .toISOString()
    .slice(0, 10);
}

export function PostedDate({ postedAt }: { postedAt: string | null }) {
  const lang = useLang();
  // Match SSR on hydration, then use the jobseeker's local calendar day.
  const today = useSyncExternalStore(subscribe, localDay, serverDay);
  const label = formatPosted(postedAt, lang, today);
  return postedAt ? <time dateTime={postedAt}>{label}</time> : <>{label}</>;
}
