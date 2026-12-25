import { render, screen } from "@testing-library/react";
import { createRoutesStub } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { UserRecord } from "@employment-star/db/schema";
import { getCurrentUser } from "../lib/auth/session.server";
import { createTestD1 } from "../test/d1";
import CvPreview, { loader } from "./cv-editor.preview";

const state = vi.hoisted(() => ({ db: null as unknown as D1Database }));

vi.mock("cloudflare:workers", () => ({
  env: {
    get DB() {
      return state.db;
    },
  },
}));
vi.mock("../lib/auth/session.server", () => ({ getCurrentUser: vi.fn() }));

const runLoader = () =>
  loader({
    request: new Request("http://localhost/en/cv-editor/preview"),
    params: { lang: "en" },
  } as Parameters<typeof loader>[0]);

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

describe("CV preview", () => {
  it("sends a guest to login", async () => {
    vi.mocked(getCurrentUser).mockResolvedValue(null);
    const response = await runLoader().catch((thrown: unknown) => thrown);
    expect((response as Response).status).toBe(302);
  });

  it("shows the email as name fallback and print controls", async () => {
    const Stub = createRoutesStub([
      {
        path: "/:lang/cv-editor/preview",
        loader: runLoader,
        Component: CvPreview,
      },
    ]);
    render(<Stub initialEntries={["/en/cv-editor/preview"]} />);
    expect(await screen.findByRole("heading", { level: 1 })).toHaveTextContent(
      "dewi@example.com",
    );
    expect(
      screen.getByRole("button", { name: "Print or save as PDF" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to CV" })).toHaveAttribute(
      "href",
      "/en/cv-editor",
    );
  });
});
