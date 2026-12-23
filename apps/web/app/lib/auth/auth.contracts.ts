import { type } from "arktype";

import {
  API_ERROR_CODES,
  type ApiErrorCode,
  type ApiErrorStatus,
} from "../http/api-result";

export const SESSION_COOKIE_NAME = "__es_session";

// The service normalizes these values before checking them. The schemas describe
// the canonical inputs clients should send, not incidental parser coercions.
export const emailAddress = type("0 < string <= 100").and(
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
);
export const otpCode = type(/^\d{6}$/).describe(
  "Six-digit email code, sent as a string to preserve leading zeros.",
);

const language = type("string").describe(
  "Preferred language (en or id). Omitted or unsupported values default to en.",
);
const redirectTo = type("string").describe(
  "Requested application path after success. The endpoint supplies a fallback.",
);
const userFields = { id: "string", email: "string | null" } as const;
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

export const authContracts = {
  sendCode: {
    request: type({ email: emailAddress, "lang?": language }),
    responses: {
      200: type({ ok: "true", cooldownSeconds: "number.integer >= 0" }),
      400: errorSchema(400, codes.INVALID_EMAIL),
      429: errorSchema(429, codes.RATE_LIMITED).merge({
        "retryAfterSeconds?": "number.integer > 0",
      }),
      502: errorSchema(502, codes.EMAIL_SEND_FAILED),
    },
  },
  verify: {
    request: type({
      email: emailAddress,
      code: otpCode,
      "lang?": language,
      "redirectTo?": redirectTo,
    }),
    responses: {
      200: type({ ok: "true", user: userFields, redirectTo: "string" }),
      400: errorSchema(
        400,
        codes.INVALID_EMAIL,
        codes.INVALID_CODE,
        codes.OTP_EXPIRED,
        codes.OTP_INVALID,
      ),
      429: errorSchema(429, codes.OTP_TOO_MANY_ATTEMPTS),
    },
  },
  logout: {
    request: type({ "redirectTo?": redirectTo }),
    responses: { 200: type({ ok: "true" }) },
  },
  session: {
    responses: {
      200: type({ authenticated: "false", user: "null" }).or({
        authenticated: "true",
        user: { ...userFields, preferredLang: "string" },
      }),
    },
  },
};
