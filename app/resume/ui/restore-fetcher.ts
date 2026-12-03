import type { FetcherWithComponents } from "react-router";

/** True once the history action answered 409: the CV changed elsewhere. */
export const isConflict = (fetcher: FetcherWithComponents<unknown>): boolean =>
  !!fetcher.data &&
  typeof fetcher.data === "object" &&
  "conflict" in fetcher.data;
