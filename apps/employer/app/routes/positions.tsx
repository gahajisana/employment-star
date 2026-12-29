import { env } from "cloudflare:workers";
import { data, Form, Link, redirect, useNavigation } from "react-router";

import { createDb } from "@employment-star/db";

import { APPLICANTS_ENABLED } from "../lib/constants";
import { listMyPositions, setPositionStatus } from "../lib/positions.server";
import { requireEmployer } from "../lib/session.server";
import { Topbar } from "../lib/topbar";
import type { Route } from "./+types/positions";

export function meta() {
  return [{ title: "My positions · Employment Star" }];
}

export async function loader({ request }: Route.LoaderArgs) {
  const employer = await requireEmployer(request, env);
  return data(
    { positions: await listMyPositions(createDb(env.DB), employer.id) },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}

export async function action({ request }: Route.ActionArgs) {
  const employer = await requireEmployer(request, env);
  const form = await request.formData();
  const changed = await setPositionStatus(
    createDb(env.DB),
    employer.id,
    String(form.get("jobId") ?? ""),
    String(form.get("status") ?? ""),
  );
  if (!changed)
    return data(
      { error: "This position could not be changed. Check its state below." },
      { status: 409 },
    );
  return redirect("/positions");
}

const LABEL = { draft: "Draft", open: "Open", closed: "Closed" };
const NEXT = {
  draft: { status: "open", label: "Publish" },
  open: { status: "closed", label: "Close" },
  closed: { status: "open", label: "Reopen" },
};

export default function Positions({
  loaderData,
  actionData,
}: Route.ComponentProps) {
  const submitting = useNavigation().state !== "idle";
  const { positions } = loaderData;

  return (
    <main className="shell">
      <Topbar />
      <section className="card">
        <h1>My positions</h1>
        <p className="muted">
          Drafts are visible only to you. Open positions accept applications.
          Closed positions stay readable but no longer accept them.
        </p>
        {actionData?.error ? (
          <p className="banner banner-error" role="alert">
            {actionData.error}
          </p>
        ) : null}
        {positions.length === 0 ? (
          <p className="note">
            No positions yet. <Link to="/">Post your first job</Link>.
          </p>
        ) : (
          <ul className="job-list">
            {positions.map((job) => {
              const status = job.status ?? "open";
              const next = NEXT[status];
              return (
                <li key={job.id}>
                  <div>
                    <strong>{job.title}</strong>
                    <span className="muted">
                      {" "}
                      · {job.companyName} · {job.city}
                    </span>
                    <div className="job-meta">
                      <span className={`badge badge-${status}`}>
                        {LABEL[status]}
                      </span>
                      {job.postedAt ? <span>Posted {job.postedAt}</span> : null}
                      <span>
                        {job.applicants}{" "}
                        {job.applicants === 1 ? "applicant" : "applicants"}
                      </span>
                    </div>
                  </div>
                  <div className="actions">
                    {APPLICANTS_ENABLED && job.applicants > 0 ? (
                      <Link
                        to={`/en/resumes?job=${encodeURIComponent(job.id)}`}
                        className="button ghost"
                      >
                        View CVs
                      </Link>
                    ) : null}
                    <Form method="post">
                      <input type="hidden" name="jobId" value={job.id} />
                      <button
                        type="submit"
                        name="status"
                        value={next.status}
                        className={status === "open" ? "ghost" : "primary"}
                        disabled={submitting}
                        aria-label={`${next.label} ${job.title}`}
                      >
                        {next.label}
                      </button>
                    </Form>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </main>
  );
}
