/** A version number from the URL: a positive integer written in plain digits, else null. */
export function parseVersionNumber(param: string | undefined): number | null {
  if (!param || !/^[1-9]\d{0,8}$/.test(param)) return null;
  return Number(param);
}

/** The `baseVersion` a form posts: a non-negative integer in plain digits, else null (never 0 by default). */
export function parseBaseVersion(
  value: FormDataEntryValue | null,
): number | null {
  if (typeof value !== "string" || !/^(0|[1-9]\d{0,8})$/.test(value))
    return null;
  return Number(value);
}
