import {
  API_ERROR_CODES,
  apiError,
  type ApiErrorCode,
  type ApiErrorStatus,
} from "../lib/http/api-result";

export function jobApiError(
  status: ApiErrorStatus,
  code: ApiErrorCode,
  extra: Record<string, unknown> = {},
): Response {
  return Response.json(apiError(status, code, extra), {
    status,
    headers: status === 405 ? { Allow: "GET, HEAD" } : undefined,
  });
}

export const methodNotAllowed = () =>
  jobApiError(405, API_ERROR_CODES.METHOD_NOT_ALLOWED);
