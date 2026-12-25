/** Returns a same-origin path suitable for a redirect. */
export function sanitizeRedirectTo(
  value: string | null | undefined,
  fallback: string,
): string {
  if (!value?.startsWith("/") || value.startsWith("//")) return fallback;

  const base = "https://redirect.invalid";
  try {
    const { origin, pathname, search, hash } = new URL(value, base);
    if (origin !== base || pathname.startsWith("//")) return fallback;
    return `${pathname}${search}${hash}`;
  } catch {
    return fallback;
  }
}
