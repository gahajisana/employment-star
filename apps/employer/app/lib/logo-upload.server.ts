import {
  COMPANY_LOGO_MAX_BYTES,
  COMPANY_LOGO_UPLOAD_TYPES,
} from "@employment-star/db/company-logo";

export const COMPANY_LOGO_UPLOAD_PREFIX = "company-logos/employer/";

export function isUploadedFile(
  value: FormDataEntryValue | null,
): value is File {
  return typeof value === "object" && value !== null;
}

/**
 * Validates and stores an uploaded company icon in R2 under a new immutable
 * key. Returns the key to save on `companies.logo_key`.
 */
export async function uploadCompanyLogo(
  bucket: R2Bucket,
  file: File,
): Promise<string> {
  const contentType = file.type.toLowerCase();
  const extension = COMPANY_LOGO_UPLOAD_TYPES[contentType];
  if (!extension) {
    throw new Error("Company icon must be a PNG, JPG, WebP, or AVIF image.");
  }
  if (file.size === 0) {
    throw new Error("Company icon file is empty.");
  }
  if (file.size > COMPANY_LOGO_MAX_BYTES) {
    throw new Error("Company icon must be 2 MB or smaller.");
  }

  const key = `${COMPANY_LOGO_UPLOAD_PREFIX}${crypto.randomUUID()}.${extension}`;
  await bucket.put(key, await file.arrayBuffer(), {
    httpMetadata: {
      contentType,
      cacheControl: "public, max-age=31536000, immutable",
    },
  });
  return key;
}

/** Best-effort cleanup of a previously uploaded logo object. */
export async function deleteUploadedCompanyLogo(
  bucket: R2Bucket,
  key: string | null | undefined,
): Promise<void> {
  if (!key || !key.startsWith(COMPANY_LOGO_UPLOAD_PREFIX)) return;
  try {
    await bucket.delete(key);
  } catch {
    // Orphaned objects are harmless; don't fail the request on cleanup.
  }
}
