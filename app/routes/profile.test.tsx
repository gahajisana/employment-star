import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRoutesStub, RouterContextProvider } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { CLASSES } from "../classes/catalog.server";
import { setChapterDone } from "../classes/classes.server";
import { createDb } from "../db/index.server";
import type { UserRecord } from "../db/schema";
import { LanguageSwitcher } from "../i18n/language-switcher";
import { getCurrentUser } from "../lib/auth/session.server";
import type { BasicInfo } from "../profile/basic-info";
import type { JobIntention } from "../profile/job-intention";
import {
  getResume,
  saveJobIntention,
  saveSection,
} from "../resume/resume.server";
import { createTestD1 } from "../test/d1";
import { createTestJobCatalog } from "../test/jobs";
import Profile, { action, loader } from "./profile";
import { loader as savedJobsRedirect } from "./saved-jobs-redirect";

const state = vi.hoisted(() => ({ db: null as unknown as D1Database }));

vi.mock("cloudflare:workers", () => ({
  env: {
    get DB() {
      return state.db;
    },
  },
}));
vi.mock("../lib/auth/session.server", () => ({ getCurrentUser: vi.fn() }));

const SIGNED_IN_EMAIL = "dewi@example.com";

const BASIC: BasicInfo = {
  fullName: "Nama",
  whatsapp: "+6281234567890",
  province: "DKI Jakarta",
  city: "Jakarta Selatan",
  linkedinUrl: "",
};
const INTENTION: JobIntention = {
  expectedRole: "Pengembang Frontend Junior",
  salaryMin: 6_000_000,
  salaryMax: 9_000_000,
  province: "DKI Jakarta",
  city: "Jakarta Selatan",
  jobSeekingStatus: "lookingForAJob",
};

const db = () => createDb(state.db);
const seed = async () => {
  await saveSection(db(), "u1", "basicInformation", BASIC, 0);
  await saveJobIntention(db(), "u1", INTENTION);
};

async function seedUser(id: string) {
  await state.db
    .prepare("INSERT INTO users (id, created_at, updated_at) VALUES (?, 1, 1)")
    .bind(id)
    .run();
}

beforeEach(async () => {
  state.db = createTestD1();
  await seedUser("u1");
  vi.mocked(getCurrentUser).mockResolvedValue({
    id: "u1",
    email: SIGNED_IN_EMAIL,
  } as UserRecord);
});

const runLoader = (lang: string) =>
  loader({
    request: new Request(`http://localhost/${lang}/profile`),
    params: { lang },
  } as Parameters<typeof loader>[0]);

const runAction = (fields: Record<string, string>, lang = "en") =>
  action({
    request: new Request(`http://localhost/${lang}/profile`, {
      method: "POST",
      body: new URLSearchParams(fields),
    }),
    params: { lang },
  } as Parameters<typeof action>[0]);

const status = (r: unknown) =>
  (r as { init?: { status?: number } }).init?.status;
const body = (r: unknown) => (r as { data: unknown }).data;

function renderProfile(lang = "en") {
  const Stub = createRoutesStub([
    {
      path: "/:lang/profile",
      loader: () => runLoader(lang),
      action: ({ request }) => action({ request, params: { lang } } as never),
      Component: () => (
        <>
          <LanguageSwitcher />
          <Profile />
        </>
      ),
    },
  ]);
  render(<Stub initialEntries={[`/${lang}/profile`]} />);
}

describe("Profile loader (login guard, F04 / AC12)", () => {
  it("redirects the saved-jobs URL to the profile section, through login if needed", async () => {
    const args = {
      request: new Request("http://localhost/id/saved-jobs.data"),
      url: new URL("http://localhost/id/saved-jobs"),
      params: { lang: "id" },
      pattern: "/:lang/saved-jobs",
      context: new RouterContextProvider(),
    };
    expect((await savedJobsRedirect(args)).headers.get("Location")).toBe(
      "/id/profile#savedJobs",
    );

    vi.mocked(getCurrentUser).mockResolvedValue(null);
    const response = await savedJobsRedirect(args).catch(
      (thrown: unknown) => thrown,
    );
    expect(response).toBeInstanceOf(Response);
    expect((response as Response).headers.get("Location")).toBe(
      "/id/login?redirectTo=%2Fid%2Fsaved-jobs",
    );
  });

  it("sends a guest to login and back to this page afterwards", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue(null);
    const response = await runLoader("id").catch((thrown: unknown) => thrown);
    expect(response).toBeInstanceOf(Response);
    expect((response as Response).status).toBe(302);
    expect((response as Response).headers.get("Location")).toBe(
      "/id/login?redirectTo=%2Fid%2Fprofile",
    );
  });

  it("falls back to the default language for an invalid lang", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue(null);
    const response = await runLoader("xx").catch((thrown: unknown) => thrown);
    expect((response as Response).headers.get("Location")).toMatch(
      /^\/en\/login\?/,
    );
  });

  it("returns empty data for a new user", async () => {
    await expect(runLoader("en")).resolves.toEqual({
      email: SIGNED_IN_EMAIL,
      basic: null,
      jobIntention: null,
      version: 0,
      percent: 0,
      missing: expect.any(Array),
      jobs: [],
      savedJobs: [],
      learning: { chapters: 0, classes: 0 },
    });
  });
});

describe("Profile actions", () => {
  it("saves basic info as one version", async () => {
    const result = await runAction({
      intent: "saveBasicInfo",
      baseVersion: "0",
      data: JSON.stringify(BASIC),
    });
    expect(result).toEqual({ ok: true, intent: "saveBasicInfo" });
    expect(await runLoader("en")).toMatchObject({ basic: BASIC, version: 1 });
  });

  it("saves job intention, adds 10% and creates no version", async () => {
    const result = await runAction({
      intent: "saveJobIntention",
      data: JSON.stringify(INTENTION),
    });
    expect(result).toEqual({ ok: true, intent: "saveJobIntention" });
    expect(await runLoader("en")).toMatchObject({
      jobIntention: INTENTION,
      percent: 10,
      version: 0,
    });
  });

  it("answers 400 for a missing baseVersion or a null save", async () => {
    const noBase = await runAction({
      intent: "saveBasicInfo",
      data: JSON.stringify(BASIC),
    });
    expect(status(noBase)).toBe(400);
    const nullData = await runAction({
      intent: "saveBasicInfo",
      baseVersion: "0",
      data: "null",
    });
    expect(status(nullData)).toBe(400);
    expect(await runLoader("en")).toMatchObject({ version: 0 });
  });

  it("answers 409 for a stale base version", async () => {
    await seed();
    const result = await runAction({
      intent: "saveBasicInfo",
      baseVersion: "0",
      data: JSON.stringify({ ...BASIC, fullName: "Dewi" }),
    });
    expect(status(result)).toBe(409);
    expect(body(result)).toMatchObject({ conflict: true });
  });

  it("answers 400, not 500, for bad input", async () => {
    for (const fields of [
      { intent: "saveBasicInfo", baseVersion: "0", data: "{oops" },
      { intent: "saveBasicInfo", baseVersion: "abc", data: "{}" },
      { intent: "saveBasicInfo", baseVersion: "0", data: "{}" },
      { intent: "saveJobIntention", data: "null" },
      { intent: "nope", data: "{}" },
    ] as Record<string, string>[]) {
      expect(status(await runAction(fields))).toBe(400);
    }
    const textBody = new Request("http://localhost/en/profile", {
      method: "POST",
      body: "x",
      headers: { "content-type": "text/plain" },
    });
    const r = await action({
      request: textBody,
      params: { lang: "en" },
    } as Parameters<typeof action>[0]);
    expect(status(r)).toBe(400);
  });
});

const edit = async (section: string) =>
  userEvent.click(
    await screen.findByRole("button", { name: `Edit ${section}` }),
  );

describe("Profile page for a new user", () => {
  it("shows 0%, an empty form and the email in the header", async () => {
    renderProfile();
    expect(
      await screen.findByRole("heading", { level: 1, name: SIGNED_IN_EMAIL }),
    ).toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toHaveAttribute(
      "aria-valuenow",
      "0",
    );
    // Empty sections show "Not filled" until the user clicks Add.
    expect(screen.queryByLabelText("Full name")).toBeNull();
    expect(screen.getAllByText("Not filled").length).toBeGreaterThan(0);
    await userEvent.click(
      screen.getByRole("button", { name: "Add Basic information" }),
    );
    expect(screen.getByLabelText("Full name")).toHaveValue("");
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
    expect(
      screen.getByRole("link", { name: "Complete your résumé" }),
    ).toHaveAttribute("href", "/en/cv-editor");
  });

  it("shows a localized empty saved jobs section with a link to the catalog", async () => {
    renderProfile("id");
    const saved = within(
      await screen.findByRole("region", { name: "Lowongan tersimpan" }),
    );
    expect(saved.getByText("Belum ada lowongan tersimpan")).toBeVisible();
    expect(saved.getByRole("link", { name: "Cari lowongan" })).toHaveAttribute(
      "href",
      "/id/jobs",
    );
  });
});

it("shows only the account's saves, newest first, and removes a closed job inline", async () => {
  state.db = await createTestJobCatalog();
  await seedUser("u1");
  await seedUser("u2");
  await state.db
    .prepare(
      "INSERT INTO saved_jobs (user_id, job_id, saved_at) VALUES ('u1','JOB-001',1), ('u1','JOB-005',2), ('u2','JOB-005',3), ('u2','JOB-002',4)",
    )
    .run();

  renderProfile();
  expect(
    await screen.findByRole("link", { name: "Saved jobs" }),
  ).toHaveAttribute("href", "#savedJobs");
  const saved = within(screen.getByRole("region", { name: "Saved jobs" }));
  expect(
    saved.getAllByRole("link").map((link) => link.getAttribute("href")),
  ).toEqual(["/en/jobs/JOB-005", "/en/jobs/JOB-001"]);
  expect(saved.getByText("Job closed")).toBeVisible();

  await userEvent.click(
    saved.getByRole("button", { name: "Remove saved job: Staf Dukungan 5" }),
  );
  await waitFor(() =>
    expect(saved.queryByText("Staf Dukungan 5")).not.toBeInTheDocument(),
  );
  expect(saved.getByText("Junior Data Analyst")).toBeVisible();
  expect(saved.getByText("Junior Data Analyst")).toHaveAttribute("lang", "en");
  expect(
    saved.getByRole("button", {
      name: "Remove saved job: Junior Data Analyst",
    }),
  ).toBeVisible();
  expect(
    await state.db
      .prepare(
        "SELECT count(*) AS count FROM saved_jobs WHERE user_id = 'u2' AND job_id = 'JOB-005'",
      )
      .first("count"),
  ).toBe(1);
});

describe("Profile page (D2 layout)", () => {
  beforeEach(seed);

  it("shows the saved name, completeness 25% and the 70% box", async () => {
    renderProfile();
    expect(
      await screen.findByRole("heading", { level: 1, name: "Nama" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toHaveAttribute(
      "aria-valuenow",
      "25",
    );
    expect(
      screen.getByText("Complete at least 70% of your résumé to apply"),
    ).toBeInTheDocument();
  });

  it("shows saved sections as summaries, with the role in the header", async () => {
    renderProfile();
    // The role sits in its own (serif) span, so match the whole paragraph.
    expect(
      await screen.findByText(
        (_, el) =>
          el?.tagName === "P" &&
          el.textContent ===
            "Looking for Pengembang Frontend Junior · Jakarta Selatan",
      ),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText("Full name")).toBeNull();
    expect(screen.getByText("+6281234567890")).toBeInTheDocument();
    expect(screen.getByText(SIGNED_IN_EMAIL)).toBeInTheDocument();
  });

  it("Edit opens the form with the account email read-only", async () => {
    renderProfile();
    await edit("Basic information");
    const email = screen.getByLabelText("Email address");
    expect(email).toHaveValue(SIGNED_IN_EMAIL);
    expect(email).toHaveAttribute("readonly");
  });

  it("saving a new full name persists it and updates the name card", async () => {
    renderProfile();
    await edit("Basic information");
    const name = screen.getByLabelText("Full name");
    await userEvent.clear(name);
    await userEvent.type(name, "Dewi Lestari");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(
      await screen.findByRole("heading", { level: 1, name: "Dewi Lestari" }),
    ).toBeInTheDocument();
    expect(screen.getByText("DL")).toBeInTheDocument();
    expect(screen.getByText("Saved")).toBeInTheDocument();
    // Back to the summary after saving.
    expect(screen.queryByLabelText("Full name")).toBeNull();
    expect(
      (await getResume(db(), "u1")).content.basicInformation,
    ).toMatchObject({ fullName: "Dewi Lestari" });
  });

  it("shows the conflict message and disables Save after a stale save", async () => {
    renderProfile();
    await edit("Basic information");
    const name = screen.getByLabelText("Full name");
    await saveSection(
      db(),
      "u1",
      "basicInformation",
      { ...BASIC, fullName: "Other" },
      1,
    );
    await userEvent.clear(name);
    await userEvent.type(name, "Dewi");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    expect(
      await screen.findByText(
        "This CV was changed in another tab. Reload to continue.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
    expect(screen.getByLabelText("Full name")).toHaveValue("Dewi");
  });

  it("keeps unsaved job intention edits when basic info is saved", async () => {
    renderProfile();
    await edit("Job intention");
    const role = screen.getByLabelText("Expected role");
    await userEvent.clear(role);
    await userEvent.type(role, "Data Analyst");
    await edit("Basic information");
    const name = screen.getByLabelText("Full name");
    await userEvent.clear(name);
    await userEvent.type(name, "Dewi");
    await userEvent.click(screen.getByRole("button", { name: "Save" }));
    await screen.findByText("Saved");
    expect(screen.getByLabelText("Expected role")).toHaveValue("Data Analyst");
  });

  it("blocks an invalid WhatsApp number", async () => {
    renderProfile();
    await edit("Basic information");
    const whatsapp = screen.getByLabelText("WhatsApp number");
    await userEvent.clear(whatsapp);
    await userEvent.type(whatsapp, "0812");
    await userEvent.tab();
    expect(screen.getByText("Invalid phone number")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
    // Screen readers announce the error with the field, not only the color.
    expect(whatsapp).toHaveAttribute("aria-invalid", "true");
    expect(whatsapp).toHaveAccessibleDescription("Invalid phone number");
  });

  it("cancel closes the form and restores saved basic information", async () => {
    renderProfile();
    await edit("Basic information");
    await userEvent.clear(screen.getByLabelText("Full name"));
    await userEvent.tab();
    expect(screen.getByText("This field is required")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    expect(screen.queryByLabelText("Full name")).toBeNull();
    await edit("Basic information");
    expect(screen.getByLabelText("Full name")).toHaveValue("Nama");
    expect(screen.queryByText("This field is required")).toBeNull();
  });

  it("shows the saved job intention in its form", async () => {
    renderProfile();
    await edit("Job intention");
    expect(screen.getByLabelText("Expected role")).toHaveValue(
      "Pengembang Frontend Junior",
    );
  });

  it("saves a changed job intention", async () => {
    renderProfile();
    await edit("Job intention");
    const role = screen.getByLabelText("Expected role");
    await userEvent.clear(role);
    await userEvent.type(role, "Data Analyst");
    await userEvent.click(screen.getByRole("button", { name: "Save changes" }));
    expect(await screen.findByText("Saved")).toBeInTheDocument();
    expect((await getResume(db(), "u1")).jobIntention?.expectedRole).toBe(
      "Data Analyst",
    );
  });

  it("shows the salary range error after leaving only the minimum field", async () => {
    renderProfile();
    await edit("Job intention");
    const min = screen.getByLabelText("Minimum salary");
    await userEvent.clear(min);
    await userEvent.type(min, "9500000"); // saved maximum is 9,000,000
    await userEvent.tab();
    expect(
      screen.getByText("Minimum salary cannot be higher than maximum salary"),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save changes" })).toBeDisabled();
  });

  it("links the My applications section to the shared inbox", async () => {
    renderProfile();
    const applications = within(
      await screen.findByRole("region", { name: "My applications" }),
    );
    expect(
      applications.getByRole("link", { name: "View my applications" }),
    ).toHaveAttribute("href", "/en/messages");
  });

  it("shows the growth record: chapters, finished classes, CV versions and completeness", async () => {
    const short = CLASSES.reduce((a, b) =>
      a.chapters.length <= b.chapters.length ? a : b,
    );
    for (let n = 1; n <= short.chapters.length; n++) {
      await setChapterDone(db(), "u1", short.id, n, true);
    }
    const other = CLASSES.find((c) => c.id !== short.id)!;
    await setChapterDone(db(), "u1", other.id, 1, true);

    renderProfile();
    const growth = within(
      await screen.findByRole("region", { name: "Growth record" }),
    );
    const tile = (name: string) =>
      growth.getByRole("link", { name: new RegExp(name) });
    expect(tile("Chapters completed")).toHaveTextContent(
      String(short.chapters.length + 1),
    );
    expect(tile("Classes completed")).toHaveTextContent("1");
    expect(tile("Résumé versions")).toHaveAttribute(
      "href",
      "/en/cv-editor/history",
    );
    expect(tile("Résumé versions")).toHaveTextContent("1");
    expect(tile("Résumé completeness")).toHaveTextContent("25%");
  });

  it("keeps typed values when switching to Indonesian", async () => {
    renderProfile();
    await edit("Basic information");
    const name = screen.getByLabelText("Full name");
    await userEvent.clear(name);
    await userEvent.type(name, "Dewi");
    await userEvent.click(
      screen.getByRole("link", { name: "Bahasa Indonesia" }),
    );
    expect(await screen.findByLabelText("Nama lengkap")).toHaveValue("Dewi");
  });
});
