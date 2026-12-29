import { env } from "cloudflare:workers";
import {
  data,
  Form,
  Link,
  redirect,
  useActionData,
  useLoaderData,
  useNavigation,
} from "react-router";

import { createDb } from "@employment-star/db";
import { companyLogoUrl } from "@employment-star/db/company-logo";
import { upsertEmployerUserByEmail } from "@employment-star/db/repositories/employer.server";
import { JOB_TYPES, WORK_TYPES } from "@employment-star/db/types";

import { NEW_COMPANY_VALUE } from "../lib/constants";
import {
  createEmployerJob,
  getCompanyLogoKey,
  getEmployerStats,
  listCompanyOptions,
  listRecentJobs,
  setCompanyLogoKey,
} from "../lib/employer.server";
import {
  deleteUploadedCompanyLogo,
  isUploadedFile,
  uploadCompanyLogo,
} from "../lib/logo-upload.server";
import {
  createEmployerSessionHeader,
  destroyEmployerSessionHeader,
  getCurrentEmployer,
} from "../lib/session.server";
import type { Route } from "./+types/home";

export function meta() {
  return [{ title: "Employer demo · Employment Star" }];
}

export async function loader({ request }: Route.LoaderArgs) {
  const db = createDb(env.DB);
  const employer = await getCurrentEmployer(request, env);
  const [stats, companies, recentJobs] = await Promise.all([
    getEmployerStats(db),
    listCompanyOptions(db),
    listRecentJobs(db),
  ]);

  return data(
    {
      employer: employer ? { id: employer.id, email: employer.email } : null,
      stats,
      companies,
      recentJobs,
      posted: new URL(request.url).searchParams.has("posted"),
      logoUpdated: new URL(request.url).searchParams.has("logoUpdated"),
    },
    {
      headers: { "Cache-Control": "private, no-store" },
    },
  );
}

export async function action({ request }: Route.ActionArgs) {
  const form = await request.formData();
  const intent = String(form.get("intent") ?? "");
  const db = createDb(env.DB);

  if (intent === "login") {
    const email = String(form.get("email") ?? "")
      .trim()
      .toLowerCase();
    if (email.length > 100 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return data({ error: "Enter a valid email address." }, { status: 400 });
    }
    const employer = await upsertEmployerUserByEmail(db, email, new Date());
    const cookie = await createEmployerSessionHeader(request, env, employer.id);
    return redirect("/", { headers: { "Set-Cookie": cookie } });
  }

  if (intent === "logout") {
    const cookie = await destroyEmployerSessionHeader(request, env);
    return redirect("/", { headers: { "Set-Cookie": cookie } });
  }

  if (intent === "postJob") {
    const employer = await getCurrentEmployer(request, env);
    if (!employer) {
      return data({ error: "Sign in before posting a job." }, { status: 401 });
    }
    const draft = form.get("draft") === "1";
    let uploadedLogoKey: string | null = null;
    try {
      const logo = form.get("logo");
      if (isUploadedFile(logo) && logo.size > 0) {
        uploadedLogoKey = await uploadCompanyLogo(env.COMPANY_LOGOS, logo);
      }
      await createEmployerJob(db, employer, {
        title: String(form.get("title") ?? ""),
        companyId: String(form.get("companyId") ?? ""),
        newCompanyName: String(form.get("newCompanyName") ?? ""),
        city: String(form.get("city") ?? ""),
        province: String(form.get("province") ?? ""),
        jobType: String(form.get("jobType") ?? ""),
        workType: String(form.get("workType") ?? ""),
        responsibilities: String(form.get("responsibilities") ?? ""),
        requirements: String(form.get("requirements") ?? ""),
        logoKey: uploadedLogoKey,
        draft,
      });
    } catch (error) {
      await deleteUploadedCompanyLogo(env.COMPANY_LOGOS, uploadedLogoKey);
      return data(
        {
          error:
            error instanceof Error ? error.message : "Could not post the job.",
        },
        { status: 400 },
      );
    }
    return redirect(draft ? "/en/positions?tab=draft" : "/?posted=1");
  }

  if (intent === "uploadLogo") {
    const employer = await getCurrentEmployer(request, env);
    if (!employer) {
      return data(
        { error: "Sign in before uploading a company icon." },
        { status: 401 },
      );
    }
    const companyId = String(form.get("companyId") ?? "");
    const logo = form.get("logo");
    if (!companyId) {
      return data({ error: "Choose a company." }, { status: 400 });
    }
    if (!isUploadedFile(logo) || logo.size === 0) {
      return data(
        { error: "Choose an image file to upload." },
        { status: 400 },
      );
    }
    const company = await getCompanyLogoKey(db, companyId);
    if (!company) {
      return data(
        { error: "Selected company no longer exists." },
        { status: 400 },
      );
    }
    let uploadedLogoKey: string | null = null;
    try {
      uploadedLogoKey = await uploadCompanyLogo(env.COMPANY_LOGOS, logo);
      await setCompanyLogoKey(db, companyId, uploadedLogoKey);
    } catch (error) {
      await deleteUploadedCompanyLogo(env.COMPANY_LOGOS, uploadedLogoKey);
      return data(
        {
          error:
            error instanceof Error
              ? error.message
              : "Could not upload the company icon.",
        },
        { status: 400 },
      );
    }
    await deleteUploadedCompanyLogo(env.COMPANY_LOGOS, company.logoKey);
    return redirect("/?logoUpdated=1");
  }

  return data({ error: "Unknown action." }, { status: 400 });
}

export default function EmployerHome() {
  const { employer, stats, companies, recentJobs, posted, logoUpdated } =
    useLoaderData<typeof loader>();
  const actionData = useActionData<typeof action>();
  const navigation = useNavigation();
  const submitting = navigation.state !== "idle";

  return (
    <main className="shell">
      <header className="topbar">
        <div className="brand">
          <img src="/logo.png" alt="" width={34} height={34} />
          <span>
            Employment <em>Star</em>
          </span>
        </div>
        <span className="pill">Employer Worker · demo</span>
      </header>

      <section className="hero">
        <h1>
          Post jobs to the <em>shared catalog.</em>
        </h1>
        <p>
          This page is served by a second Cloudflare Worker with its own
          employer login and session cookie. It reads and writes the same D1
          database as the seeker site, through the shared{" "}
          <code>@employment-star/db</code> schema.
        </p>
      </section>

      <section className="stats" aria-label="Shared database stats">
        <div className="stat">
          <span className="stat-label">Jobs in shared D1</span>
          <strong>{stats.jobs}</strong>
        </div>
        <div className="stat">
          <span className="stat-label">Posted by employers</span>
          <strong>{stats.employerJobs}</strong>
        </div>
        <div className="stat">
          <span className="stat-label">Companies</span>
          <strong>{stats.companies}</strong>
        </div>
        <div className="stat">
          <span className="stat-label">Employer accounts</span>
          <strong>{stats.employerUsers}</strong>
        </div>
      </section>

      {actionData?.error ? (
        <p className="banner banner-error" role="alert">
          {actionData.error}
        </p>
      ) : null}
      {posted ? (
        <p className="banner banner-ok" role="status">
          Job published. It is now a row in the shared <code>jobs</code> table
          and appears in the list below.
        </p>
      ) : null}
      {logoUpdated ? (
        <p className="banner banner-ok" role="status">
          Company icon uploaded to the shared <code>employment-star</code> R2
          bucket and linked in D1.
        </p>
      ) : null}

      {!employer ? (
        <section className="card">
          <h2>Employer sign in</h2>
          <p className="muted">
            Separate login from the seeker site: accounts live in{" "}
            <code>employer_users</code> and sessions in{" "}
            <code>employer_sessions</code>.
          </p>
          <Form method="post" className="stack">
            <input type="hidden" name="intent" value="login" />
            <label className="field">
              <span>Work email</span>
              <input
                type="email"
                name="email"
                required
                maxLength={100}
                placeholder="recruiter@company.com"
                autoComplete="email"
              />
            </label>
            <button type="submit" className="primary" disabled={submitting}>
              {submitting ? "Signing in…" : "Continue to employer demo"}
            </button>
          </Form>
          <p className="note">
            Demo sign-in: no email verification step yet. Signing in here does
            not create or use a seeker account.
          </p>
        </section>
      ) : (
        <section className="card">
          <div className="card-head">
            <div>
              <h2>Post a demo job</h2>
              <p className="muted">
                Signed in as <strong>{employer.email}</strong> (employer account{" "}
                <code>{employer.id.slice(0, 12)}…</code>)
              </p>
            </div>
            <div className="actions">
              <Link to="/en/positions" className="button ghost">
                My positions
              </Link>
              <Form method="post">
                <input type="hidden" name="intent" value="logout" />
                <button type="submit" className="ghost" disabled={submitting}>
                  Sign out
                </button>
              </Form>
            </div>
          </div>

          <Form method="post" encType="multipart/form-data" className="stack">
            <input type="hidden" name="intent" value="postJob" />
            <div className="row">
              <label className="field">
                <span>Job title</span>
                <input
                  name="title"
                  required
                  minLength={3}
                  maxLength={140}
                  placeholder="Frontend Engineer"
                />
              </label>
              <label className="field">
                <span>Company</span>
                <select name="companyId" defaultValue={NEW_COMPANY_VALUE}>
                  <option value={NEW_COMPANY_VALUE}>
                    + Create a new demo company
                  </option>
                  {companies.map((company) => (
                    <option key={company.id} value={company.id}>
                      {company.name} — {company.city}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label className="field">
              <span>New company name (used when creating a company)</span>
              <input
                name="newCompanyName"
                maxLength={120}
                placeholder="PT Contoh Teknologi"
              />
            </label>
            <div className="row">
              <label className="field">
                <span>City</span>
                <input name="city" placeholder="Jakarta Selatan" />
              </label>
              <label className="field">
                <span>Province</span>
                <input name="province" placeholder="DKI Jakarta" />
              </label>
            </div>
            <div className="row">
              <label className="field">
                <span>Job type</span>
                <select name="jobType" defaultValue="fullTime">
                  {JOB_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
              </label>
              <label className="field">
                <span>Work type</span>
                <select name="workType" defaultValue="onSite">
                  {WORK_TYPES.map((type) => (
                    <option key={type} value={type}>
                      {type}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <label className="field">
              <span>Responsibilities (optional)</span>
              <textarea
                name="responsibilities"
                rows={2}
                placeholder="What this role does day to day."
              />
            </label>
            <label className="field">
              <span>Requirements (optional)</span>
              <textarea
                name="requirements"
                rows={2}
                placeholder="Skills and experience required."
              />
            </label>
            <label className="field">
              <span>
                Company icon (optional — PNG, JPG, WebP or AVIF, max 2 MB)
              </span>
              <input
                type="file"
                name="logo"
                accept="image/png,image/jpeg,image/webp,image/avif"
              />
            </label>
            <div className="actions">
              <button type="submit" className="primary" disabled={submitting}>
                {submitting ? "Saving…" : "Publish job to shared D1"}
              </button>
              <button
                type="submit"
                name="draft"
                value="1"
                className="ghost"
                disabled={submitting}
              >
                Save as draft
              </button>
            </div>
          </Form>
        </section>
      )}

      {employer ? (
        <section className="card">
          <h2>Upload a company icon</h2>
          <p className="muted">
            Uploads go to the shared <code>employment-star</code> R2 bucket
            under <code>company-logos/employer/</code> and update{" "}
            <code>companies.logo_key</code>. The seeker site serves the same
            path from R2.
          </p>
          {companies.length === 0 ? (
            <p className="muted">
              Create a company by posting a job first, then upload its icon
              here.
            </p>
          ) : (
            <Form method="post" encType="multipart/form-data" className="stack">
              <input type="hidden" name="intent" value="uploadLogo" />
              <div className="row">
                <label className="field">
                  <span>Company</span>
                  <select name="companyId" defaultValue={companies[0]?.id}>
                    {companies.map((company) => (
                      <option key={company.id} value={company.id}>
                        {company.name} — {company.city}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="field">
                  <span>Icon image</span>
                  <input
                    type="file"
                    name="logo"
                    required
                    accept="image/png,image/jpeg,image/webp,image/avif"
                  />
                </label>
              </div>
              <button type="submit" className="primary" disabled={submitting}>
                {submitting ? "Uploading…" : "Upload icon to R2"}
              </button>
            </Form>
          )}
        </section>
      ) : null}

      <section className="card">
        <h2>Recent jobs in the shared catalog</h2>
        {recentJobs.length === 0 ? (
          <p className="muted">
            No jobs yet. Post one above — it will also become visible to the
            seeker app's jobs API.
          </p>
        ) : (
          <ul className="job-list">
            {recentJobs.map((job) => {
              const logoUrl = companyLogoUrl(job.companyLogoKey);
              return (
                <li key={job.id}>
                  <div className="job-main">
                    {logoUrl ? (
                      <img
                        className="company-logo"
                        src={logoUrl}
                        alt=""
                        width={30}
                        height={30}
                      />
                    ) : null}
                    <div>
                      <strong>{job.title}</strong>
                      <span className="muted">
                        {" "}
                        · {job.companyName} · {job.city}, {job.province}
                      </span>
                    </div>
                  </div>
                  <div className="job-meta">
                    <span className={`badge badge-${job.origin}`}>
                      {job.origin}
                    </span>
                    <span>{job.jobType}</span>
                    <span>{job.workType}</span>
                    <span>{job.postedAt ?? job.collectedOn}</span>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <footer className="footer">
        <span>
          Health check: <a href="/api/health">/api/health</a>
        </span>
        <span>
          Separate Worker · separate employer session · shared D1 + R2
        </span>
      </footer>
    </main>
  );
}
