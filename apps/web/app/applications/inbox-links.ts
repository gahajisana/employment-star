import type { Lang } from "../i18n";
import type { ApplicationStatus, MessageType } from "./types";

export const DEFAULT_INBOX_TAB = "application_progress";

type InboxLinkOptions = {
  tab?: MessageType;
  status?: ApplicationStatus;
  cursor?: string | null;
  application?: string;
  message?: string;
};

export function inboxLink(lang: Lang, options: InboxLinkOptions = {}) {
  const {
    tab = DEFAULT_INBOX_TAB,
    status,
    cursor,
    application,
    message,
  } = options;
  const search = new URLSearchParams();
  if (tab !== DEFAULT_INBOX_TAB) search.set("tab", tab);
  if (status) search.set("status", status);
  // Old progress-message cursors use message IDs. The application list uses its own key.
  if (cursor)
    search.set(tab === DEFAULT_INBOX_TAB ? "after" : "cursor", cursor);
  if (application) search.set("application", application);
  if (message) search.set("message", message);
  const query = search.toString();
  return `/${lang}/messages${query ? `?${query}` : ""}`;
}
