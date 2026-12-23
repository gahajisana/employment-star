/** Bundled assets and R2 objects share these public paths. */
export { companyLogoUrl } from "@employment-star/db/company-logo";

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
