import {
  INTERVIEW_FORMATS,
  TIME_ZONES,
  type InterviewFormat,
  type TimeZone,
} from "@employment-star/db/types";

import type { MessageKey } from "./i18n";

export const LINK_MAX = 300;
export const ADDRESS_MAX = 250;
export const CONTACT_MAX = 100;
export const MESSAGE_MAX = 500;
const NOTICE_MS = 30 * 60_000;

export type Interview = {
  scheduledAt: Date;
  zone: TimeZone;
  format: InterviewFormat;
  meetingLink: string | null;
  address: string | null;
  contactNote: string | null;
  message: string | null;
};

/** The moment as wall-clock time in its zone, readable with UTC getters. */
export function wallClock(at: Date, zone: TimeZone): Date {
  return new Date(at.getTime() + TIME_ZONES[zone] * 3_600_000);
}

export function parseInterview(
  form: FormData,
  now = new Date(),
): { ok: true; value: Interview } | { ok: false; error: MessageKey } {
  const read = (key: string) => String(form.get(key) ?? "").trim();
  const fail = (error: MessageKey) => ({ ok: false as const, error });

  const zone = read("zone");
  const local = `${read("date")}T${read("time")}`;
  // Reading the wall clock as UTC keeps it the same on any server.
  const wall = new Date(`${local}:00Z`);
  if (
    !Object.hasOwn(TIME_ZONES, zone) ||
    !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(local) ||
    Number.isNaN(wall.getTime())
  )
    return fail("errorTime");
  const scheduledAt = new Date(
    wall.getTime() - TIME_ZONES[zone as TimeZone] * 3_600_000,
  );
  if (scheduledAt.getTime() < now.getTime() + NOTICE_MS)
    return fail("errorTooSoon");

  const format = INTERVIEW_FORMATS.find((f) => f === read("format"));
  if (!format) return fail("errorFormat");

  const link = read("link");
  const url = URL.parse(link);
  if (
    format === "online" &&
    (link.length > LINK_MAX ||
      !url ||
      !["http:", "https:"].includes(url.protocol))
  )
    return fail("errorLink");
  const address = read("address");
  if (format === "onSite" && (!address || address.length > ADDRESS_MAX))
    return fail("errorAddress");

  const contactNote = read("contact");
  // Browsers send line breaks as CRLF but count them as one character.
  const message = read("message").replace(/\r\n/g, "\n");
  if (contactNote.length > CONTACT_MAX || message.length > MESSAGE_MAX)
    return fail("errorTooLong");

  return {
    ok: true,
    value: {
      scheduledAt,
      zone: zone as TimeZone,
      format,
      meetingLink: format === "online" ? link : null,
      address: format === "onSite" ? address : null,
      contactNote: contactNote || null,
      message: message || null,
    },
  };
}
