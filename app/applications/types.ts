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

export const APPLICATION_STATUS_LABEL: Record<ApplicationStatus, MessageKey> = {
  delivered: "delivered",
  pending: "pendingConfirmation",
  interview_invited: "interviewInvited",
  not_suitable: "notSuitable",
};

export function parseApplicationStatus(
  value: unknown,
): ApplicationStatus | undefined {
  return APPLICATION_STATUSES.find((status) => status === value);
}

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
  details?: string;
  link?: string;
};
