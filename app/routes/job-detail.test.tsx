import { fireEvent, render, screen, within } from "@testing-library/react";
import { eq } from "drizzle-orm";
import { createRoutesStub, type LoaderFunction } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { createDb } from "../db/index.server";
import { jobs } from "../db/schema";
import { saveJobIntention, saveSection } from "../resume/resume.server";
import { createTestJobCatalog } from "../test/jobs";
import JobDetail, { loader } from "./job-detail";

const state = vi.hoisted(() => ({
  db: null as unknown as D1Database,
  user: null as { id: string } | null,
}));
vi.mock("cloudflare:workers", () => ({
  env: {
    get DB() {
      return state.db;
    },
  },
}));
vi.mock("../lib/auth/session.server", () => ({
  getCurrentUser: async () => state.user,
}));

beforeEach(async () => {
  state.db = await createTestJobCatalog();
  state.user = null;
});

async function signInWithProfile() {
  await state.db
    .prepare(
      "INSERT INTO users (id, preferred_lang, created_at, updated_at) VALUES ('A', 'en', 1, 1)",
    )
    .run();
  const db = createDb(state.db);
  await saveSection(
    db,
    "A",
    "professionalSkills",
    { entries: [{ name: "SQL", level: "advanced" }], none: false },
    0,
  );
  await saveJobIntention(db, "A", {
    expectedRole: "Analis Data",
    salaryMin: null,
    salaryMax: null,
    province: "DKI Jakarta",
    city: "Jakarta Pusat",
    jobSeekingStatus: "lookingForAJob",
  });
  state.user = { id: "A" };
}

function renderDetail(jobId: string) {
  const Stub = createRoutesStub([
    {
      path: "/:lang/jobs/:jobId",
      Component: JobDetail,
      HydrateFallback: () => null,
      loader: (({ params, ...args }) =>
        loader({
          ...args,
          params: { lang: params.lang!, jobId: params.jobId! },
        })) satisfies LoaderFunction,
    },
  ]);
  render(<Stub initialEntries={[`/en/jobs/${jobId}`]} />);
}

describe("job detail share button", () => {
  it("copies the job link and says so", async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    vi.stubGlobal("navigator", { clipboard: { writeText } });
    try {
      renderDetail("JOB-001");
      fireEvent.click(await screen.findByRole("button", { name: "Share job" }));
      expect(await screen.findByText("Copied")).toBeVisible();
      expect(writeText).toHaveBeenCalledWith(
        `${window.location.origin}/en/jobs/JOB-001`,
      );
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

describe("job detail match box", () => {
  it("is absent when signed out", async () => {
    renderDetail("JOB-001");
    await screen.findByRole("heading", { level: 1 });
    expect(screen.queryByRole("heading", { name: "Match score" })).toBeNull();
  });

  it("shows score, reasons and gap when signed in with a CV profile", async () => {
    await signInWithProfile();
    renderDetail("JOB-001");
    const heading = await screen.findByRole("heading", { name: "Match score" });
    const box = within(heading.closest("section")!);
    // SQL read from the requirements; only education (GAP −2) and experience (GAP −1) fall short → 96.
    expect(box.getByText("96% match")).toBeTruthy();
    expect(box.getByRole("meter").getAttribute("aria-valuenow")).toBe("96");
    expect(box.getByText("Matches your skills")).toBeTruthy();
    expect(box.getByText("Matches your desired role")).toBeTruthy();
    // No finished degree: the lowest accepted level is the gap.
    expect(box.getByText(/^Requires .+ or higher$/)).toBeTruthy();
  });

  it("stored skill requirements win over the requirements text", async () => {
    await signInWithProfile();
    await createDb(state.db)
      .update(jobs)
      .set({ skills: ["Python"] })
      .where(eq(jobs.id, "JOB-001"));

    renderDetail("JOB-001");
    expect(await screen.findByText("59% match")).toBeTruthy();
    expect(screen.queryByText("Matches your skills")).toBeNull();
  });

  it("shows the match score alongside the disabled Applied button after applying", async () => {
    await signInWithProfile();
    await state.db
      .prepare(
        `INSERT INTO applications (id, user_id, job_id, created_at, updated_at)
         VALUES ('application-1', 'A', 'JOB-001', 1, 1)`,
      )
      .run();
    renderDetail("JOB-001");
    expect(
      await screen.findByRole("button", { name: "Applied" }),
    ).toBeDisabled();
    expect(screen.getByRole("meter", { name: "Match score" })).toBeVisible();
  });

  it("is absent on a demo job, even when signed in", async () => {
    await signInWithProfile();
    renderDetail("1");
    await screen.findByRole("heading", { level: 1 });
    expect(screen.queryByRole("heading", { name: "Match score" })).toBeNull();
  });
});
