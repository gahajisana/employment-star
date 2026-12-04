import { type } from "arktype";

import {
  API_ERROR_CODES,
  type ApiErrorCode,
  type ApiErrorStatus,
} from "../lib/http/api-result";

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
const conflict = errorSchema(409, codes.VERSION_CONFLICT);
// Field errors are `{ key, vars? }` leaves nested by field or entry index (SectionErrors).
const validationFailed = errorSchema(400, codes.VALIDATION_FAILED).merge({
  errors: "object",
});

const version = type("number.integer >= 0");
const completeness = type({
  percent: "0 <= number.integer <= 100",
  missing: "string[]",
});
// Dates are ISO 8601 strings in JSON.
const change = type({
  kind: "'section'",
  section: "string",
  cleared: "boolean",
}).or({
  kind: "'restore'",
  from: "number.integer >= 1",
});
const saved = type({ ok: "true", version, completeness });
const baseVersionRequest = type({ baseVersion: version });

export const resumeContracts = {
  getResume: {
    responses: {
      200: type({
        ok: "true",
        content: "object",
        jobIntention: "object | null",
        version,
        completeness,
      }),
      401: unauthorized,
    },
  },
  saveSection: {
    request: type({ data: "unknown", baseVersion: version }),
    responses: {
      200: saved,
      400: validationFailed,
      401: unauthorized,
      404: notFound,
      409: conflict,
    },
  },
  saveJobIntention: {
    request: type("object").describe(
      "Job intention fields (see profile job-intention).",
    ),
    responses: {
      200: type({ ok: "true", completeness }),
      400: validationFailed,
      401: unauthorized,
    },
  },
  listVersions: {
    responses: {
      200: type({
        ok: "true",
        versions: type({
          number: "number.integer >= 1",
          createdAt: "string",
          change,
          completeness: "number.integer",
        }).array(),
      }),
      401: unauthorized,
    },
  },
  getVersion: {
    responses: {
      200: type({
        ok: "true",
        number: "number.integer >= 1",
        content: "object",
        createdAt: "string",
        change,
      }),
      401: unauthorized,
      404: notFound,
    },
  },
  restoreVersion: {
    request: baseVersionRequest,
    responses: {
      200: saved,
      400: validationFailed,
      401: unauthorized,
      404: notFound,
      409: conflict,
    },
  },
  applyCheck: {
    responses: {
      200: type({
        ok: "true",
        percent: "0 <= number.integer <= 100",
        missing: "string[]",
        canApply: "boolean",
        versionId: "string | null",
      }),
      401: unauthorized,
    },
  },
};
