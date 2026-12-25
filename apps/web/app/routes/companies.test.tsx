import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRoutesStub, Outlet, useLocation } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";

import {
  DEFAULT_COMPANY_FILTERS,
  readCompanyFilters,
} from "../companies/browse";
import {
  browseCompanies,
  getCompanyProfile,
} from "../companies/catalog.server";
import { primaryLogoColor } from "../companies/logo-color";
import { createDb } from "@employment-star/db";
import { companies, jobs } from "@employment-star/db/schema";
import { LanguageSwitcher } from "../i18n/language-switcher";
import { createTestD1 } from "../test/d1";
import Companies, { ErrorBoundary, loader } from "./companies";
import CompanyDetail, {
  ErrorBoundary as DetailBoundary,
  loader as detailLoader,
} from "./company-detail";

const state = vi.hoisted(() => ({ db: null as unknown as D1Database }));
vi.mock("cloudflare:workers", () => ({
  env: {
    get DB() {
      return state.db;
    },
  },
}));

const companyName = "PT Bintang Bank";
const otherName = "PT Hutan Digital";
const provenance = {
  sourceUrl: "https://catalog.example/private-source",
  collectedOn: "2026-01-01",
  collector: "Internal collector",
};

beforeEach(async () => {
  state.db = createTestD1();
  const db = createDb(state.db);
  const company = {
    ...provenance,
    id: "CMP-001",
    name: companyName,
    industry: "Finance / Banking",
    city: "Jakarta Pusat",
    province: "DKI Jakarta",
    size: "1000+",
    logoKey: "company-logos/bank.png",
    descriptionEn: "An Indonesian bank.",
    descriptionId: "Bank di Indonesia.",
    websiteUrl: "https://bank.example/about",
  };
  const other = {
    ...provenance,
    id: "CMP-002",
    name: otherName,
    industry: "Technology",
    city: "Yogyakarta",
    province: "DI Yogyakarta",
    descriptionId: "Perusahaan teknologi.",
    websiteUrl: "mailto:contact@example.test",
  };
  const extraIndustries = [
    "Technology",
    "Finance / Banking",
    "Technology",
    "Services",
    "Retail",
    "Manufacturing",
    "Media",
    "Finance / Banking",
    "Finance / Banking",
    "Agribusiness",
    "Energy",
    "Zoology",
  ];
  await db.insert(companies).values([
    company,
    other,
    ...extraIndustries.map((industry, index) => ({
      ...provenance,
      id: `CMP-S${index}`,
      name: `Studio ${String(index + 1).padStart(2, "0")}`,
      city: "Bandung",
      province: "Jawa Barat",
      industry,
    })),
  ]);
  const job = {
    ...provenance,
    companyId: company.id,
    city: company.city,
    province: company.province,
    jobType: "fullTime",
    workType: "hybrid",
    responsibilitiesId: "Menganalisis data.",
    requirementsId: "Teliti.",
  } as const;
  await db.insert(jobs).values([
    {
      ...job,
      id: "JOB-001",
      titleId: "Analis Data",
      titleEn: "Data Analyst",
      salaryMin: 8_000_000,
      salaryMax: 10_000_000,
      salaryPeriod: "month",
      status: "open",
    },
    {
      ...job,
      id: "JOB-002",
      titleId: "Magang Operasional",
      jobType: "internship",
    },
    { ...job, id: "JOB-003", titleId: "Closed job", status: "closed" },
    { ...job, id: "JOB-004", titleId: "Unrelated job", companyId: "CMP-S0" },
  ]);
});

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

function renderCompanies(entry = "/en/companies", load = loader) {
  const Stub = createRoutesStub([
    {
      path: "/:lang",
      Component: Layout,
      HydrateFallback: () => null,
      children: [
        {
          path: "companies",
          Component: Companies,
          ErrorBoundary,
          loader: ({ params, ...args }) =>
            load({ ...args, params: { lang: params.lang! } }),
        },
        {
          path: "companies/:companyId",
          Component: CompanyDetail,
          ErrorBoundary: DetailBoundary,
          loader: ({ params, ...args }) =>
            detailLoader({
              ...args,
              params: { lang: params.lang!, companyId: params.companyId! },
            }),
        },
      ],
    },
  ]);
  render(<Stub initialEntries={[entry]} />);
}

const location = () => screen.getByTestId("location").textContent;
const main = async () => within(await screen.findByRole("main"));

describe("company directory", () => {
  it("lists catalog companies, counting known open and unconfirmed jobs but not closed ones", async () => {
    renderCompanies();
    const page = await main();
    expect(page.getByRole("status")).toHaveTextContent("14 companies");
    expect(page.getAllByRole("link")).toHaveLength(9);

    const card = page.getByRole("link", { name: companyName });
    expect(card).toHaveAttribute("href", "/en/companies/CMP-001");
    expect(card).toHaveAccessibleDescription(
      /Finance \/ Banking.*1,000\+ employees.*2 job listings/,
    );
    const logo = card.querySelector("img")!;
    expect(logo).toHaveAttribute("src", "/company-logos/bank.png");
    fireEvent.error(logo);
    expect(within(card).getByText("BB")).toBeVisible();

    const other = page.getByRole("link", { name: otherName });
    expect(other).toHaveTextContent("0 job listings");
    expect(within(other).getByText("HD")).toBeVisible();
    expect(page.queryByText(/verified/i)).not.toBeInTheDocument();
  });

  it("paginates and combines a case-insensitive company search with an industry filter", async () => {
    const user = userEvent.setup();
    renderCompanies("/en/companies?utm=campus");
    let page = await main();
    await user.click(page.getByRole("button", { name: "2" }));
    expect(
      await screen.findByRole("link", { name: "Studio 12" }),
    ).toBeVisible();
    page = await main();
    expect(page.getAllByRole("link")).toHaveLength(5);
    expect(location()).toBe("/en/companies?utm=campus&page=2");

    await user.type(
      page.getByRole("searchbox", { name: "Search for a company" }),
      "  BANK  {Enter}",
    );
    expect(
      await screen.findByRole("link", { name: companyName }),
    ).toBeVisible();
    page = await main();
    expect(page.getByRole("status")).toHaveTextContent("1 company");
    expect(location()).toBe("/en/companies?utm=campus&q=BANK");

    await user.click(page.getByRole("button", { name: "Technology" }));
    expect(
      await screen.findByText("No companies match your search."),
    ).toBeVisible();
    page = await main();
    expect(page.getByRole("button", { name: "Technology" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await user.click(page.getByRole("button", { name: "Clear all" }));
    expect(
      await screen.findByRole("link", { name: companyName }),
    ).toBeVisible();
    expect(screen.getByRole("searchbox")).toHaveValue("");
    expect(location()).toBe("/en/companies?utm=campus");
  });

  it("uses only capsules, with less common industries available on demand", async () => {
    const user = userEvent.setup();
    renderCompanies("/en/companies?q=Studio");
    const page = await main();
    const industries = within(page.getByRole("group", { name: "Industry" }));
    expect(page.queryByRole("combobox")).not.toBeInTheDocument();
    expect(
      industries.queryByRole("button", { name: "Zoology" }),
    ).not.toBeInTheDocument();
    const disclosure = industries.getByRole("button", {
      name: "More industries",
    });
    expect(disclosure).toHaveAttribute("aria-expanded", "false");
    await user.click(disclosure);
    expect(disclosure).toHaveAttribute("aria-expanded", "true");
    await user.click(industries.getByRole("button", { name: "Zoology" }));

    await waitFor(() =>
      expect(location()).toBe("/en/companies?q=Studio&industry=Zoology"),
    );
    expect(screen.getByRole("link", { name: "Studio 12" })).toBeVisible();
    expect(screen.getByRole("status")).toHaveTextContent("1 company");
    await user.click(screen.getByRole("button", { name: "Show less" }));
    expect(screen.getByRole("button", { name: "Zoology" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(
      screen.getByRole("button", { name: "More industries" }),
    ).toHaveAttribute("aria-expanded", "false");

    await user.click(screen.getByRole("link", { name: "Bahasa Indonesia" }));
    expect(
      await screen.findByRole("searchbox", { name: "Cari perusahaan" }),
    ).toHaveValue("Studio");
    expect(screen.getByRole("status")).toHaveTextContent("1 perusahaan");
    expect(location()).toBe("/id/companies?q=Studio&industry=Zoology");

    await user.click(screen.getByRole("button", { name: "Semua industri" }));
    await waitFor(() => expect(location()).toBe("/id/companies?q=Studio"));
    expect(screen.getByRole("status")).toHaveTextContent("12 perusahaan");
  });

  it("finds every company whose industry label names the chosen industry", async () => {
    const db = createDb(state.db);
    const add = (id: string, industry: string) => ({
      ...provenance,
      id,
      name: `Fin ${id}`,
      industry,
      city: "Bandung",
      province: "Jawa Barat",
    });
    await db
      .insert(companies)
      .values([
        add("CMP-F1", "FinTech / Financial Services"),
        add("CMP-F2", "FinTech / Digital Banking"),
        add("CMP-F3", "IT Services / FinTech Solutions"),
      ]);
    // Links shared before industries were grouped keep working.
    for (const industry of ["FinTech", "FinTech / Digital Banking"]) {
      const result = await browseCompanies(
        db,
        readCompanyFilters(new URLSearchParams({ industry })),
      );
      expect(result.items.map(({ id }) => id)).toEqual([
        "CMP-F1",
        "CMP-F2",
        "CMP-F3",
      ]);
      expect(result.industries.filter((name) => /fintech/i.test(name))).toEqual(
        ["FinTech"],
      );
    }
  });

  it("shows a localized empty state when there are no companies", async () => {
    state.db = createTestD1();
    renderCompanies("/id/companies");
    const page = await main();
    expect(page.getByRole("status")).toHaveTextContent("0 perusahaan");
    expect(
      page.getByText("Belum ada perusahaan yang ditampilkan."),
    ).toBeVisible();
    expect(
      page.queryByRole("group", { name: "Industri" }),
    ).not.toBeInTheDocument();
  });

  it("doesn't expose original source fields in the route data", async () => {
    const db = createDb(state.db);
    const directory = await browseCompanies(db, DEFAULT_COMPANY_FILTERS);
    const profile = await getCompanyProfile(db, "CMP-001");
    const serialized = JSON.stringify({ directory, profile });
    for (const value of Object.values(provenance)) {
      expect(serialized).not.toContain(value);
    }
  });

  it("lets the visitor retry if loading fails", async () => {
    const load = vi
      .fn(loader)
      .mockRejectedValueOnce(new Error("D1 unavailable"));
    renderCompanies("/en/companies", load);
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not load companies.",
    );
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByRole("status")).toHaveTextContent("14 companies");
  });
});

describe("company profile", () => {
  it("uses the dominant saturated logo color for the profile banner", () => {
    expect(
      primaryLogoColor(
        new Uint8ClampedArray([
          255, 255, 255, 255, 255, 0, 0, 255, 0, 0, 255, 255, 0, 0, 255, 255, 0,
          0, 255, 255, 0, 0, 0, 0,
        ]),
      ),
    ).toBe("#0000ff");
    expect(primaryLogoColor(new Uint8ClampedArray([255, 255, 255, 255]))).toBe(
      null,
    );
  });

  it("links from a filtered directory to a bilingual profile and back to the same results", async () => {
    const user = userEvent.setup();
    renderCompanies("/en/companies?q=Bank&industry=Finance+%2F+Banking");
    await user.click(await screen.findByRole("link", { name: companyName }));
    expect(
      await screen.findByRole("heading", { name: companyName, level: 1 }),
    ).toBeVisible();
    const page = await main();
    expect(page.getByText("An Indonesian bank.")).toHaveAttribute("lang", "en");
    expect(
      page.getByRole("heading", { name: "Job listings (2)" }),
    ).toBeVisible();
    expect(
      page.getByRole("link", { name: "https://bank.example/about" }),
    ).toHaveAttribute("href", "https://bank.example/about");

    const jobLink = page.getByRole("link", { name: "Data Analyst" });
    expect(jobLink).toHaveAttribute("href", "/en/jobs/JOB-001");
    expect(jobLink).toHaveTextContent("Rp 8,000,000 – Rp 10,000,000 per month");
    expect(jobLink).toHaveTextContent("Confirmed open");
    expect(
      page.getByRole("link", { name: "Magang Operasional" }),
    ).toHaveTextContent("Vacancy status not confirmed.");
    expect(
      page.queryByRole("link", { name: /Closed job|Unrelated job|Apply now/ }),
    ).not.toBeInTheDocument();

    await user.click(screen.getByRole("link", { name: "Bahasa Indonesia" }));
    expect(await screen.findByText("Bank di Indonesia.")).toHaveAttribute(
      "lang",
      "id",
    );
    expect(screen.getByRole("link", { name: "Analis Data" })).toHaveAttribute(
      "href",
      "/id/jobs/JOB-001",
    );
    await user.click(screen.getByRole("link", { name: "Perusahaan" }));
    expect(await screen.findByRole("searchbox")).toHaveValue("Bank");
    expect(location()).toBe(
      "/id/companies?q=Bank&industry=Finance+%2F+Banking",
    );
  });

  it("omits missing fields and shows an empty list when a company has no jobs", async () => {
    renderCompanies("/en/companies/CMP-002");
    const page = await main();
    expect(
      page.getByRole("heading", { name: otherName, level: 1 }),
    ).toBeVisible();
    expect(page.getByText("Perusahaan teknologi.")).toHaveAttribute(
      "lang",
      "id",
    );
    expect(page.getByText("No job listings yet.")).toBeVisible();
    expect(page.queryByText("Company website")).not.toBeInTheDocument();
    expect(page.queryByText("Company size")).not.toBeInTheDocument();
  });

  it("shows the not-found page with a back link to the directory", async () => {
    renderCompanies("/en/companies/not-found?q=Studio");
    expect(
      await screen.findByRole("heading", { name: "Company not found" }),
    ).toBeVisible();
    expect(
      screen.getByRole("link", { name: "Back to companies" }),
    ).toHaveAttribute("href", "/en/companies?q=Studio");
  });

  it("distinguishes a failed profile load from a missing company and can retry", async () => {
    vi.spyOn(state.db, "prepare").mockImplementationOnce(() => {
      throw new Error("D1 unavailable");
    });
    renderCompanies("/en/companies/CMP-001");
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not load this company.",
    );
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(
      await screen.findByRole("heading", { name: companyName, level: 1 }),
    ).toBeVisible();
  });
});
