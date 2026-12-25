import { describe, expect, it } from "vitest";

import {
  companyLogoContentType,
  companyLogoUrl,
  isCompanyLogoKey,
} from "@employment-star/db/company-logo";
import { companyLogoResponse } from "@employment-star/db/company-logo.server";

import { companyInitials } from "./logos";

describe("companyLogoUrl", () => {
  it("accepts bundled and employer-uploaded logo keys", () => {
    expect(companyLogoUrl("company-logos/cmp_example.png")).toBe(
      "/company-logos/cmp_example.png",
    );
    expect(companyLogoUrl("company-logos/employer/abc-123.webp")).toBe(
      "/company-logos/employer/abc-123.webp",
    );
    expect(isCompanyLogoKey("company-logos/employer/abc-123.avif")).toBe(true);
  });

  it("rejects invalid keys and null", () => {
    expect(companyLogoUrl(null)).toBeNull();
    expect(companyLogoUrl("company-logos/../secret.png")).toBeNull();
    expect(companyLogoUrl("company-logos/employer/icon.svg")).toBeNull();
  });
});

describe("companyLogoResponse", () => {
  it("returns 404 for invalid keys without touching R2", async () => {
    let called = false;
    const bucket = {
      async get() {
        called = true;
        return null;
      },
    } as unknown as R2Bucket;

    const response = await companyLogoResponse(
      bucket,
      "company-logos/../secret.png",
    );

    expect(response.status).toBe(404);
    expect(called).toBe(false);
  });

  it("returns 404 when the object is missing", async () => {
    const bucket = {
      async get() {
        return null;
      },
    } as unknown as R2Bucket;
    const response = await companyLogoResponse(
      bucket,
      "company-logos/employer/missing.avif",
    );
    expect(response.status).toBe(404);
  });

  it("serves an R2 object with its stored metadata", async () => {
    const bucket = {
      async get(key: string) {
        expect(key).toBe("company-logos/employer/abc.png");
        return {
          body: new Response("png").body as ReadableStream,
          httpEtag: '"etag"',
          httpMetadata: {
            contentType: "image/png",
            cacheControl: "public, max-age=60",
          },
        };
      },
    } as unknown as R2Bucket;

    const response = await companyLogoResponse(
      bucket,
      "company-logos/employer/abc.png",
    );

    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("image/png");
    expect(response.headers.get("Cache-Control")).toBe("public, max-age=60");
    expect(response.headers.get("ETag")).toBe('"etag"');
  });

  it("derives content type from the key extension", () => {
    expect(companyLogoContentType("company-logos/x.JPG")).toBe("image/jpeg");
    expect(companyLogoContentType("company-logos/x.unknown")).toBeNull();
  });
});

describe("companyInitials", () => {
  it("uses the first two words without a PT prefix", () => {
    expect(companyInitials("PT Demo Star")).toBe("DS");
  });
});
