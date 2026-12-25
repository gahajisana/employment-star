/**
 * Company logos are stored in R2 (or bundled as static assets) under keys like
 * `company-logos/employer/<uuid>.png` and served from the same public path.
 */
const COMPANY_LOGO_KEY_PATTERN =
  /^company-logos\/(?:[\w-]+\/)*[\w-]+\.(?:png|webp|jpe?g|avif)$/;

export const COMPANY_LOGO_MAX_BYTES = 2 * 1024 * 1024;

/** Accepted upload MIME types mapped to the file extension used in the key. */
export const COMPANY_LOGO_UPLOAD_TYPES: Record<string, string> = {
  "image/png": "png",
  "image/jpeg": "jpg",
  "image/webp": "webp",
  "image/avif": "avif",
};

const COMPANY_LOGO_CONTENT_TYPES: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
  avif: "image/avif",
};

export function isCompanyLogoKey(key: string): boolean {
  return COMPANY_LOGO_KEY_PATTERN.test(key);
}

export function companyLogoUrl(key: string | null): string | null {
  return key && isCompanyLogoKey(key) ? `/${key}` : null;
}

export function companyLogoContentType(key: string): string | null {
  const match = /\.([a-z0-9]+)$/i.exec(key);
  if (!match) return null;
  return COMPANY_LOGO_CONTENT_TYPES[match[1].toLowerCase()] ?? null;
}
