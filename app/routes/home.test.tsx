import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  createRoutesStub,
  createStaticHandler,
  Outlet,
  useLocation,
  useNavigate,
  type LoaderFunction,
} from "react-router";
import { beforeAll, describe, expect, it, vi } from "vitest";

import { LanguageSwitcher } from "../i18n/language-switcher";
import type { JobSummary } from "../jobs/jobs.contracts";
import type { Recommendation } from "../matching/recommendations.server";
import { createTestJobCatalog } from "../test/jobs";
import Home, { meta, shouldRevalidate as homeRevalidate } from "./home";
import JobDetail, { loader as jobDetailLoader } from "./job-detail";
import Jobs, { loader as jobsLoader } from "./jobs";
import { shouldRevalidate } from "./lang-layout";

/** The results count heading: its number is a separate span, so match the whole text. */
const statusText =
  (text: string | RegExp) => (_: string, element: Element | null) =>
    element?.getAttribute("role") === "status" &&
    (typeof text === "string"
      ? element.textContent === text
      : text.test(element.textContent ?? ""));

const state = vi.hoisted(() => ({ db: null as unknown as D1Database }));
vi.mock("cloudflare:workers", () => ({
  env: {
    get DB() {
      return state.db;
    },
  },
}));

beforeAll(async () => {
  state.db = await createTestJobCatalog();
});

// The test router doesn't infer required params from the matched pattern.
const loadTestJob: LoaderFunction = ({ params, ...args }) =>
  jobDetailLoader({
    ...args,
    params: { lang: params.lang!, jobId: params.jobId! },
  });

function LocationControls() {
  const location = useLocation();
  const navigate = useNavigate();
  return (
    <>
      <span data-testid="location">
        {location.pathname}
        {location.search}
      </span>
      <button onClick={() => navigate(-1)}>History back</button>
      <button onClick={() => navigate(1)}>History forward</button>
    </>
  );
}

function renderHome(
  entry = "/en",
  email: string | null = null,
  resume: {
    percent: number;
    missing: string[];
    province: string | null;
  } | null = email ? { percent: 0, missing: [], province: null } : null,
  recommendations: { cvReady: boolean; items: Recommendation[] } | null = null,
) {
  const Stub = createRoutesStub([
    {
      id: "routes/lang-layout",
      path: "/:lang",
      loader: () => ({ email, resume }),
      shouldRevalidate,
      Component: () => (
        <>
          <LanguageSwitcher />
          <Outlet />
          <LocationControls />
        </>
      ),
      children: [
        {
          index: true,
          loader: () => ({ resume, recommendations }),
          shouldRevalidate: homeRevalidate,
          Component: Home,
        },
        { path: "profile", Component: () => <h1>Profile page</h1> },
        {
          path: "jobs",
          loader: ({ params, ...args }) =>
            jobsLoader({ ...args, params: { lang: params.lang! } }),
          Component: Jobs,
        },
        { path: "jobs/:jobId", loader: loadTestJob, Component: JobDetail },
      ],
    },
  ]);
  return render(<Stub initialEntries={[entry]} />);
}

const jobsRegion = () =>
  screen.getByRole("region", {
    name: /Latest jobs|Search results|Lowongan terbaru|Hasil pencarian/,
  });
const employersRegion = () =>
  screen.getByRole("region", {
    name: /Hiring companies|Perusahaan yang merekrut/,
  });
// Job rows open a job; the preview's button and "View all" are not rows.
const jobCards = () =>
  within(jobsRegion())
    .getAllByRole("link")
    .filter((link) => link.hasAttribute("data-job-row"));
// Company names in the sliding strip; the loop's second copy is hidden.
const employerCards = () =>
  within(employersRegion())
    .getAllByRole("button")
    .filter((element) => element.hasAttribute("data-employer"));
const location = () => screen.getByTestId("location").textContent;

async function openFilter(name: string) {
  await userEvent.click(await screen.findByRole("button", { name }));
}

describe("Home (P01)", () => {
  it("shows the search, four shortcuts, six guest-accessible jobs and every hiring company", async () => {
    renderHome();
    expect(await screen.findByRole("heading", { level: 1 })).toHaveTextContent(
      "Your next career step,",
    );
    for (const name of [
      "Smart matching",
      "CV editing",
      "Career classes",
      "Digital growth record",
    ]) {
      expect(screen.getByRole("button", { name })).toBeInTheDocument();
    }
    expect(jobCards()).toHaveLength(6);
    expect(employerCards()).toHaveLength(8);
    expect(screen.getByRole("status")).toHaveTextContent("24 jobs found");
    expect(screen.queryByLabelText("Province")).toBeNull();
    await openFilter("Location");
    expect(screen.getByLabelText("City")).toBeDisabled();
    await openFilter("Salary");
    expect(screen.getByLabelText("Minimum salary")).toHaveValue("");
    expect(screen.getByLabelText("Maximum salary")).toHaveValue("");
    expect(screen.queryByText("React Router Docs")).not.toBeInTheDocument();
  });

  it("keeps home short: no load more, View all opens the full listings", async () => {
    renderHome("/en?sort=highestSalary");
    await screen.findByRole("heading", { level: 1 });
    expect(screen.queryByRole("button", { name: "Load more" })).toBeNull();
    expect(
      within(jobsRegion()).getByRole("link", { name: "View all" }),
    ).toHaveAttribute("href", "/en/jobs?sort=highestSalary");
    expect(
      within(employersRegion()).getByRole("link", { name: "View all" }),
    ).toHaveAttribute("href", "/en/companies");
  });

  it("shows every matching job when searching", async () => {
    renderHome("/en?jobType=fullTime");
    await screen.findByRole("heading", { level: 1 });
    const count = Number(
      screen.getByRole("status").textContent!.match(/\d+/)![0],
    );
    expect(count).toBeGreaterThan(6);
    expect(jobCards()).toHaveLength(count);
  });

  it("searches on Enter, trims the keyword, searches companies too, and resets paging", async () => {
    renderHome("/en?page=2&utm_source=campus");
    const input = await screen.findByLabelText("Search jobs or companies");
    await userEvent.type(input, "  Telkom  {Enter}");
    expect(screen.getByRole("status")).toHaveTextContent("3 jobs found");
    expect(jobCards()).toHaveLength(3);
    expect(employerCards()).toHaveLength(1);
    expect(input).not.toBeInTheDocument();
    expect(screen.getByLabelText("Search jobs or companies")).toHaveValue(
      "Telkom",
    );
    expect(location()).toContain("q=Telkom");
    expect(location()).toContain("utm_source=campus");
    expect(location()).not.toContain("page=");
  });

  it("also searches with the button and ignores whitespace-only keywords", async () => {
    renderHome();
    const input = await screen.findByLabelText("Search jobs or companies");
    expect(input).toHaveAttribute("maxlength", "50");
    await userEvent.type(input, "React");
    await userEvent.click(screen.getByRole("button", { name: "Search" }));
    expect(screen.getByRole("status")).toHaveTextContent("2 jobs found");
    const next = screen.getByLabelText("Search jobs or companies");
    await userEvent.clear(next);
    await userEvent.type(next, "   {Enter}");
    expect(screen.getByRole("status")).toHaveTextContent("24 jobs found");
    expect(location()).toBe("/en");
  });

  it("clears the applied keyword and resets paging with the search field's clear button", async () => {
    renderHome("/en?q=Telkom&page=2");
    const input = await screen.findByLabelText("Search jobs or companies");
    await userEvent.click(
      within(input.parentElement!).getByRole("button", { name: "Clear" }),
    );
    expect(screen.getByLabelText("Search jobs or companies")).toHaveValue("");
    expect(screen.getByRole("status")).toHaveTextContent("24 jobs found");
    expect(jobCards()).toHaveLength(6);
    expect(location()).toBe("/en");
  });

  it("cascades province/city options and clears the city on a province change", async () => {
    renderHome();
    await openFilter("Location");
    await userEvent.click(await screen.findByLabelText("Province"));
    await userEvent.click(await screen.findByTitle("DKI Jakarta"));
    await userEvent.click(screen.getByLabelText("City"));
    expect(screen.queryByTitle("Kota Bandung")).toBeNull();
    await userEvent.click(await screen.findByTitle("Jakarta Selatan"));
    expect(location()).toContain("city=Jakarta+Selatan");
    expect(
      jobCards().every((card) => card.textContent?.includes("Jakarta Selatan")),
    ).toBe(true);
    await userEvent.click(screen.getByLabelText("Province"));
    await userEvent.click(await screen.findByTitle("Jawa Barat"));
    expect(location()).not.toContain("city=");
    await userEvent.click(screen.getByLabelText("City"));
    expect(await screen.findByTitle("Kota Bandung")).toBeInTheDocument();
    expect(screen.queryByTitle("Jakarta Selatan")).toBeNull();
  });

  it("supports multiple job types and removable chips", async () => {
    renderHome();
    await openFilter("Job type");
    await userEvent.click(await screen.findByLabelText("Job type"));
    await userEvent.click(await screen.findByTitle("Internship"));
    await userEvent.click(await screen.findByTitle("Part-time"));
    await userEvent.keyboard("{Escape}");
    expect(screen.getByRole("status")).toHaveTextContent("8 jobs found");
    const chip = screen.getByText("Job type: Internship");
    await userEvent.click(within(chip).getByRole("button"));
    expect(screen.getByRole("status")).toHaveTextContent("2 jobs found");
    expect(location()).not.toContain("jobType=internship");
    expect(location()).toContain("jobType=partTime");
  });

  it("combines education, work type and job language selections", async () => {
    renderHome("/en?province=DKI+Jakarta");
    await openFilter("Job type");
    await userEvent.click(await screen.findByLabelText("Education"));
    await userEvent.click(await screen.findByTitle("S1 — Bachelor's degree"));
    await userEvent.click(screen.getByLabelText("Work type"));
    await userEvent.click(await screen.findByTitle("Hybrid"));
    await userEvent.click(screen.getByLabelText("Job language"));
    await userEvent.click(await screen.findByTitle("English"));
    expect(screen.getByRole("status")).toHaveTextContent("1 job found");
    expect(jobCards()[0]).toHaveAccessibleName("Pengembang Backend Junior");
    expect(location()).toContain("education=S1");
    expect(location()).toContain("workType=hybrid");
    expect(location()).toContain("language=en");
  });

  it("applies valid salary bounds and removes cleared bounds rather than substituting zero", async () => {
    renderHome();
    await openFilter("Salary");
    const min = await screen.findByLabelText("Minimum salary");
    const max = screen.getByLabelText("Maximum salary");
    await userEvent.type(min, "9500000");
    await userEvent.type(max, "10000000");
    expect(location()).toContain("salaryMin=9500000");
    expect(location()).toContain("salaryMax=10000000");
    expect(screen.getByRole("status")).toHaveTextContent("6 jobs found");
    await userEvent.clear(min);
    expect(location()).not.toContain("salaryMin=");
    expect(min).toHaveValue("");
    await userEvent.clear(max);
    expect(location()).not.toContain("salaryMax=");
    expect(screen.getByRole("status")).toHaveTextContent("24 jobs found");
  });

  it("clears unsubmitted search text even when the URL has no filters", async () => {
    renderHome();
    const input = await screen.findByLabelText("Search jobs or companies");
    await userEvent.type(input, "not submitted");
    await userEvent.click(screen.getByRole("button", { name: "Clear all" }));
    expect(screen.getByLabelText("Search jobs or companies")).toHaveValue("");
    expect(location()).toBe("/en");
  });

  it("keeps long keyword chips compact while preserving the complete query and tooltip", async () => {
    const keyword = "W".repeat(50);
    renderHome(`/en?q=${keyword}`);
    const chip = await screen.findByText(`Keyword: ${"W".repeat(16)}…`);
    expect(location()).toContain(`q=${keyword}`);
    await userEvent.hover(chip);
    expect(await screen.findByRole("tooltip")).toHaveTextContent(
      `Keyword: ${keyword}`,
    );
  });

  it("restores URL filters and shows an empty state with a working reset", async () => {
    renderHome(
      "/en?q=nonexistent&province=DKI+Jakarta&education=S1&workType=hybrid&language=en",
    );
    expect(
      await screen.findByLabelText("Search jobs or companies"),
    ).toHaveValue("nonexistent");
    expect(
      screen.getByText("No jobs match your filters. Try removing some."),
    ).toBeInTheDocument();
    expect(
      screen.getByText("No companies match your search."),
    ).toBeInTheDocument();
    await userEvent.click(
      within(jobsRegion()).getByRole("button", { name: "Clear all" }),
    );
    expect(jobCards()).toHaveLength(6);
    expect(screen.getByLabelText("Search jobs or companies")).toHaveValue("");
    await openFilter("Location");
    expect(screen.getByLabelText("City")).toBeDisabled();
    expect(location()).toBe("/en");
  });

  it("validates salary bounds inline and retains invalid drafts when changing language", async () => {
    renderHome("/en?salaryMax=5000000");
    await openFilter("Salary");
    const min = await screen.findByLabelText("Minimum salary");
    await userEvent.type(min, "9000000");
    expect(
      await screen.findByText(
        "Minimum salary cannot be higher than maximum salary",
      ),
    ).toBeInTheDocument();
    expect(min).toHaveAttribute("aria-invalid", "true");
    await userEvent.click(
      screen.getByRole("link", { name: "Bahasa Indonesia" }),
    );
    await openFilter("Gaji");
    expect(screen.getByLabelText("Gaji minimum")).toHaveValue("9.000.000");
    expect(
      screen.getByText(
        "Gaji minimum tidak boleh lebih tinggi dari gaji maksimum",
      ),
    ).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Hapus semua" }));
    expect(screen.getByLabelText("Gaji minimum")).toHaveValue("");
    await waitFor(() =>
      expect(
        screen.queryByText(
          "Gaji minimum tidak boleh lebih tinggi dari gaji maksimum",
        ),
      ).toBeNull(),
    );
  });

  it("keeps filters, paging and half-typed search text across language switches", async () => {
    renderHome("/en?province=DKI+Jakarta&jobType=fullTime&page=2");
    const input = await screen.findByLabelText("Search jobs or companies");
    await userEvent.type(input, "unsubmitted keyword");
    await userEvent.click(
      screen.getByRole("link", { name: "Bahasa Indonesia" }),
    );
    expect(
      await screen.findByLabelText("Cari lowongan atau perusahaan"),
    ).toHaveValue("unsubmitted keyword");
    expect(location()).toContain("/id?");
    expect(location()).toContain("province=DKI+Jakarta");
    expect(location()).toContain("jobType=fullTime");
    expect(location()).toContain("page=2");
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "Langkah karier berikutnya,",
    );
  });

  it("restores applied search values on browser back/forward", async () => {
    renderHome();
    await userEvent.type(
      await screen.findByLabelText("Search jobs or companies"),
      "React{Enter}",
    );
    await userEvent.click(screen.getByRole("button", { name: "History back" }));
    expect(screen.getByLabelText("Search jobs or companies")).toHaveValue("");
    expect(screen.getByRole("status")).toHaveTextContent("24 jobs found");
    await userEvent.click(
      screen.getByRole("button", { name: "History forward" }),
    );
    expect(screen.getByLabelText("Search jobs or companies")).toHaveValue(
      "React",
    );
    expect(screen.getByRole("status")).toHaveTextContent("2 jobs found");
  });

  it("sorts by highest salary and resets loaded job pages", async () => {
    renderHome("/en?page=2");
    await userEvent.click(await screen.findByLabelText("Sort by"));
    await userEvent.click(await screen.findByTitle("Highest salary"));
    expect(jobCards()).toHaveLength(6);
    expect(jobCards()[0]).toHaveAccessibleName("Analis Keamanan Informasi");
    expect(location()).toContain("sort=highestSalary");
    expect(location()).not.toContain("page=");
  });

  it("takes guests to the selected featured job without a login wall or fake application", async () => {
    renderHome();
    const title = "Analis Data Junior";
    const link = await screen.findByRole("link", { name: title });
    expect(link).toHaveAttribute("href", "/en/jobs/bca-data");
    await userEvent.click(link);
    expect(
      await screen.findByRole("heading", { level: 1, name: title }),
    ).toBeVisible();
    expect(location()).toBe("/en/jobs/bca-data");
    expect(
      screen.getByRole("heading", { name: "PT. Bank Central Asia Verified" }),
    ).toBeVisible();
    expect(
      screen.getByRole("heading", { name: "Responsibilities" }),
    ).toBeVisible();
    expect(screen.getByText(/Mengolah data operasional/)).toBeVisible();
    expect(screen.getByRole("button", { name: "Apply now" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "Save job" })).toBeDisabled();
    expect(screen.queryByText("Please log in")).toBeNull();
  });

  it("preserves the home search through similar jobs and the language switch", async () => {
    renderHome("/en?q=Telkom");
    await userEvent.click(
      await screen.findByRole("link", { name: "Pengembang Frontend Junior" }),
    );
    const similar = await screen.findByRole("region", { name: "Similar jobs" });
    const links = within(similar).getAllByRole("link");
    expect(links).toHaveLength(3);
    expect(
      within(similar).queryByRole("link", {
        name: "Pengembang Frontend Junior",
      }),
    ).toBeNull();
    // Job cards are named by their title element.
    const title = document.getElementById(
      links[0].getAttribute("aria-labelledby")!,
    )!.textContent!;
    await userEvent.click(links[0]);
    expect(
      await screen.findByRole("heading", { level: 1, name: title }),
    ).toBeVisible();
    expect(location()).toMatch(/^\/en\/jobs\/.+\?q=Telkom$/);
    await userEvent.click(
      screen.getByRole("link", { name: "Bahasa Indonesia" }),
    );
    const back = await screen.findByRole("link", {
      name: "Kembali ke lowongan",
    });
    expect(
      screen.getByRole("heading", { level: 1, name: title }),
    ).toBeVisible();
    expect(back).toHaveAttribute("href", "/id/jobs?q=Telkom");
    await userEvent.click(back);
    const jobsListing = await screen.findByRole("region", {
      name: "Lowongan",
    });
    expect(
      within(jobsListing).getByRole("textbox", {
        name: "Cari lowongan atau perusahaan",
      }),
    ).toHaveValue("Telkom");
    expect(
      within(jobsListing).getByText(statusText(/lowongan ditemukan/)),
    ).toBeVisible();
  });

  it("keeps employer previews and links their openings to job details", async () => {
    renderHome();
    await userEvent.click(
      await screen.findByRole("button", { name: "PT. Bank Central Asia" }),
    );
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Front-end preview")).toBeVisible();
    expect(
      within(dialog).getByRole("heading", { name: "PT. Bank Central Asia" }),
    ).toBeVisible();
    await userEvent.click(
      within(dialog).getByRole("link", { name: "Staf Layanan Nasabah" }),
    );
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: "Staf Layanan Nasabah",
      }),
    ).toBeVisible();
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("opens cards with the keyboard and presents undisclosed salary as negotiable", async () => {
    renderHome("/id");
    const card = await screen.findByRole("link", {
      name: "Penulis Konten Pendidikan",
    });
    card.focus();
    await userEvent.keyboard("{Enter}");
    const job = await screen.findByRole("article", {
      name: "Penulis Konten Pendidikan",
    });
    expect(within(job).getByText("Dapat dinegosiasikan")).toBeInTheDocument();
    expect(within(job).getByText(/Tidak dipersyaratkan/)).toBeInTheDocument();
    expect(location()).toBe("/id/jobs/ruangguru-content");
  });

  it("routes CV editing to the existing localized profile", async () => {
    renderHome("/id");
    await userEvent.click(
      await screen.findByRole("button", { name: "Edit CV" }),
    );
    expect(
      await screen.findByRole("heading", { name: "Profile page" }),
    ).toBeInTheDocument();
    expect(location()).toBe("/id/profile");
  });

  it("keeps future shortcut features explicit rather than pretending to fetch recommendations", async () => {
    renderHome();
    await userEvent.click(
      await screen.findByRole("button", { name: "Smart matching" }),
    );
    const dialog = await screen.findByRole("dialog");
    expect(within(dialog).getByText("Coming soon")).toBeInTheDocument();
    await userEvent.keyboard("{Escape}");
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    );
  });

  it("opens compact filter panels with the keyboard and returns focus on Escape", async () => {
    renderHome();
    const trigger = await screen.findByRole("button", {
      name: "Location",
    });
    trigger.focus();
    await userEvent.keyboard("{Enter}");
    expect(
      await screen.findByRole("group", { name: "Location" }),
    ).toBeInTheDocument();
    const province = screen.getByLabelText("Province");
    // jsdom has no popup geometry; browser checks cover initial autofocus.
    province.focus();
    await userEvent.keyboard("{Escape}");
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(trigger).toHaveFocus();
  });

  it("opens only one detailed filter panel at a time", async () => {
    renderHome();
    await openFilter("Job type");
    expect(screen.getByRole("button", { name: "Job type" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    await openFilter("Location");
    expect(screen.getByRole("button", { name: "Job type" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
    expect(screen.getByRole("button", { name: "Location" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
    expect(screen.getByRole("group", { name: "Location" })).toBeInTheDocument();
  });
});

describe("Home session views", () => {
  it("keeps the guest landing and its localized login link", async () => {
    renderHome("/id");
    const main = within(await screen.findByRole("main"));
    expect(
      main.getByRole("heading", { name: "Empat langkah menuju wawancara" }),
    ).toBeVisible();
    expect(main.getByRole("link", { name: "Masuk" })).toHaveAttribute(
      "href",
      "/id/login",
    );
    expect(main.queryByRole("progressbar")).not.toBeInTheDocument();
  });

  it("uses the same working search from the member dashboard", async () => {
    renderHome("/en", "member@example.com");
    expect(await screen.findByRole("progressbar")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Recommended jobs" }),
    ).toBeVisible();
    expect(
      screen.queryByRole("heading", { name: "Four steps to your interview" }),
    ).toBeNull();

    const input = screen.getByRole("textbox", {
      name: "Search jobs or companies",
    });
    await userEvent.type(input, "Telkom{Enter}");
    expect(await screen.findByText(statusText("3 jobs found"))).toBeVisible();
    expect(location()).toBe("/en?q=Telkom");
    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Clear all" }));
    expect(await screen.findByRole("progressbar")).toBeInTheDocument();
    expect(location()).toBe("/en");
  });

  it("opens a signed-in recommendation using the matching demo record", async () => {
    renderHome("/en", "member@example.com");
    await userEvent.click(
      await screen.findByRole("link", { name: /Frontend Developer/ }),
    );
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: "Frontend Developer",
      }),
    ).toBeVisible();
    expect(location()).toBe("/en/jobs/2");
    expect(
      screen.getByRole("heading", { name: "PT Awan Kode Nusantara" }),
    ).toBeVisible();
    expect(
      screen.getByText(
        "This sample listing does not have a job description yet.",
      ),
    ).toBeVisible();
  });
});

describe("Job routes", () => {
  it("shows a localized 404 with a way back to jobs for an unknown ID", async () => {
    const path = "/id/jobs/unknown";
    const handler = createStaticHandler([
      { path: "/:lang/jobs/:jobId", loader: loadTestJob },
    ]);
    expect(
      await handler.query(new Request(`https://example.test${path}`)),
    ).toHaveProperty("statusCode", 404);

    renderHome(path);
    expect(
      await screen.findByRole("heading", { name: "Lowongan tidak ditemukan" }),
    ).toBeVisible();
    expect(
      screen.getByRole("link", { name: "Kembali ke lowongan" }),
    ).toHaveAttribute("href", "/id/jobs");
  });
});

describe("Home member dashboard on real résumé data", () => {
  it("shows the stored completeness and the cheapest missing sections", async () => {
    renderHome("/en", "member@example.com", {
      percent: 60,
      missing: ["jobIntention", "workHistory", "careerPlan"],
      province: null,
    });
    expect(await screen.findByRole("progressbar")).toHaveAttribute(
      "aria-valuenow",
      "60",
    );
    expect(
      screen.getByText("Fill in 1 more section to start applying"),
    ).toBeVisible();
    // Job intention counts too, and it is edited on My Profile.
    expect(screen.getByRole("link", { name: /Job intention/ })).toHaveAttribute(
      "href",
      "/en/profile",
    );
  });
});

describe("Home recommended jobs from smart matching", () => {
  const member = "member@example.com";
  const resume = { percent: 80, missing: [], province: null };
  const job: JobSummary = {
    id: "JOB-001",
    title: "Analis Data Junior",
    titleEn: null,
    company: {
      id: "CMP-001",
      name: "PT Telkom Contoh",
      industry: "Telekomunikasi",
      size: null,
      logoUrl: null,
    },
    province: "DKI Jakarta",
    city: "Jakarta Pusat",
    jobType: "fullTime",
    workType: "onSite",
    educationLevels: [],
    languageRequirements: [],
    salaryMin: null,
    salaryMax: null,
    salaryPeriod: null,
    postedAt: null,
    status: null,
  };
  const recommended = () =>
    within(
      screen
        .getByRole("heading", { name: "Recommended jobs" })
        .closest("section")!,
    );

  it("lists real matches with their score and reasons", async () => {
    renderHome("/en", member, resume, {
      cvReady: true,
      items: [
        {
          job,
          match: {
            score: 85,
            reasons: ["matchesYourDesiredRole", "matchesYourPreferredCity"],
            gap: null,
          },
        },
      ],
    });
    await screen.findByRole("heading", { name: "Recommended jobs" });
    const section = recommended();
    expect(section.getByText("85% match")).toBeVisible();
    expect(section.getByText("Matches your desired role")).toBeVisible();
    expect(section.getByText("Matches your preferred city")).toBeVisible();
    expect(
      section.getByRole("link", { name: /Analis Data Junior/ }),
    ).toHaveAttribute("href", "/en/jobs/JOB-001");
    expect(section.getByRole("link", { name: "View all" })).toHaveAttribute(
      "href",
      "/en/jobs",
    );
    expect(section.queryByText("Frontend Developer")).toBeNull();
  });

  it("asks for a CV when there is no match profile, over the demo jobs", async () => {
    renderHome("/en", member, resume, { cvReady: false, items: [] });
    await screen.findByRole("heading", { name: "Recommended jobs" });
    const section = recommended();
    expect(
      section.getByRole("link", {
        name: "Complete your CV to see jobs that match you",
      }),
    ).toHaveAttribute("href", "/en/cv-editor");
    expect(section.getByText("Frontend Developer")).toBeVisible();
    expect(section.queryByText(/% match$/)).toBeNull();
    expect(section.queryByText("Matches your skills")).toBeNull();
  });

  it("says so when nothing matches yet", async () => {
    renderHome("/en", member, resume, { cvReady: true, items: [] });
    await screen.findByRole("heading", { name: "Recommended jobs" });
    const section = recommended();
    expect(section.getByText("No jobs match your CV yet.")).toBeVisible();
    expect(section.queryByText("Frontend Developer")).toBeNull();
  });
});

describe("home shouldRevalidate", () => {
  const args = (next: string, formMethod?: string) =>
    ({
      currentParams: { lang: "en" },
      currentUrl: new URL("http://localhost/en"),
      nextUrl: new URL(`http://localhost${next}`),
      formMethod,
      defaultShouldRevalidate: true,
    }) as unknown as Parameters<typeof homeRevalidate>[0];

  it("skips the loader for filter-only URL changes", () => {
    expect(homeRevalidate(args("/en?q=Telkom"))).toBe(false);
  });

  it("revalidates for a real navigation or an action", () => {
    expect(homeRevalidate(args("/en/profile"))).toBe(true);
    expect(homeRevalidate(args("/en?q=x", "POST"))).toBe(true);
  });
});

describe("home metadata", () => {
  it("uses localized Employment Star titles and descriptions", () => {
    const args = { params: { lang: "id" } } as Parameters<typeof meta>[0];
    expect(meta(args)[0]).toEqual({ title: "Beranda | Employment Star" });
    expect(meta(args)[1].content).toContain("Temukan pekerjaan");
  });
});
