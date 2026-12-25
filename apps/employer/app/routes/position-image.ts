import { env } from "cloudflare:workers";
import { data } from "react-router";

import { isUploadedFile, uploadCompanyLogo } from "../lib/logo-upload.server";
import { requireEmployer } from "../lib/session.server";
import type { Route } from "./+types/position-image";

/**
 * Stores one image of a job description next to the company logos, because both
 * apps already serve that path from R2.
 * shortcut: images removed from a description stay in the bucket; clean them up
 * if storage ever matters.
 */
export async function action({ request }: Route.ActionArgs) {
  await requireEmployer(request, env);
  const file = (await request.formData()).get("image");
  if (!isUploadedFile(file)) return data({ url: null }, { status: 400 });
  try {
    return { url: `/${await uploadCompanyLogo(env.COMPANY_LOGOS, file)}` };
  } catch {
    return data({ url: null }, { status: 400 });
  }
}
