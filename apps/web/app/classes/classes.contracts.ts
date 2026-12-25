import { type } from "arktype";

import { API_ERROR_CODES } from "../lib/http/api-result";

const category = type.enumerated(
  "resume",
  "interview",
  "technical",
  "workplace",
);
const count = type("number.integer >= 0");

const error = (status: 400 | 401 | 404, code: string) =>
  type({ ok: "false", status: type.unit(status), code: type.unit(code) });

const summary = type({
  id: "string",
  title: "string",
  category,
  cover: "string",
  minutes: count,
  chapterCount: count,
  done: count.or("null"),
});

// A locked chapter must carry nothing but its title: extra keys fail.
const lockedChapter = type({
  "+": "reject",
  n: "number.integer >= 1",
  title: "string",
  locked: "true",
  done: "boolean",
});
const openChapter = type({
  n: "number.integer >= 1",
  title: "string",
  locked: "false",
  done: "boolean",
  body: "string",
  points: "string[]",
  videoUrl: "string | null",
});

export const classesContracts = {
  listClasses: {
    responses: { 200: type({ ok: "true", classes: summary.array() }) },
  },
  getClass: {
    responses: {
      200: type({
        ok: "true",
        class: {
          id: "string",
          title: "string",
          category,
          minutes: count,
          done: count.or("null"),
          chapters: lockedChapter.or(openChapter).array(),
        },
      }),
      404: error(404, API_ERROR_CODES.NOT_FOUND),
    },
  },
  setProgress: {
    request: type({ done: "boolean" }),
    responses: {
      200: type({ ok: "true", done: count, total: count }),
      400: error(400, API_ERROR_CODES.VALIDATION_FAILED).merge({
        errors: "object",
      }),
      401: error(401, API_ERROR_CODES.UNAUTHORIZED),
      404: error(404, API_ERROR_CODES.NOT_FOUND),
    },
  },
};
