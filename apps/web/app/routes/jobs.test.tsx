import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  createRoutesStub,
  Outlet,
  RouterContextProvider,
  useLocation,
  type LoaderFunction,
} from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { UserRecord } from "@employment-star/db/schema";
import { LanguageSwitcher } from "../i18n/language-switcher";
import { getCurrentUser } from "../lib/auth/session.server";
import { createTestJobCatalog } from "../test/jobs";
import JobDetail, {
  action as detailAction,
  loader as detailLoader,
} from "./job-detail";
import Jobs, { ErrorBoundary, loader, meta } from "./jobs";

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
vi.mock("../lib/auth/session.server", () => ({ getCurrentUser: vi.fn() }));

beforeEach(async () => {
  state.db = await createTestJobCatalog();
  vi.mocked(getCurrentUser).mockResolvedValue(null);
});

async function seedUser(id: string) {
  await state.db
    .prepare("INSERT INTO users (id, created_at, updated_at) VALUES (?, 1, 1)")
    .bind(id)
    .run();
  return { id } as UserRecord;
}

function detailArgs(jobId: string, requestInit?: RequestInit) {
  const url = new URL(`http://localhost/en/jobs/${jobId}?workType=offSite`);
  return {
    request: new Request(url, requestInit),
    params: { lang: "en", jobId },
    url,
    pattern: "/:lang/jobs/:jobId",
    context: new RouterContextProvider(),
  };
}

function Layout() {
  const { pathname, search } = useLocation();
  return (
    <>
      <LanguageSwitcher />
      <Outlet />
      <span data-testid="location">
        {pathname}
        {search}
      </span>
    </>
  );
}

function renderJobs(entry = "/en/jobs", load: typeof loader = loader) {
  const Stub = createRoutesStub([
    {
      path: "/:lang",
      Component: Layout,
      HydrateFallback: () => null,
      children: [
        {
          path: "jobs",
          Component: Jobs,
          ErrorBoundary,
          loader: ({ params, ...args }) =>
            load({ ...args, params: { lang: params.lang! } }),
        },
        {
          path: "jobs/:jobId",
          Component: JobDetail,
          loader: (({ params, ...args }) =>
            detailLoader({
              ...args,
              params: { lang: params.lang!, jobId: params.jobId! },
            })) satisfies LoaderFunction,
          action: ({ params, ...args }) =>
            detailAction({
              ...args,
              params: { lang: params.lang!, jobId: params.jobId! },
            }),
        },
      ],
    },
  ]);
  render(<Stub initialEntries={[entry]} />);
}

const location = () => screen.getByTestId("location").textContent;
const results = async (name = "Jobs") =>
  within(await screen.findByRole("region", { name }));

describe("jobs listing", () => {
  it("keeps the keyword in the search pill, filters below, and jobs as cards", async () => {
    renderJobs();
    const region = await results();
    const search = within(region.getByRole("search"));
    expect(
      search.getByPlaceholderText("Search by job title, skills or company"),
    ).toBeVisible();
    expect(search.queryByRole("combobox")).not.toBeInTheDocument();
    expect(
      region
        .getAllByRole("combobox")
        .slice(0, 6)
        .map((control) => control.getAttribute("aria-label")),
    ).toEqual([
      "Province",
      "City",
      "Industry",
      "Job type",
      "Language",
      "Salary range",
    ]);
    const card = region.getByRole("link", { name: "Junior Data Analyst" });
    expect(card).toHaveAccessibleDescription(/Telkom|Rp/);
    expect(card).toHaveTextContent("Full-time");
  });

  it("shows ten catalog jobs, newest first, with detail links", async () => {
    renderJobs();
    const region = await results();
    expect(region.getByRole("status")).toHaveTextContent("12 jobs found");
    expect(region.getAllByRole("link")).toHaveLength(9);
    expect(region.getAllByRole("link")[0]).toHaveAttribute(
      "href",
      "/en/jobs/JOB-002",
    );
    expect(
      region.getByRole("link", { name: "Junior Data Analyst" }),
    ).toHaveAttribute("href", "/en/jobs/JOB-001");
    expect(
      region.queryByRole("link", { name: "Apply now" }),
    ).not.toBeInTheDocument();
  });

  it("searches on Enter, keeps unrelated query parameters, and resets pagination", async () => {
    renderJobs("/en/jobs?page=2&utm_source=campus");
    const region = await results();
    await userEvent.type(
      region.getByRole("textbox", { name: "Search jobs or companies" }),
      "  sql  {Enter}",
    );
    expect(await region.findByText(statusText("1 job found"))).toBeVisible();
    expect(
      region.getByRole("link", { name: "Junior Data Analyst" }),
    ).toHaveAttribute("href", "/en/jobs/JOB-001?utm_source=campus&q=sql");
    expect(location()).toBe("/en/jobs?utm_source=campus&q=sql");
    await userEvent.click(
      region.getByRole("button", { name: "Remove Keyword: sql" }),
    );
    expect(await region.findByText(statusText("12 jobs found"))).toBeVisible();
    expect(location()).toBe("/en/jobs?utm_source=campus");
  });

  it("paginates through numbered pages", async () => {
    renderJobs();
    const region = await results();
    await userEvent.click(region.getByRole("button", { name: "2" }));
    expect(
      await region.findByRole("link", { name: "Staf Dukungan 11" }),
    ).toBeVisible();
    expect(region.getByRole("button", { name: "1" })).toBeVisible();
    expect(region.getAllByRole("link")).toHaveLength(3);
    expect(location()).toBe("/en/jobs?page=2");
  });

  it("cascades cities using catalog regions and clears the city on a province change", async () => {
    renderJobs();
    const region = await results();
    expect(region.getByRole("combobox", { name: "City" })).toBeDisabled();
    await userEvent.click(region.getByRole("combobox", { name: "Province" }));
    await userEvent.click(await screen.findByTitle("DI Yogyakarta"));
    await userEvent.click(region.getByRole("combobox", { name: "City" }));
    const city = await screen.findByTitle("Yogyakarta", { exact: true });
    expect(screen.queryByTitle("Jakarta Selatan")).not.toBeInTheDocument();
    await userEvent.click(city);
    expect(await region.findByText(statusText("1 job found"))).toBeVisible();
    expect(location()).toContain("city=Yogyakarta");
    await userEvent.click(region.getByRole("combobox", { name: "Province" }));
    await userEvent.click(await screen.findByTitle("DKI Jakarta"));
    expect(await region.findByText(statusText("11 jobs found"))).toBeVisible();
    expect(location()).toBe("/en/jobs?province=DKI+Jakarta");
  });

  it("shows an empty state with a way to clear filters", async () => {
    renderJobs("/en/jobs?q=zzz-no-match");
    const region = await results();
    expect(
      region.getByText("No jobs match your filters. Try removing some."),
    ).toBeVisible();
    // The chip row and the empty state both offer it; use the empty state's.
    await userEvent.click(
      region.getAllByRole("button", { name: "Clear all" }).at(-1)!,
    );
    expect(await region.findByText(statusText("12 jobs found"))).toBeVisible();
  });

  it("switches labels without losing the URL filters or typed search", async () => {
    renderJobs("/en/jobs?workType=offSite&salaryRange=from5to10");
    await userEvent.type(
      (await results()).getByRole("textbox", {
        name: "Search jobs or companies",
      }),
      "telkom",
    );
    await userEvent.click(
      screen.getByRole("link", { name: "Bahasa Indonesia" }),
    );
    const region = await results("Lowongan");
    expect(region.getByRole("status")).toHaveTextContent(
      "1 lowongan ditemukan",
    );
    expect(
      region.getByRole("textbox", { name: "Cari lowongan atau perusahaan" }),
    ).toHaveValue("telkom");
    expect(
      region.getByRole("combobox", { name: "Rentang gaji" }),
    ).toBeEnabled();
    expect(location()).toBe("/id/jobs?workType=offSite&salaryRange=from5to10");
  });

  it("provides a retry when the catalog cannot load", async () => {
    const load = vi
      .fn(loader)
      .mockRejectedValueOnce(new Error("D1 unavailable"));
    renderJobs("/en/jobs", load);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not load jobs.",
    );
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByText(statusText("12 jobs found"))).toBeVisible();
  });

  it("filters listed salaries immediately when no pay periods are confirmed", async () => {
    await state.db
      .prepare(
        "UPDATE jobs SET salary_period = NULL WHERE salary_period = 'month'",
      )
      .run();
    renderJobs("/en/jobs?page=2&utm=campus");
    const region = await results();
    const salary = region.getByRole("combobox", { name: "Salary range" });
    expect(salary).toBeEnabled();
    await userEvent.click(salary);
    await userEvent.click(
      await screen.findByRole("option", {
        name: "Rp 5,000,000 – Rp 10,000,000",
      }),
    );
    expect(await region.findByText(statusText("3 jobs found"))).toBeVisible();
    expect(
      region.getByRole("link", { name: "Junior Data Analyst" }),
    ).toHaveAttribute(
      "href",
      "/en/jobs/JOB-001?utm=campus&salaryRange=from5to10",
    );
    expect(
      region.queryByRole("link", { name: "Pengembang Aplikasi" }),
    ).not.toBeInTheDocument();
    expect(
      region.getByText(/Uses listed amounts without assuming a pay period/),
    ).toBeVisible();
    await userEvent.click(salary);
    await userEvent.click(await screen.findByRole("option", { name: "All" }));
    expect(await region.findByText(statusText("12 jobs found"))).toBeVisible();
    expect(location()).toBe("/en/jobs?utm=campus");
  });

  it("sorts by listed salary even without confirmed monthly pay", async () => {
    await state.db
      .prepare(
        "UPDATE jobs SET salary_period = NULL WHERE salary_period = 'month'",
      )
      .run();
    renderJobs();
    const region = await results();
    await userEvent.click(region.getByRole("combobox", { name: "Sort by" }));
    await userEvent.click(
      await screen.findByTitle("Highest salary", { exact: true }),
    );
    await region.findByText(statusText("12 jobs found"));
    expect(region.getAllByRole("link")[0]).toHaveTextContent(
      "Junior Data Analyst",
    );
    expect(location()).toBe("/en/jobs?sort=highestListedSalary");
  });

  it("shows an inline error for reversed monthly salary bounds", async () => {
    renderJobs();
    const region = await results();
    await userEvent.click(
      region.getByText("More filters", { selector: "summary" }),
    );
    await userEvent.type(
      region.getByRole("spinbutton", { name: "Minimum salary" }),
      "8000000",
    );
    await userEvent.type(
      region.getByRole("spinbutton", { name: "Maximum salary" }),
      "5000000",
    );
    expect(region.getByRole("alert")).toHaveTextContent(
      "Minimum salary cannot be higher than maximum salary",
    );
    expect(
      region.getByRole("button", { name: "Apply filters" }),
    ).toBeDisabled();
    expect(location()).toBe("/en/jobs");
  });
});

describe("catalog job detail", () => {
  it("links guests to login with the job and filters as the return destination", async () => {
    renderJobs("/en/jobs/JOB-001?workType=offSite");
    const login =
      "/en/login?redirectTo=%2Fen%2Fjobs%2FJOB-001%3FworkType%3DoffSite";
    expect(
      await screen.findByRole("link", { name: "Log in to save job" }),
    ).toHaveAttribute("href", login);

    const response = await detailAction(
      detailArgs("JOB-001", {
        method: "POST",
        body: new URLSearchParams({ intent: "save" }),
      }),
    );
    expect(response).toBeInstanceOf(Response);
    expect((response as Response).headers.get("Location")).toBe(login);
  });

  it("saves and unsaves from the heart, with idempotent writes scoped to the account", async () => {
    const first = await seedUser("first");
    const other = await seedUser("other");
    vi.mocked(getCurrentUser).mockResolvedValue(first);
    renderJobs("/en/jobs/JOB-001?workType=offSite");

    const button = await screen.findByRole("button", { name: "Save job" });
    expect(button).toHaveAttribute("aria-pressed", "false");
    await userEvent.click(button);
    await waitFor(() => expect(button).toHaveAttribute("aria-pressed", "true"));
    expect(location()).toBe("/en/jobs/JOB-001?workType=offSite");
    expect(await detailLoader(detailArgs("JOB-001"))).toMatchObject({
      saved: true,
    });

    await state.db.prepare("UPDATE saved_jobs SET saved_at = 1").run();
    expect(
      await detailAction(
        detailArgs("JOB-001", {
          method: "POST",
          body: new URLSearchParams({ intent: "save" }),
        }),
      ),
    ).toEqual({ ok: true });
    const { results } = await state.db
      .prepare("SELECT * FROM saved_jobs")
      .all();
    expect(results).toEqual([
      { user_id: first.id, job_id: "JOB-001", saved_at: 1 },
    ]);

    vi.mocked(getCurrentUser).mockResolvedValue(other);
    expect(await detailLoader(detailArgs("JOB-001"))).toMatchObject({
      saved: false,
    });

    vi.mocked(getCurrentUser).mockResolvedValue(first);
    await userEvent.click(button);
    await waitFor(() =>
      expect(button).toHaveAttribute("aria-pressed", "false"),
    );
    expect(await detailLoader(detailArgs("JOB-001"))).toMatchObject({
      saved: false,
    });
  });

  it.each(["bca-data", "not-in-catalog"])(
    "rejects saves for %s",
    async (jobId) => {
      vi.mocked(getCurrentUser).mockResolvedValue(await seedUser("first"));
      expect(
        await detailAction(
          detailArgs(jobId, {
            method: "POST",
            body: new URLSearchParams({ intent: "save" }),
          }),
        ),
      ).toMatchObject({ init: { status: 404 } });
    },
  );

  it("renders English translations when available, uses the logo and preserves the list URL", async () => {
    renderJobs("/en/jobs?workType=offSite");
    await userEvent.click(
      (await results()).getByRole("link", { name: "Junior Data Analyst" }),
    );
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: "Junior Data Analyst",
      }),
    ).toHaveAttribute("lang", "en");
    const responsibilities = screen.getByText("Process operational data.");
    expect(responsibilities).toBeVisible();
    expect(responsibilities).toHaveAttribute("lang", "en");
    const requirements = screen.getByText("Knowledge of SQL.");
    expect(requirements).toBeVisible();
    expect(requirements).toHaveAttribute("lang", "en");
    const companyIntro = screen.getByText("Telecommunications company.");
    expect(companyIntro).toBeVisible();
    expect(companyIntro).toHaveAttribute("lang", "en");
    expect(
      screen.getByText("Rp 8,000,000 – Rp 10,000,000", { exact: true }),
    ).toBeVisible();
    expect(screen.getByText(/Vacancy status not confirmed/)).toBeVisible();
    expect(screen.getByRole("link", { name: "Apply now" })).toHaveAttribute(
      "href",
      expect.stringMatching(/^\/en\/jobs\/.+\/apply$/),
    );
    const company = await screen.findByRole("region", {
      name: "About the company",
    });
    const logo = company.querySelector("img")!;
    expect(logo).toHaveAttribute("src", "/company-logos/cmp_example.png");
    fireEvent.error(logo);
    expect(within(company).getByText("TC")).toBeVisible();
    expect(within(company).getByText("Company size: Large")).toBeVisible();
    expect(
      within(
        await screen.findByRole("region", { name: "Similar jobs" }),
      ).getAllByRole("link"),
    ).toHaveLength(6);
    const back = screen.getByRole("link", { name: "Back to jobs" });
    expect(back).toHaveAttribute("href", "/en/jobs?workType=offSite");
    await userEvent.click(back);
    expect(await screen.findByText(statusText("1 job found"))).toBeVisible();
  });

  it("renders Indonesian catalog content as plain text on Indonesian routes and falls back when English is missing", async () => {
    renderJobs("/id/jobs/JOB-001");
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: "Analis Data Junior",
      }),
    ).toHaveAttribute("lang", "id");
    expect(
      screen.getByText("Mengolah <strong>data</strong> operasional."),
    ).toHaveAttribute("lang", "id");
    expect(screen.getByText("Perusahaan telekomunikasi.")).toHaveAttribute(
      "lang",
      "id",
    );
  });

  it("falls back to Indonesian on English routes when English translations are missing", async () => {
    renderJobs("/en/jobs/JOB-003");
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: "Pengembang Aplikasi",
      }),
    ).toHaveAttribute("lang", "id");
    expect(screen.getByText("Mendukung kegiatan operasional.")).toHaveAttribute(
      "lang",
      "id",
    );
  });

  it("shows remote work, negotiable pay, and no recommendations for an unrelated job", async () => {
    renderJobs("/id/jobs/JOB-003");
    expect(
      await screen.findByRole("heading", { name: "Pengembang Aplikasi" }),
    ).toBeVisible();
    expect(screen.getByText("Dapat dinegosiasikan")).toBeVisible();
    expect(screen.getByText("Tanggal tayang tidak tersedia")).toBeVisible();
    expect(screen.getAllByText("Jarak jauh")).toHaveLength(2);
    expect(
      screen.queryByRole("region", { name: "Lowongan serupa" }),
    ).not.toBeInTheDocument();
  });

  it("lets people expand and collapse long job text", async () => {
    const scrollHeight = vi
      .spyOn(HTMLElement.prototype, "scrollHeight", "get")
      .mockReturnValue(601);
    try {
      renderJobs("/en/jobs/JOB-003");
      const description = within(
        await screen.findByRole("region", { name: "Job description" }),
      );
      const [toggle] = await description.findAllByRole("button", {
        name: "Show more",
      });
      expect(toggle).toHaveAttribute("aria-expanded", "false");
      await userEvent.click(toggle);
      expect(toggle).toHaveTextContent("Show less");
      expect(toggle).toHaveAttribute("aria-expanded", "true");
      await userEvent.click(toggle);
      expect(toggle).toHaveAttribute("aria-expanded", "false");
    } finally {
      scrollHeight.mockRestore();
    }
  });
});

describe("jobs metadata", () => {
  it("uses localized titles", () => {
    const args = { params: { lang: "id" } } as Parameters<typeof meta>[0];
    expect(meta(args)[0]).toEqual({ title: "Lowongan | Employment Star" });
  });
});
