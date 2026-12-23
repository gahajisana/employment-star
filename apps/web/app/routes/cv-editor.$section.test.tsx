import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRoutesStub, data } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { createDb } from "@employment-star/db";
import type { UserRecord } from "@employment-star/db/schema";
import { getCurrentUser } from "../lib/auth/session.server";
import { getResume, saveSection } from "../resume/resume.server";
import { createTestD1 } from "../test/d1";
import SectionEditor, { action, loader } from "./cv-editor.$section";

const state = vi.hoisted(() => ({ db: null as unknown as D1Database }));

vi.mock("cloudflare:workers", () => ({
  env: {
    get DB() {
      return state.db;
    },
  },
}));
vi.mock("../lib/auth/session.server", () => ({ getCurrentUser: vi.fn() }));

// antd renders slowly when the whole suite runs in parallel.
vi.setConfig({ testTimeout: 30_000 });

const PLAN = "I want to grow into a senior backend engineer role.";

const runLoader = (section: string) =>
  loader({
    request: new Request(`http://localhost/en/cv-editor/${section}`),
    params: { lang: "en", section },
  } as Parameters<typeof loader>[0]);

const runAction = (section: string, fields: Record<string, string>) =>
  action({
    request: new Request(`http://localhost/en/cv-editor/${section}`, {
      method: "POST",
      body: new URLSearchParams(fields),
    }),
    params: { lang: "en", section },
  } as Parameters<typeof action>[0]);

const educationEntry = {
  institution: "Universitas Indonesia",
  degree: "bachelorSDegree",
  major: "Informatika",
  start: "2020-09",
  end: "2024-06",
  gpa: 3.5,
};

function renderSection(section: string) {
  const Stub = createRoutesStub([
    {
      path: "/:lang/cv-editor/:section",
      loader: ({ params }) => runLoader(params.section!),
      action: ({ request, params }) =>
        action({
          request,
          params: { lang: "en", section: params.section },
        } as Parameters<typeof action>[0]),
      Component: SectionEditor,
    },
    { path: "/:lang/cv-editor", Component: () => <p>cv home</p> },
  ]);
  render(<Stub initialEntries={[`/en/cv-editor/${section}`]} />);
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

describe("section editor loader and action", () => {
  it("answers 404 for an unknown section", async () => {
    const thrown = await runLoader("hobbies").catch((e: unknown) => e);
    expect((thrown as Response).status).toBe(404);
  });

  it("saves education against base 0, redirects, and stores version 1", async () => {
    const response = (await runAction("education", {
      intent: "save",
      baseVersion: "0",
      data: JSON.stringify({ entries: [educationEntry], none: false }),
    })) as Response;
    expect(response.status).toBe(302);
    expect(response.headers.get("Location")).toBe("/en/cv-editor/workHistory");
    const { version, content } = await getResume(createDb(state.db), "u1");
    expect(version).toBe(1);
    expect(content.education.entries).toHaveLength(1);
  });

  it("returns 400 with errors for invalid data and for bad JSON", async () => {
    const bad = (await runAction("careerPlan", {
      intent: "save",
      baseVersion: "0",
      data: JSON.stringify({ targetRole: "", text: "" }),
    })) as { init?: { status: number }; data: { errors: { fields: object } } };
    expect(bad.init?.status).toBe(400);
    expect(bad.data.errors.fields).toHaveProperty("targetRole");

    const junk = (await runAction("careerPlan", {
      intent: "save",
      baseVersion: "0",
      data: "{nope",
    })) as { init?: { status: number }; data: { errors: { form: object } } };
    expect(junk.init?.status).toBe(400);
    expect(junk.data.errors.form).toEqual({ key: "somethingWentWrong" });
  });

  it("answers 400 for a JSON body, a missing baseVersion, an unknown intent and a save of null", async () => {
    const json = (await action({
      request: new Request("http://localhost/en/cv-editor/careerPlan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      }),
      params: { lang: "en", section: "careerPlan" },
    } as Parameters<typeof action>[0])) as { init?: { status: number } };
    expect(json.init?.status).toBe(400);

    const valid = JSON.stringify({ targetRole: "Dev", text: PLAN });
    for (const fields of [
      { intent: "save", data: valid },
      { intent: "save", baseVersion: "", data: valid },
      { intent: "save", baseVersion: "-1", data: valid },
      { intent: "wipe", baseVersion: "0", data: valid },
      { baseVersion: "0", data: valid },
      { intent: "save", baseVersion: "0", data: "null" },
    ] as Record<string, string>[]) {
      const r = (await runAction("careerPlan", fields)) as {
        init?: { status: number };
      };
      expect(r.init?.status, JSON.stringify(fields)).toBe(400);
    }
    expect((await getResume(createDb(state.db), "u1")).version).toBe(0);
  });

  it("returns 409 for a stale base", async () => {
    await saveSection(
      createDb(state.db),
      "u1",
      "careerPlan",
      { targetRole: "Dev", text: PLAN },
      0,
    );
    const stale = (await runAction("careerPlan", {
      intent: "save",
      baseVersion: "0",
      data: JSON.stringify({ targetRole: "Lead", text: PLAN }),
    })) as { init?: { status: number }; data: { conflict: boolean } };
    expect(stale.init?.status).toBe(409);
    expect(stale.data.conflict).toBe(true);
  });

  it("clears careerPlan to null", async () => {
    await saveSection(
      createDb(state.db),
      "u1",
      "careerPlan",
      { targetRole: "Dev", text: PLAN },
      0,
    );
    const response = (await runAction("careerPlan", {
      intent: "clear",
      baseVersion: "1",
      data: "ignored",
    })) as Response;
    expect(response.status).toBe(302);
    const { content, version } = await getResume(createDb(state.db), "u1");
    expect(content.careerPlan).toBeNull();
    expect(version).toBe(2);
  });
});

describe("section editor page", () => {
  it("empties the form after Clear section", async () => {
    await runAction("careerPlan", {
      intent: "save",
      baseVersion: "0",
      data: JSON.stringify({ targetRole: "Data Analyst", text: PLAN }),
    });
    renderSection("careerPlan");
    const role = await screen.findByLabelText("Target role");
    expect(role).toHaveValue("Data Analyst");
    await userEvent.click(
      screen.getByRole("button", { name: "Clear section" }),
    );
    await userEvent.click(
      (await screen.findAllByRole("button", { name: "Clear section" })).at(-1)!,
    );
    await waitFor(() =>
      expect(screen.getByLabelText("Target role")).toHaveValue(""),
    );
    expect(screen.getByLabelText("Description")).toHaveValue("");
  });

  it("does not save the form when Enter is pressed in a date field", async () => {
    renderSection("education");
    const start = await screen.findByLabelText("Start date");
    expect(fireEvent.keyDown(start, { key: "Enter" })).toBe(false);
  });

  it("shows the none checkbox for workHistory but not for education", async () => {
    renderSection("workHistory");
    expect(
      await screen.findByLabelText(
        "I don't have any yet",
        {},
        { timeout: 5000 },
      ),
    ).toBeInTheDocument();
  });

  it("has no none checkbox for education", async () => {
    renderSection("education");
    await screen.findByRole("heading", { name: "Education" });
    expect(
      screen.queryByLabelText("I don't have any yet"),
    ).not.toBeInTheDocument();
  });

  it("shows the glossary error text for a touched empty field and disables Save", async () => {
    renderSection("careerPlan");
    const role = await screen.findByLabelText("Target role");
    await userEvent.click(role);
    await userEvent.tab();
    expect(
      await screen.findByText("This field is required"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Save and continue" }),
    ).toBeDisabled();
  });

  it("keeps typed values and shows the conflict message on 409", async () => {
    renderSection("careerPlan");
    await userEvent.type(
      await screen.findByLabelText("Target role"),
      "Backend Engineer",
    );
    await userEvent.click(screen.getByLabelText("Description"));
    await userEvent.paste(PLAN);
    // Another tab saves first.
    await saveSection(
      createDb(state.db),
      "u1",
      "careerPlan",
      { targetRole: "Dev", text: PLAN },
      0,
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Save and continue" }),
    );
    expect(
      await screen.findByText(
        "This CV was changed in another tab. Reload to continue.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Target role")).toHaveValue(
      "Backend Engineer",
    );
    expect(screen.getByLabelText("Description")).toHaveValue(PLAN);
  });

  it("shows errors that only the server produced (object section)", async () => {
    await saveSection(
      createDb(state.db),
      "u1",
      "careerPlan",
      { targetRole: "Dev", text: PLAN },
      0,
    );
    const Stub = createRoutesStub([
      {
        path: "/:lang/cv-editor/:section",
        loader: () => runLoader("careerPlan"),
        action: () =>
          data(
            {
              errors: {
                fields: { targetRole: { key: "somethingWentWrong" } },
                form: { key: "gpa" },
              },
            },
            { status: 400 },
          ),
        Component: SectionEditor,
      },
    ]);
    render(<Stub initialEntries={["/en/cv-editor/careerPlan"]} />);
    await userEvent.click(
      await screen.findByRole("button", { name: "Save and continue" }),
    );
    expect(await screen.findByText("Something went wrong")).toBeInTheDocument();
    expect(screen.getByText("GPA")).toBeInTheDocument();
    // The errors were for the submitted draft: editing clears them.
    await userEvent.type(screen.getByLabelText("Target role"), "x");
    expect(screen.queryByText("Something went wrong")).not.toBeInTheDocument();
    expect(screen.queryByText("GPA")).not.toBeInTheDocument();
  });

  it("shows an entry error that only the server produced (list section)", async () => {
    await saveSection(
      createDb(state.db),
      "u1",
      "education",
      { entries: [educationEntry], none: false },
      0,
    );
    const Stub = createRoutesStub([
      {
        path: "/:lang/cv-editor/:section",
        loader: () => runLoader("education"),
        action: () =>
          data(
            {
              errors: {
                entries: { 0: { institution: { key: "somethingWentWrong" } } },
              },
            },
            { status: 400 },
          ),
        Component: SectionEditor,
      },
    ]);
    render(<Stub initialEntries={["/en/cv-editor/education"]} />);
    await userEvent.click(
      await screen.findByRole("button", { name: "Save and continue" }),
    );
    expect(await screen.findByText("Something went wrong")).toBeInTheDocument();
  });

  it("saves a list entry and goes back to the CV page", async () => {
    await saveSection(
      createDb(state.db),
      "u1",
      "honoursAndAwards",
      { entries: [], none: true },
      0,
    );
    renderSection("honoursAndAwards");
    const none = await screen.findByLabelText(
      "I don't have any yet",
      {},
      { timeout: 5000 },
    );
    expect(none).toBeChecked();
    expect(screen.getByRole("button", { name: "Add another" })).toBeDisabled();
    await userEvent.click(
      screen.getByRole("button", { name: "Save and continue" }),
    );
    expect(
      await screen.findByRole("heading", { name: "Career plan" }),
    ).toBeInTheDocument();
  });
});
