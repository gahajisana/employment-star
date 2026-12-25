import { companyLogoContentType, isCompanyLogoKey } from "./company-logo";

/**
 * Serves a company logo object from R2. Returns 404 for invalid keys or
 * missing objects; bundled seed logos are served earlier by static assets.
 */
export async function companyLogoResponse(
  bucket: R2Bucket,
  key: string,
): Promise<Response> {
  if (!isCompanyLogoKey(key)) {
    return new Response("Not found", { status: 404 });
  }
  const object = await bucket.get(key);
  if (!object) {
    return new Response("Not found", { status: 404 });
  }
  const headers = new Headers();
  headers.set(
    "Content-Type",
    object.httpMetadata?.contentType ??
      companyLogoContentType(key) ??
      "application/octet-stream",
  );
  headers.set(
    "Cache-Control",
    object.httpMetadata?.cacheControl ?? "public, max-age=31536000, immutable",
  );
  if (object.httpEtag) {
    headers.set("ETag", object.httpEtag);
  }
  return new Response(object.body, { headers });
}
