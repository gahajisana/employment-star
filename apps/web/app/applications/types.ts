// Application + message domain enums (F21-F26). Pure: no I/O.
import type { MessageKey } from "../i18n";

import {
  APPLICATION_STATUSES,
  MESSAGE_TYPES,
  type ApplicationStatus,
  type MessageType,
} from "@employment-star/db/types";

export { APPLICATION_STATUSES, MESSAGE_TYPES };
export type { ApplicationStatus, MessageType };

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

/** Spec rule: optional note to the employer, plain text, 0-500 chars. */
export const MESSAGE_TO_EMPLOYER_MAX = 500;

export type InterviewPayload = {
  time?: string;
  format?: string;
  state?: string;
  details?: string;
  link?: string;
};
