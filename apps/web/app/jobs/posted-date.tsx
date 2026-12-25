import { useLang } from "../i18n";
import { formatPosted } from "./format";
import { useToday } from "./today";

export function PostedDate({ postedAt }: { postedAt: string | null }) {
  const lang = useLang();
  const today = useToday();
  const label = formatPosted(postedAt, lang, today);
  return postedAt ? <time dateTime={postedAt}>{label}</time> : <>{label}</>;
}
