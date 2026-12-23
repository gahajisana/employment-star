/** Bundled assets and future R2 objects share these public paths. */
export function companyLogoUrl(key: string | null): string | null {
  const pattern =
    /^company-logos\/(?:[\w-]+\/)*[\w-]+\.(?:png|webp|jpe?g|avif)$/;
  return key && pattern.test(key) ? `/${key}` : null;
}

export function companyInitials(name: string): string {
  return (
    name
      .replace(/^PT\.?\s+/i, "")
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part.charAt(0).toUpperCase())
      .join("") || "?"
  );
}
