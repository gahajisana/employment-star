import { type } from "arktype";

import {
  API_ERROR_CODES,
  type ApiErrorCode,
  type ApiErrorStatus,
} from "../lib/http/api-result";
import {
  APPLICATION_STATUSES,
  MESSAGE_TO_EMPLOYER_MAX,
  MESSAGE_TYPES,
} from "./types";

const codes = API_ERROR_CODES;

function errorSchema<
  const Status extends ApiErrorStatus,
  const Codes extends ApiErrorCode[],
>(status: Status, ...errorCodes: Codes) {
  return type({
    ok: "false",
    status: type.unit(status),
    code: type.enumerated(...errorCodes),
  });
}

const unauthorized = errorSchema(401, codes.UNAUTHORIZED);
const notFound = errorSchema(404, codes.NOT_FOUND);

const status = type.enumerated(...APPLICATION_STATUSES);
const isoDate = "string"; // ISO 8601 in JSON.

const applicationSummary = type({
  id: "string",
  status,
  createdAt: isoDate,
  updatedAt: isoDate,
  job: {
    id: "string",
    title: "string",
    titleEn: "string | null",
    city: "string",
    company: "string",
  },
});

const message = type({
  id: "string",
  type: type.enumerated(...MESSAGE_TYPES),
  title: "string",
  body: "string",
  payload: "object | null",
  readAt: "string | null",
  createdAt: isoDate,
});

export const applicationContracts = {
  apply: {
    request: type({
      messageToEmployer: `string <= ${MESSAGE_TO_EMPLOYER_MAX} | undefined`,
    }),
    responses: {
      200: type({ ok: "true", applicationId: "string", created: "boolean" }),
      401: unauthorized,
      404: notFound,
      // Job closed or résumé below the 70% gate blocks submit (F20).
      409: errorSchema(409, codes.VALIDATION_FAILED).merge({
        reason: type.enumerated("job_closed", "resume_incomplete"),
        percent: "0 <= number.integer <= 100",
        missing: "string[]",
      }),
    },
  },
  listApplications: {
    responses: {
      200: type({
        ok: "true",
        items: applicationSummary.array(),
        nextCursor: "string | null",
      }),
      401: unauthorized,
    },
  },
  listMessages: {
    responses: {
      200: type({
        ok: "true",
        items: message.array(),
        nextCursor: "string | null",
        unread: type({
          application_progress: "number.integer >= 0",
          interview: "number.integer >= 0",
          system: "number.integer >= 0",
        }),
      }),
      401: unauthorized,
    },
  },
  getMessage: {
    responses: {
      200: type({ ok: "true", message, jobId: "string | null" }),
      401: unauthorized,
      404: notFound,
    },
  },
};
