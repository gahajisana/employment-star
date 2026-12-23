import { render, screen, within } from "@testing-library/react";
import { createRoutesStub } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { createDb } from "@employment-star/db";
import type { UserRecord } from "@employment-star/db/schema";
import { getCurrentUser } from "../lib/auth/session.server";
import { saveSection } from "../resume/resume.server";
import { SECTION_IDS } from "../resume/types";
import { createTestD1 } from "../test/d1";
import CvEditor, { loader } from "./cv-editor";

const state = vi.hoisted(() => ({ db: null as unknown as D1Database }));

vi.mock("cloudflare:workers", () => ({
  env: {
    get DB() {
      return state.db;
    },
  },
}));
vi.mock("../lib/auth/session.server", () => ({ getCurrentUser: vi.fn() }));

const runLoader = (lang = "en", path = "") =>
  loader({
    request: new Request(`http://localhost/${lang}/cv-editor${path}`),
    params: { lang },
  } as Parameters<typeof loader>[0]);

function renderPage() {
  const Stub = createRoutesStub([
    {
      path: "/:lang/cv-editor",
      loader: () => runLoader(),
      Component: CvEditor,
    },
  ]);
  render(<Stub initialEntries={["/en/cv-editor"]} />);
}

beforeEach(async () => {
  state.db = createTestD1();
  await state.db
    .prepare(
      "INSERT INTO users (id, preferred_lang, created_at, updated_at) VALUES ('u1', 'en', 1, 1)",
    )
    .run();
  vi.mocked(getCurrentUser).mockResolvedValue({
    id: "u1",
    email: "dewi@example.com",
  } as UserRecord);
});

describe("CV editor loader", () => {
  it("shows a guest the front page instead of redirecting", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue(null);
    expect(await runLoader()).toEqual({ guest: true });
  });

  it("still sends a guest on a section page to login and back", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue(null);
    const response = await runLoader("en", "/education").catch(
      (thrown: unknown) => thrown,
    );
    expect((response as Response).status).toBe(302);
    expect((response as Response).headers.get("Location")).toBe(
      "/en/login?redirectTo=%2Fen%2Fcv-editor%2Feducation",
    );
  });
});

describe("CV editor guest page", () => {
  it("explains the editor and links to login with a way back", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue(null);
    renderPage();
    expect(
      await screen.findByRole("heading", {
        level: 1,
        name: "Build a CV that's ready to send",
      }),
    ).toBeVisible();
    expect(
      screen.getByText("Download a clean, ATS-friendly PDF"),
    ).toBeVisible();
    expect(screen.getByRole("link", { name: "Log in" })).toHaveAttribute(
      "href",
      "/en/login?redirectTo=%2Fen%2Fcv-editor",
    );
  });
});

describe("CV editor page", () => {
  it("lists the 11 sections in order, all Not filled, at 0%", async () => {
    renderPage();
    const nav = await screen.findByRole("navigation", { name: "Résumé" });
    const links = within(nav).getAllByRole("link");
    // 11 CV sections, then job intention (kept in the profile).
    expect(links).toHaveLength(SECTION_IDS.length + 1);
    expect(links[0]).toHaveTextContent("Basic information");
    expect(links[1]).toHaveTextContent("Education");
    expect(links[10]).toHaveTextContent("Career plan");
    expect(links[11]).toHaveAttribute("href", "/en/profile");
    expect(within(nav).getAllByText("Not filled")).toHaveLength(12);
    expect(screen.getByRole("progressbar")).toHaveAttribute(
      "aria-valuenow",
      "0",
    );
    expect(links[1]).toHaveAttribute("href", "/en/cv-editor/education");
    expect(
      screen.getByRole("link", { name: "Version history" }),
    ).toHaveAttribute("href", "/en/cv-editor/history");
    expect(screen.getByRole("link", { name: "Preview" })).toHaveAttribute(
      "href",
      "/en/cv-editor/preview",
    );
  });

  it("marks a saved section Filled and counts it", async () => {
    const result = await saveSection(
      createDb(state.db),
      "u1",
      "education",
      {
        entries: [
          {
            institution: "Universitas Indonesia",
            degree: "bachelorSDegree",
            major: "Informatika",
            start: "2020-09",
            end: "2024-06",
            gpa: 3.5,
          },
        ],
        none: false,
      },
      0,
    );
    expect(result.ok).toBe(true);
    renderPage();
    const nav = await screen.findByRole("navigation", { name: "Résumé" });
    expect(
      within(within(nav).getAllByRole("link")[1]).getByRole("img", {
        name: "Filled",
      }),
    ).toBeInTheDocument();
    expect(within(nav).getAllByText("Not filled")).toHaveLength(11);
    expect(within(nav).getByText("1 of 11 filled")).toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toHaveAttribute(
      "aria-valuenow",
      "15",
    );
  });
});
