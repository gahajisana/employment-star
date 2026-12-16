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

import type { ApplicationListItem } from "../applications/applications.server";
import type { ClassSummary } from "../classes/classes.server";
import { LanguageSwitcher } from "../i18n/language-switcher";
import type { JobSummary } from "../jobs/jobs.contracts";
import type { Recommendation } from "../matching/recommendations.server";
import { createTestJobCatalog } from "../test/jobs";
import { createDb } from "../db/index.server";
import { loadHomeCatalog } from "../home/catalog.server";
import Home, { meta } from "./home";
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
  member: {
    name?: string;
    application?: ApplicationListItem;
    course?: ClassSummary;
  } = {},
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
          loader: async ({ request }) => ({
            name: member.name ?? null,
            resume,
            recommendations,
            application: member.application ?? null,
            course: member.course ?? null,
            catalog: await loadHomeCatalog(
              createDb(state.db),
              new URL(request.url),
            ),
          }),
          shouldRevalidate,
          Component: Home,
        },
        { path: "profile", Component: () => <h1>Profile page</h1> },
        { path: "classes", Component: () => <h1>Classes page</h1> },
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
// Job cards open a job; "View all" is not a card.
const jobCards = () =>
  within(jobsRegion())
    .queryAllByRole("link")
    .filter((link) => link.closest("[data-job-row]"));
// Company cards in the hiring strip.
const employerCards = () =>
  within(employersRegion())
    .getAllByRole("link")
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
      expect(screen.getByRole("heading", { name })).toBeInTheDocument();
    }
    expect(jobCards()).toHaveLength(6);
    expect(employerCards()).toHaveLength(2);
    expect(employerCards()[0]).toHaveAccessibleName("PT Telkom Contoh");
    expect(employerCards()[0]).toHaveAttribute("href", "/en/companies/CMP-001");
    expect(screen.getByRole("status")).toHaveTextContent("12 jobs found");
    expect(screen.queryByLabelText("Province")).toBeNull();
    await openFilter("Location");
    expect(screen.getByLabelText("City")).toBeDisabled();
    await openFilter("Salary");
    expect(screen.getByLabelText("Minimum salary")).toHaveValue("");
    expect(screen.getByLabelText("Maximum salary")).toHaveValue("");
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

  it("keeps the short list when searching and links the full results", async () => {
    renderHome("/en?jobType=fullTime");
    await screen.findByRole("heading", { level: 1 });
    expect(screen.getByRole("status")).toHaveTextContent("9 jobs found");
    expect(jobCards()).toHaveLength(6);
    expect(
      within(jobsRegion()).getByRole("link", { name: "View all" }),
    ).toHaveAttribute("href", "/en/jobs?jobType=fullTime");
  });

  it("keeps the guest company strip sliding when filters are applied", async () => {
    renderHome("/en?workType=hybrid");
    await screen.findByRole("heading", { level: 1 });
    expect(
      within(employersRegion()).getByRole("button", { name: "Pause" }),
    ).toBeInTheDocument();
  });

  it("searches on Enter, trims the keyword, searches companies too, and resets paging", async () => {
    renderHome("/en?page=2&utm_source=campus");
    const input = await screen.findByLabelText("Search jobs or companies");
    await userEvent.type(input, "  Awan  {Enter}");
    expect(
      await screen.findByText(statusText("1 job found")),
    ).toBeInTheDocument();
    expect(jobCards()).toHaveLength(1);
    expect(employerCards()).toHaveLength(1);
    expect(input).not.toBeInTheDocument();
    expect(screen.getByLabelText("Search jobs or companies")).toHaveValue(
      "Awan",
    );
    expect(location()).toContain("q=Awan");
    expect(location()).toContain("utm_source=campus");
    expect(location()).not.toContain("page=");
  });

  it("also searches with the button and ignores whitespace-only keywords", async () => {
    renderHome();
    const input = await screen.findByLabelText("Search jobs or companies");
    expect(input).toHaveAttribute("maxlength", "50");
    await userEvent.type(input, "Awan");
    await userEvent.click(screen.getByRole("button", { name: "Search" }));
    expect(await screen.findByText(statusText("1 job found"))).toBeVisible();
    const next = screen.getByLabelText("Search jobs or companies");
    await userEvent.clear(next);
    await userEvent.type(next, "   {Enter}");
    expect(await screen.findByText(statusText("12 jobs found"))).toBeVisible();
    expect(location()).toBe("/en");
  });

  it("clears the applied keyword and resets paging with the search field's clear button", async () => {
    renderHome("/en?q=Telkom&page=2");
    const input = await screen.findByLabelText("Search jobs or companies");
    await userEvent.click(
      within(input.parentElement!).getByRole("button", { name: "Clear" }),
    );
    expect(screen.getByLabelText("Search jobs or companies")).toHaveValue("");
    expect(await screen.findByText(statusText("12 jobs found"))).toBeVisible();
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
    expect(await screen.findByText(statusText("9 jobs found"))).toBeVisible();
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

  it.each(["Kota Yogyakarta", "Yogyakarta"])(
    "filters a Home city the same way when the posting uses its bare name (%s)",
    async (city) => {
      renderHome(`/en?province=DI+Yogyakarta&city=${encodeURIComponent(city)}`);
      expect(await screen.findByText(statusText("1 job found"))).toBeVisible();
      expect(jobCards()[0]).toHaveTextContent("Pengembang Aplikasi");
    },
  );

  it("supports multiple job types and removable chips", async () => {
    renderHome();
    await openFilter("Job type");
    await userEvent.click(await screen.findByLabelText("Job type"));
    await userEvent.click(await screen.findByTitle("Internship"));
    await userEvent.click(await screen.findByTitle("Part-time"));
    await userEvent.keyboard("{Escape}");
    expect(await screen.findByText(statusText("2 jobs found"))).toBeVisible();
    const chip = screen.getByText("Job type: Internship");
    await userEvent.click(within(chip).getByRole("button"));
    expect(await screen.findByText(statusText("1 job found"))).toBeVisible();
    expect(location()).not.toContain("jobType=internship");
    expect(location()).toContain("jobType=partTime");
  });

  it("combines education, work type and job language selections", async () => {
    renderHome("/en?province=DKI+Jakarta");
    await openFilter("Job type");
    await userEvent.click(await screen.findByLabelText("Education"));
    await userEvent.click(await screen.findByTitle("S1 — Bachelor's degree"));
    await userEvent.click(screen.getByLabelText("Job language"));
    await userEvent.click(await screen.findByTitle("English"));
    expect(await screen.findByText(statusText("1 job found"))).toBeVisible();
    expect(jobCards()[0]).toHaveAccessibleName("Junior Data Analyst");
    expect(location()).toContain("education=S1");
    expect(location()).toContain("language=en");
    await userEvent.click(screen.getByLabelText("Work type"));
    await userEvent.click(await screen.findByTitle("Hybrid"));
    expect(location()).toContain("workType=hybrid");
    expect(await screen.findByText(statusText("0 jobs found"))).toBeVisible();
  });

  it("applies valid salary bounds and removes cleared bounds rather than substituting zero", async () => {
    renderHome();
    await openFilter("Salary");
    const min = await screen.findByLabelText("Minimum salary");
    const max = screen.getByLabelText("Maximum salary");
    await userEvent.type(min, "6000000");
    await userEvent.type(max, "10000000");
    expect(location()).toContain("salaryMin=6000000");
    expect(location()).toContain("salaryMax=10000000");
    // Only confirmed monthly pay is compared: Staf Operasional (up to 7 jt).
    expect(await screen.findByText(statusText("1 job found"))).toBeVisible();
    await userEvent.clear(min);
    expect(location()).not.toContain("salaryMin=");
    expect(min).toHaveValue("");
    await userEvent.clear(max);
    expect(location()).not.toContain("salaryMax=");
    expect(await screen.findByText(statusText("12 jobs found"))).toBeVisible();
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
      await screen.findByText("No jobs match your filters. Try removing some."),
    ).toBeInTheDocument();
    expect(
      screen.getByText("No companies match your search."),
    ).toBeInTheDocument();
    await userEvent.click(
      within(jobsRegion()).getByRole("button", { name: "Clear all" }),
    );
    await waitFor(() => expect(jobCards()).toHaveLength(6));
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
      "Awan{Enter}",
    );
    expect(await screen.findByText(statusText("1 job found"))).toBeVisible();
    await userEvent.click(screen.getByRole("button", { name: "History back" }));
    expect(await screen.findByText(statusText("12 jobs found"))).toBeVisible();
    expect(screen.getByLabelText("Search jobs or companies")).toHaveValue("");
    await userEvent.click(
      screen.getByRole("button", { name: "History forward" }),
    );
    expect(await screen.findByText(statusText("1 job found"))).toBeVisible();
    expect(screen.getByLabelText("Search jobs or companies")).toHaveValue(
      "Awan",
    );
  });

  it("sorts by highest salary and resets loaded job pages", async () => {
    renderHome("/en?page=2");
    await userEvent.click(await screen.findByLabelText("Sort by"));
    await userEvent.click(await screen.findByTitle("Highest salary"));
    await waitFor(() =>
      expect(jobCards()[0]).toHaveAccessibleName("Staf Operasional"),
    );
    expect(jobCards()).toHaveLength(6);
    expect(location()).toContain("sort=highestSalary");
    expect(location()).not.toContain("page=");
  });

  it("takes guests to a real job without a login wall or fake application", async () => {
    renderHome();
    const link = await screen.findByRole("link", {
      name: "Junior Data Analyst",
    });
    expect(link).toHaveAttribute("href", "/en/jobs/JOB-001");
    await userEvent.click(link);
    await waitFor(() => expect(location()).toBe("/en/jobs/JOB-001"));
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: "Junior Data Analyst",
      }),
    ).toBeVisible();
    expect(screen.queryByText("Please log in")).toBeNull();
  });

  it("preserves the home search into the job and back to the listing", async () => {
    renderHome("/en?q=Telkom");
    await userEvent.click(
      await screen.findByRole("link", { name: "Junior Data Analyst" }),
    );
    await waitFor(() => expect(location()).toBe("/en/jobs/JOB-001?q=Telkom"));
    await userEvent.click(
      screen.getByRole("link", { name: "Bahasa Indonesia" }),
    );
    const back = await screen.findByRole("link", {
      name: "Kembali ke lowongan",
    });
    expect(back).toHaveAttribute("href", "/id/jobs?q=Telkom");
  });

  it("links hiring companies to their real profiles", async () => {
    renderHome();
    await screen.findByRole("heading", { level: 1 });
    expect(employerCards().map((card) => card.getAttribute("href"))).toEqual([
      "/en/companies/CMP-001",
      "/en/companies/CMP-002",
    ]);
    expect(employerCards()[0]).toHaveTextContent(
      /PT Telkom Contoh.*10 job listings/,
    );
  });

  it("opens cards with the keyboard and presents undisclosed salary as negotiable", async () => {
    renderHome("/id?q=Awan");
    const card = await screen.findByRole("link", {
      name: "Pengembang Aplikasi",
    });
    expect(card).toHaveAccessibleDescription(/Dapat dinegosiasikan/);
    card.focus();
    await userEvent.keyboard("{Enter}");
    await waitFor(() => expect(location()).toBe("/id/jobs/JOB-003?q=Awan"));
  });

  it("shows the feature cards as information, not links", async () => {
    renderHome();
    const card = (
      await screen.findByRole("heading", { name: "Career classes" })
    ).closest("article")!;
    expect(within(card).queryByRole("link")).toBeNull();
    expect(within(card).queryByRole("button")).toBeNull();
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

  it("sends the member search to the full job listing", async () => {
    renderHome("/en", "member@example.com");
    expect(await screen.findByRole("progressbar")).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Recommended jobs" }),
    ).toBeVisible();
    expect(
      screen.queryByRole("heading", { name: "Four steps to your interview" }),
    ).toBeNull();
    // Filters live on the Jobs page; Home keeps only the keyword bar.
    expect(screen.queryByRole("group", { name: "Location" })).toBeNull();

    await userEvent.type(
      screen.getByRole("textbox", { name: "Search jobs or companies" }),
      "Awan{Enter}",
    );
    await waitFor(() => expect(location()).toBe("/en/jobs?q=Awan"));
  });

  it("keeps filtered companies static while a member is viewing search results", async () => {
    renderHome("/en?workType=hybrid", "member@example.com");
    await screen.findByRole("heading", { name: "Search results" });
    expect(
      within(employersRegion()).queryByRole("button", { name: "Pause" }),
    ).not.toBeInTheDocument();
  });

  it("opens a job from the member picks before the CV is ready", async () => {
    renderHome("/en", "member@example.com");
    const section = within(
      (
        await screen.findByRole("heading", { name: "Recommended jobs" })
      ).closest("section")!,
    );
    const links = section
      .getAllByRole("link")
      .filter((a) => a.getAttribute("href")?.startsWith("/en/jobs/"));
    expect(links).toHaveLength(3);
    const href = links[0].getAttribute("href")!;
    await userEvent.click(links[0]);
    await waitFor(() => expect(location()).toBe(href));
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

describe("Home member greeting, application and class", () => {
  const resume = { percent: 80, missing: [], province: null };
  const application: ApplicationListItem = {
    id: "APP-1",
    status: "pending",
    createdAt: new Date("2026-01-01"),
    updatedAt: new Date("2026-01-02"),
    unread: false,
    job: {
      id: "JOB-002",
      title: "Pengembang Aplikasi",
      titleEn: "App Developer",
      city: "Bandung",
      company: "PT Awan Kode",
    },
  };
  const course: ClassSummary = {
    id: "wawancara-pertama",
    title: "Your first job interview",
    category: "interview",
    cover: "Wawancara",
    minutes: 30,
    chapterCount: 5,
    done: 2,
  };

  it("greets by first name and shows the latest application step", async () => {
    renderHome("/en", "member@example.com", resume, null, {
      name: "Najma",
      application,
      course,
    });
    expect(
      await screen.findByRole("heading", { level: 1, name: /Hi Najma,/ }),
    ).toBeVisible();
    const card = within(
      screen
        .getByRole("heading", { name: "Latest application" })
        .closest("section")!,
    );
    expect(card.getByText("App Developer · PT Awan Kode")).toBeVisible();
    expect(
      card.getByRole("link", { name: "View application" }),
    ).toHaveAttribute("href", "/en/messages?application=APP-1");
    const steps = card.getAllByRole("listitem");
    expect(steps.map((li) => li.textContent)).toEqual([
      "Delivered",
      "Pending confirmation",
      "Interview invited",
    ]);
    expect(steps[1]).toHaveAttribute("aria-current", "step");
  });

  it("offers the class in progress and the CV status", async () => {
    renderHome("/en", "member@example.com", resume, null, { course });
    const link = await screen.findByRole("link", {
      name: /Your first job interview/,
    });
    expect(link).toHaveAttribute("href", "/en/classes/wawancara-pertama");
    expect(within(link).getByText("2 of 5 chapters done")).toBeVisible();
    expect(screen.getByRole("progressbar")).toHaveAttribute(
      "aria-valuenow",
      "80",
    );
    expect(
      screen.queryByRole("heading", { name: "Latest application" }),
    ).toBeNull();
    expect(
      screen.getByRole("heading", { level: 1, name: /Welcome back,/ }),
    ).toBeVisible();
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

  it("shows as many cards as the hero says were picked", async () => {
    renderHome("/en", member, resume, {
      cvReady: true,
      items: [1, 2, 3, 4, 5].map((n) => ({
        job: { ...job, id: `JOB-00${n}` },
        match: { score: 85, reasons: [], gap: null },
      })),
    });
    expect(await screen.findByText("5 jobs picked for you")).toBeVisible();
    expect(recommended().getAllByText("85% match")).toHaveLength(5);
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
    expect(
      section
        .getAllByRole("link")
        .filter((a) => a.getAttribute("href")?.startsWith("/en/jobs/")),
    ).toHaveLength(3);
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

describe("lang layout shouldRevalidate", () => {
  const args = (next: string, formMethod?: string) =>
    ({
      currentParams: { lang: "en" },
      currentUrl: new URL("http://localhost/en"),
      nextUrl: new URL(`http://localhost${next}`),
      formMethod,
      defaultShouldRevalidate: true,
    }) as unknown as Parameters<typeof shouldRevalidate>[0];

  it("skips the loader for filter-only URL changes", () => {
    expect(shouldRevalidate(args("/en?q=Telkom"))).toBe(false);
  });

  it("revalidates for a real navigation or an action", () => {
    expect(shouldRevalidate(args("/en/profile"))).toBe(true);
    expect(shouldRevalidate(args("/en?q=x", "POST"))).toBe(true);
  });
});

describe("home metadata", () => {
  it("uses localized Employment Star titles and descriptions", () => {
    const args = { params: { lang: "id" } } as Parameters<typeof meta>[0];
    expect(meta(args)[0]).toEqual({ title: "Beranda | Employment Star" });
    expect(meta(args)[1].content).toContain("Temukan pekerjaan");
  });
});
