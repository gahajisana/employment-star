// Application + message domain enums (F21-F26). Pure: no I/O.

import type { MessageKey } from "../i18n";

/** Spec statuses, in lifecycle order. ID copy: Terkirim / Menunggu / Diundang wawancara / Tidak sesuai. */
export const APPLICATION_STATUSES = [
  "delivered",
  "pending",
  "interview_invited",
  "not_suitable",
] as const;
export type ApplicationStatus = (typeof APPLICATION_STATUSES)[number];

/** Glossary key for each status label. */
export const STATUS_KEY = {
  delivered: "delivered",
  pending: "pending",
  interview_invited: "interviewInvited",
  not_suitable: "notSuitable",
} as const satisfies Record<ApplicationStatus, MessageKey>;

/** Badge classes: status as text AND colour, never colour alone (P10). */
export const STATUS_STYLE: Record<ApplicationStatus, string> = {
  delivered: "bg-[#EFF6FF] text-[#1D4ED8]",
  pending: "bg-[#FFFBEB] text-[#92400E]",
  interview_invited: "bg-[#F0FDF4] text-[#15803D]",
  not_suitable: "bg-[#FEF2F2] text-[#B91C1C]",
};

export const MESSAGE_TYPES = [
  "application_progress",
  "interview",
  "system",
] as const;
export type MessageType = (typeof MESSAGE_TYPES)[number];

/** Spec rule: optional note to the employer, plain text, 0-500 chars. */
export const MESSAGE_TO_EMPLOYER_MAX = 500;

export type InterviewPayload = {
  time?: string;
  format?: string;
  state?: string;
};
