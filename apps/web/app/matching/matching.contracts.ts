import { type } from "arktype";

import { jobSummary } from "../jobs/jobs.contracts";
import { API_ERROR_CODES } from "../lib/http/api-result";

const match = type({
  score: "0 <= number.integer <= 100",
  reasons: "string[]",
  checks: type({
    criterion: "string",
    met: "boolean | null",
    key: "string",
    "vars?": "object",
  }).array(),
});

export const matchingContracts = {
  getRecommendations: {
    responses: {
      200: type({
        ok: "true",
        cvReady: "boolean",
        items: type({ job: jobSummary, match }).array().atMostLength(6),
      }),
      401: type({
        ok: "false",
        status: "401",
        code: type.unit(API_ERROR_CODES.UNAUTHORIZED),
      }),
    },
  },
};
