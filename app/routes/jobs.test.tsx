import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRoutesStub, Outlet } from "react-router";
import { describe, expect, it } from "vitest";

import Jobs, { meta } from "./jobs";

function renderJobs(entry = "/en/jobs") {
  const Stub = createRoutesStub([
    {
      path: "/:lang",
      Component: () => <Outlet />,
      children: [{ path: "jobs", Component: Jobs }],
    },
  ]);
  render(<Stub initialEntries={[entry]} />);
}

const results = async () =>
  within(await screen.findByRole("region", { name: "Jobs" }));

describe("jobs listing", () => {
  it("shows the first page of jobs with links to details", async () => {
    renderJobs();
    const region = await results();
    expect(region.getByText("24 jobs found")).toBeVisible();

    // Page size is 8; newest first.
    const titles = region.getAllByRole("link", {
      name: /Pengembang|Analis|Magang|Penulis|Penguji|Staf|Tutor|Teknisi/,
    });
    expect(titles).toHaveLength(8);
    expect(
      region.getByRole("link", { name: "Pengembang Frontend Junior" }),
    ).toHaveAttribute("href", "/en/jobs/telkom-frontend");

    const apply = region.getAllByRole("link", { name: "Apply now" });
    expect(apply).toHaveLength(8);
    expect(apply[0]).toHaveAttribute("href", "/en/jobs/telkom-frontend");
  });

  it("filters by keyword search", async () => {
    renderJobs();
    const region = await results();
    const input = region.getByRole("textbox", {
      name: "Search jobs or companies",
    });
    await userEvent.type(input, "Bank{Enter}");
    expect(region.getByRole("status")).toHaveTextContent(/jobs? found/);
    expect(
      region.getAllByText(/PT\. Bank Central Asia/).length,
    ).toBeGreaterThan(0);
  });

  it("paginates through numbered pages", async () => {
    renderJobs();
    const region = await results();
    await userEvent.click(region.getByRole("button", { name: "2" }));
    expect(region.getByRole("button", { name: "1" })).toBeVisible();
    expect(region.getByText("Teknisi Jaringan")).toBeVisible();
  });

  it("resets filters back to the full list", async () => {
    renderJobs("/en/jobs?q=zzz-no-match");
    const region = await results();
    expect(
      region.getByText("No jobs match your filters. Try removing some."),
    ).toBeVisible();
    await userEvent.click(region.getByRole("button", { name: "Clear all" }));
    expect(region.getByText("24 jobs found")).toBeVisible();
  });

  it("renders localized labels in Indonesian", async () => {
    renderJobs("/id/jobs");
    const region = within(
      await screen.findByRole("region", { name: "Lowongan" }),
    );
    expect(region.getByText("24 lowongan ditemukan")).toBeVisible();
    expect(region.getAllByRole("link", { name: "Lamar sekarang" }).length).toBe(
      8,
    );
  });
});

describe("jobs metadata", () => {
  it("uses localized titles", () => {
    const args = { params: { lang: "id" } } as Parameters<typeof meta>[0];
    expect(meta(args)[0]).toEqual({ title: "Lowongan | Employment Star" });
  });
});
