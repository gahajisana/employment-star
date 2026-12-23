import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRoutesStub, type LoaderFunction } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { findClass, inLang } from "../classes/catalog.server";
import { setChapterDone } from "../classes/classes.server";
import { createDb } from "@employment-star/db";
import { createTestD1 } from "../test/d1";
import ClassChapter, {
  action as chapterAction,
  loader as chapterLoader,
} from "./class-chapter";
import { loader as redirectLoader } from "./class-redirect";
import Classes, { loader as listLoader } from "./classes";

const state = vi.hoisted(() => ({
  db: null as unknown as D1Database,
  user: null as { id: string } | null,
}));
vi.mock("cloudflare:workers", () => ({
  env: {
    get DB() {
      return state.db;
    },
  },
}));
vi.mock("../lib/auth/session.server", () => ({
  getCurrentUser: async () => state.user,
}));

const CV = "cv-yang-dibaca-recruiter";

beforeEach(async () => {
  state.db = createTestD1();
  state.user = null;
  await state.db
    .prepare(
      "INSERT INTO users (id, preferred_lang, created_at, updated_at) VALUES ('A', 'en', 1, 1)",
    )
    .run();
});

const signIn = () => {
  state.user = { id: "A" };
};

function renderAt(entry: string) {
  const Stub = createRoutesStub([
    {
      path: "/:lang/classes",
      Component: Classes,
      HydrateFallback: () => null,
      loader: (({ params, ...args }) =>
        listLoader({
          ...args,
          params: { lang: params.lang! },
        })) satisfies LoaderFunction,
    },
    {
      path: "/:lang/classes/:classId/:chapter",
      Component: ClassChapter,
      HydrateFallback: () => null,
      loader: (({ params, ...args }) =>
        chapterLoader({
          ...args,
          params: {
            lang: params.lang!,
            classId: params.classId!,
            chapter: params.chapter!,
          },
        })) satisfies LoaderFunction,
      action: ({ params, ...args }) =>
        chapterAction({
          ...args,
          params: {
            lang: params.lang!,
            classId: params.classId!,
            chapter: params.chapter!,
          },
        } as Parameters<typeof chapterAction>[0]),
    },
  ]);
  render(<Stub initialEntries={[entry]} />);
}

const routeArgs = (
  path: string,
  params: Record<string, string>,
  init?: RequestInit,
) =>
  ({
    request: new Request(`https://example.test${path}`, init),
    params,
    context: {},
    url: new URL(`https://example.test${path}`),
    pattern: path,
  }) as never;

describe("class list", () => {
  it("shows every class with the free-chapters label to guests", async () => {
    renderAt("/en/classes");
    const cards = await screen.findAllByRole("link", { name: /chapters/ });
    expect(cards).toHaveLength(20);
    expect(cards[0]).toHaveTextContent(/^CV/);
    expect(cards[0]).toHaveAttribute("href", `/en/classes/${CV}`);
    expect(within(cards[0]).getByText("8 chapters")).toBeVisible();
    expect(
      within(cards[0]).getByText("Chapters 1 and 2 are free"),
    ).toBeVisible();
  });

  it("filters classes by category and restores all classes", async () => {
    renderAt("/en/classes");
    const allButton = await screen.findByRole("button", { name: "All" });

    for (const category of ["Résumé", "Interview", "Technical", "Workplace"]) {
      const categoryButton = screen.getByRole("button", { name: category });
      await userEvent.click(categoryButton);
      const cards = screen.getAllByRole("link", { name: /chapters/ });
      expect(cards.length).toBeGreaterThan(0);
      for (const card of cards)
        expect(
          within(card).getByText(category, { selector: ".self-start" }),
        ).toBeVisible();
      expect(categoryButton).toHaveAttribute("aria-pressed", "true");
      expect(allButton).toHaveAttribute("aria-pressed", "false");
    }

    await userEvent.click(allButton);
    expect(screen.getAllByRole("link", { name: /chapters/ })).toHaveLength(20);
    expect(allButton).toHaveAttribute("aria-pressed", "true");
  });

  it("shows progress and Continue to a signed-in user", async () => {
    signIn();
    for (const n of [1, 2, 3])
      await setChapterDone(createDb(state.db), "A", "excel-kantor", n, true);
    renderAt("/en/classes");
    const card = (
      await screen.findAllByRole("link", { name: /chapters/ })
    ).find((a) => a.getAttribute("href") === "/en/classes/excel-kantor")!;
    expect(within(card).getByText("3 of 12 chapters done")).toBeVisible();
    expect(within(card).getByRole("meter")).toHaveAttribute(
      "aria-valuenow",
      "3",
    );
    expect(within(card).getByText("Continue")).toBeVisible();
  });
});

describe("class redirect", () => {
  it("opens chapter 1 for guests and the first undone chapter for members", async () => {
    const go = () =>
      redirectLoader(
        routeArgs(`/en/classes/${CV}`, { lang: "en", classId: CV }),
      ) as Promise<Response>;
    expect((await go()).headers.get("Location")).toBe(`/en/classes/${CV}/1`);
    signIn();
    await setChapterDone(createDb(state.db), "A", CV, 1, true);
    await setChapterDone(createDb(state.db), "A", CV, 2, true);
    expect((await go()).headers.get("Location")).toBe(`/en/classes/${CV}/3`);
  });

  it("rejects unsupported languages before redirecting", async () => {
    await expect(
      redirectLoader(
        routeArgs(`/fr/classes/${CV}`, { lang: "fr", classId: CV }),
      ),
    ).rejects.toMatchObject({ init: { status: 404 } });
  });
});

describe("chapter page", () => {
  const cv = inLang(findClass(CV)!, "en");

  it("locks chapter 3 for guests without sending its text", async () => {
    renderAt(`/en/classes/${CV}/3`);
    expect(
      await screen.findByRole("heading", {
        name: "Log in to unlock this chapter",
      }),
    ).toBeVisible();
    expect(document.body.textContent).not.toContain(cv.chapters[2].body);
    const login = screen.getAllByRole("link", { name: "Log in" })[0];
    expect(login).toHaveAttribute(
      "href",
      `/en/login?redirectTo=${encodeURIComponent(`/en/classes/${CV}/3`)}`,
    );
    expect(
      screen.getByRole("link", { name: "Log in to unlock all chapters" }),
    ).toBeVisible();
    expect(screen.getAllByText("Free")).toHaveLength(2);
  });

  it("shows a free chapter's text to guests, without Mark as done", async () => {
    renderAt(`/en/classes/${CV}/1`);
    expect(await screen.findByText(cv.chapters[0].body)).toBeVisible();
    expect(screen.getByTitle(cv.chapters[0].title)).toHaveAttribute(
      "src",
      cv.chapters[0].videoUrl!,
    );
    expect(screen.getByRole("heading", { name: "Key points" })).toBeVisible();
    expect(
      screen.queryByRole("button", { name: "Mark as done" }),
    ).not.toBeInTheDocument();
  });

  it("shows only the text when a chapter has no video", async () => {
    const source = findClass(CV)!.chapters[0];
    const { videoUrl } = source;
    source.videoUrl = null;
    try {
      renderAt(`/en/classes/${CV}/1`);
      expect(await screen.findByText(cv.chapters[0].body)).toBeVisible();
      expect(document.querySelector("iframe")).toBeNull();
      expect(screen.queryByText(/coming soon/i)).toBeNull();
    } finally {
      source.videoUrl = videoUrl;
    }
  });

  it("lets a member mark a chapter done and undo it", async () => {
    signIn();
    renderAt(`/en/classes/${CV}/3`);
    await userEvent.click(
      await screen.findByRole("button", { name: "Mark as done" }),
    );
    expect(await screen.findByRole("button", { name: "Done" })).toBeVisible();
    expect(screen.getByText("1 of 8 chapters done")).toBeVisible();
    await userEvent.click(screen.getByRole("button", { name: "Done" }));
    expect(
      await screen.findByRole("button", { name: "Mark as done" }),
    ).toBeVisible();
    expect(screen.getByRole("link", { name: /Next chapter/ })).toHaveAttribute(
      "href",
      `/en/classes/${CV}/4`,
    );
  });

  it("rejects chapter submissions for unsupported languages", async () => {
    await expect(
      chapterAction(
        routeArgs(
          `/fr/classes/${CV}/3`,
          { lang: "fr", classId: CV, chapter: "3" },
          { method: "POST", body: new URLSearchParams({ intent: "done" }) },
        ),
      ),
    ).rejects.toMatchObject({ init: { status: 404 } });
  });

  it("has no Next chapter on the last chapter", async () => {
    signIn();
    renderAt(`/en/classes/${CV}/8`);
    await screen.findByRole("button", { name: "Mark as done" });
    expect(screen.queryByRole("link", { name: /Next chapter/ })).toBeNull();
  });

  it("404s for unknown classes and bad chapter numbers", async () => {
    const load = (classId: string, chapter: string) =>
      chapterLoader(
        routeArgs(`/en/classes/${classId}/${chapter}`, {
          lang: "en",
          classId,
          chapter,
        }),
      );
    for (const [id, n] of [
      ["nope", "1"],
      [CV, "0"],
      [CV, "9"],
      [CV, "abc"],
      [CV, "1.5"],
    ])
      await expect(load(id, n)).rejects.toMatchObject({
        init: { status: 404 },
      });
  });
});
