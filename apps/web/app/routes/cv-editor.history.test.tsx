import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRoutesStub } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { createDb } from "@employment-star/db";
import type { UserRecord } from "@employment-star/db/schema";
import { getCurrentUser } from "../lib/auth/session.server";
import { saveSection } from "../resume/resume.server";
import { createTestD1 } from "../test/d1";
import History, { action, loader } from "./cv-editor.history";
import VersionView, {
  loader as versionLoader,
} from "./cv-editor.history.$number";

const state = vi.hoisted(() => ({ db: null as unknown as D1Database }));

vi.mock("cloudflare:workers", () => ({
  env: {
    get DB() {
      return state.db;
    },
  },
}));
vi.mock("../lib/auth/session.server", () => ({ getCurrentUser: vi.fn() }));

const db = () => createDb(state.db);
const edu = (institution: string) => ({
  entries: [
    {
      institution,
      degree: "bachelorSDegree",
      major: "CS",
      gpa: 3.5,
      start: "2018-08",
      end: "2022-07",
    },
  ],
  none: false,
});

const runLoader = (number?: string) =>
  (number === undefined ? loader : versionLoader)({
    request: new Request("http://localhost/en/cv-editor/history"),
    params: { lang: "en", number },
  } as never);

const post = (fields: Record<string, string>) =>
  action({
    request: new Request("http://localhost/en/cv-editor/history", {
      method: "POST",
      body: new URLSearchParams(fields),
    }),
    params: { lang: "en" },
  } as Parameters<typeof action>[0]);

beforeEach(async () => {
  state.db = createTestD1();
  for (const id of ["u1", "u2"])
    await state.db
      .prepare(
        "INSERT INTO users (id, preferred_lang, created_at, updated_at) VALUES (?, 'en', 1, 1)",
      )
      .bind(id)
      .run();
  vi.mocked(getCurrentUser).mockResolvedValue({
    id: "u1",
    email: "dewi@example.com",
  } as UserRecord);
});

describe("history loaders", () => {
  it("sends a guest to login", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue(null);
    const r = await runLoader().catch((e: unknown) => e);
    expect((r as Response).status).toBe(302);
  });

  it("404s for unknown, foreign and malformed numbers", async () => {
    await saveSection(db(), "u2", "education", edu("School Z"), 0);
    for (const n of ["99", "abc", "0", "01", "1"]) {
      const r = await runLoader(n).catch((e: unknown) => e);
      expect((r as Response).status).toBe(404);
    }
  });
});

describe("history action", () => {
  it("restores into a new version and redirects to history", async () => {
    await saveSection(db(), "u1", "education", edu("School A"), 0);
    await saveSection(db(), "u1", "education", edu("School B"), 1);
    const r = (await post({
      intent: "restore",
      number: "1",
      baseVersion: "2",
    })) as Response;
    expect(r.status).toBe(302);
    expect(r.headers.get("Location")).toBe("/en/cv-editor/history");
    const row = await state.db
      .prepare(
        "SELECT change FROM resume_versions WHERE user_id='u1' AND number=3",
      )
      .first<{ change: string }>();
    expect(JSON.parse(row!.change)).toEqual({ kind: "restore", from: 1 });
  });

  it("answers 409 for a stale base, 404 for a missing version, 400 for garbage", async () => {
    await saveSection(db(), "u1", "education", edu("School A"), 0);
    await saveSection(db(), "u1", "education", edu("School B"), 1);
    const stale = (await post({
      intent: "restore",
      number: "1",
      baseVersion: "1",
    })) as { init: { status: number } };
    expect(stale.init.status).toBe(409);
    const missing = await post({
      intent: "restore",
      number: "99",
      baseVersion: "2",
    }).catch((e: unknown) => e);
    expect((missing as Response).status).toBe(404);
    const bad = (await post({
      intent: "restore",
      number: "x",
      baseVersion: "y",
    })) as { init: { status: number } };
    expect(bad.init.status).toBe(400);
    const noBase = (await post({ intent: "restore", number: "1" })) as {
      init: { status: number };
    };
    expect(noBase.init.status).toBe(400);
  });
});

describe("history page", () => {
  const renderHistory = (path = "/en/cv-editor/history") => {
    const Stub = createRoutesStub([
      {
        path: "/:lang/cv-editor/history",
        loader: () => runLoader(),
        action: (a) => action(a as never),
        Component: History,
      },
      {
        path: "/:lang/cv-editor/history/:number",
        loader: (a) => versionLoader(a as never),
        Component: VersionView,
      },
    ]);
    render(<Stub initialEntries={[path]} />);
  };

  it("shows an empty state", async () => {
    renderHistory();
    expect(
      await screen.findByText("No versions yet", {}, { timeout: 3000 }),
    ).toBeInTheDocument();
  });

  it("lists versions newest first with labels and completeness", async () => {
    await saveSection(db(), "u1", "education", edu("School A"), 0);
    await saveSection(db(), "u1", "education", edu("School B"), 1);
    await saveSection(db(), "u1", "education", { entries: [], none: false }, 2);
    renderHistory();
    const items = await screen.findAllByText(
      /^Version \d$/,
      {},
      { timeout: 3000 },
    );
    expect(items.map((i) => i.textContent)).toEqual([
      "Version 3",
      "Version 2",
      "Version 1",
    ]);
    expect(screen.getAllByText("Education updated")).toHaveLength(2);
    expect(screen.getByText("Education cleared")).toBeInTheDocument();
    expect(screen.getByText("Current version")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "Restore" })).toHaveLength(2);
  });

  it("restores after confirming", async () => {
    await saveSection(db(), "u1", "education", edu("School A"), 0);
    await saveSection(db(), "u1", "education", edu("School B"), 1);
    renderHistory();
    const user = userEvent.setup();
    await user.click(
      (
        await screen.findAllByRole(
          "button",
          { name: "Restore" },
          { timeout: 3000 },
        )
      )[0],
    );
    await user.click(
      screen.getAllByRole("button", { name: "Restore" }).at(-1)!,
    );
    expect(
      await screen.findByText("Restored from version 1", {}, { timeout: 3000 }),
    ).toBeInTheDocument();
  });

  it("shows one version read-only with Restore", async () => {
    await saveSection(db(), "u1", "education", edu("Old School"), 0);
    await saveSection(db(), "u1", "education", edu("New School"), 1);
    renderHistory("/en/cv-editor/history/1");
    expect(
      await screen.findByText("Old School", {}, { timeout: 3000 }),
    ).toBeInTheDocument();
    expect(screen.queryByText("New School")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Restore" })).toBeInTheDocument();
  });
});
