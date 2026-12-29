import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { eq } from "drizzle-orm";
import { createRoutesStub, RouterContextProvider } from "react-router";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { unreadCounts } from "../applications/messages.server";
import { createDb } from "@employment-star/db";
import {
  applications,
  messages,
  users,
  type UserRecord,
} from "@employment-star/db/schema";
import { getCurrentUser } from "../lib/auth/session.server";
import { createTestJobCatalog } from "../test/jobs";
import { loader as applicationRedirect } from "./applications-redirect";
import LangLayout, {
  loader as layoutLoader,
  shouldRevalidate,
} from "./lang-layout";
import { loader as messageRedirect } from "./message-redirect";
import Messages, { action, loader } from "./messages";

const state = vi.hoisted(() => ({ db: null as unknown as D1Database }));
vi.mock("cloudflare:workers", () => ({
  env: {
    get DB() {
      return state.db;
    },
  },
}));
vi.mock("../lib/auth/session.server", () => ({ getCurrentUser: vi.fn() }));

const owner = "student";
const other = "other-student";
const db = () => createDb(state.db);
const date = (day: number) => new Date(Date.UTC(2026, 10, day));

beforeEach(async () => {
  state.db = await createTestJobCatalog();
  await db()
    .insert(users)
    .values([
      { id: owner, createdAt: date(1), updatedAt: date(1) },
      { id: other, createdAt: date(1), updatedAt: date(1) },
    ]);
  vi.mocked(getCurrentUser).mockResolvedValue({
    id: owner,
    email: "student@example.com",
  } as UserRecord);
  await db()
    .insert(applications)
    .values([
      {
        id: "app-invited",
        userId: owner,
        jobId: "JOB-001",
        status: "interview_invited",
        createdAt: date(2),
        updatedAt: date(4),
      },
      {
        id: "app-pending",
        userId: owner,
        jobId: "JOB-003",
        status: "pending",
        createdAt: date(3),
        updatedAt: date(3),
      },
      {
        id: "app-other",
        userId: other,
        jobId: "JOB-004",
        status: "delivered",
        createdAt: date(2),
        updatedAt: date(2),
      },
    ]);
  await db()
    .insert(messages)
    .values([
      {
        id: "delivered",
        userId: owner,
        applicationId: "app-invited",
        type: "application_progress",
        title: "applicationStatusUpdate",
        body: "yourApplicationToJobIsNowStatus",
        payload: JSON.stringify({
          job: "Analis Data Junior",
          status: "delivered",
        }),
        createdAt: date(2),
      },
      {
        id: "invited",
        userId: owner,
        applicationId: "app-invited",
        type: "application_progress",
        title: "applicationStatusUpdate",
        body: "yourApplicationToJobIsNowStatus",
        payload: { status: "interview_invited" },
        createdAt: date(4),
      },
      {
        id: "interview",
        userId: owner,
        applicationId: "app-invited",
        type: "interview",
        title: "interviewInvitation",
        body: "youAreInvitedToAnInterview",
        payload: {
          time: "Friday, 10:00 WIB",
          format: "Online",
          link: "https://example.com/interview",
        },
        createdAt: date(5),
      },
      {
        id: "system",
        userId: owner,
        type: "system",
        title: "systemMessages",
        body: "welcomeBack",
        createdAt: date(4),
      },
      {
        id: "private-system",
        userId: other,
        type: "system",
        title: "systemMessages",
        body: "welcomeBack",
        createdAt: date(4),
      },
    ]);
});

function renderInbox(entry = "/en/messages") {
  const Stub = createRoutesStub([
    {
      id: "routes/lang-layout",
      path: "/:lang",
      HydrateFallback: () => null,
      loader: ({ params, ...args }) =>
        layoutLoader({ ...args, params: { lang: params.lang! } }),
      shouldRevalidate,
      Component: LangLayout,
      children: [
        {
          path: "messages",
          loader: ({ params, ...args }) =>
            loader({ ...args, params: { lang: params.lang! } }),
          action: ({ params, ...args }) =>
            action({ ...args, params: { lang: params.lang! } }),
          Component: Messages,
        },
      ],
    },
  ]);
  render(<Stub initialEntries={[entry]} />);
}

function loaderArgs(path: string, lang = "en") {
  const url = new URL(path, "https://example.com");
  return {
    url,
    request: new Request(`${url.origin}${url.pathname}.data${url.search}`),
    params: { lang },
    context: new RouterContextProvider(),
    pattern: "/:lang/messages",
  };
}

describe("the merged inbox", () => {
  it("shows one row per application and marks only the explicitly opened item as read", async () => {
    renderInbox();
    const list = await screen.findByRole("list", {
      name: "Application progress",
    });
    const rows = within(list).getAllByRole("link");
    expect(rows).toHaveLength(2);
    expect(rows[0]).toHaveTextContent("Junior Data Analyst");
    expect(rows[0]).toHaveTextContent("Unread");
    expect(rows[1]).toHaveTextContent("Pending confirmation");
    const header = within(screen.getByRole("banner"));
    expect(
      header.getByRole("link", { name: "Messages, 3 Unread" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Application history" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "https://example.com/interview" }),
    ).toBeInTheDocument();
    expect(await unreadCounts(db(), owner)).toEqual({
      application_progress: 1,
      interview: 1,
      system: 1,
    });

    await userEvent.click(rows[0]);
    await header.findByRole("link", { name: "Messages, 2 Unread" });
    expect(rows[0]).not.toHaveTextContent("Unread");
    expect(
      screen.getByRole("link", { name: "Application progress" }),
    ).toHaveAttribute("aria-current", "page");

    await userEvent.click(
      screen.getByRole("link", { name: "Interviews, 1 Unread" }),
    );
    const invitations = await screen.findByRole("list", { name: "Interviews" });
    expect(await unreadCounts(db(), owner)).toEqual({
      application_progress: 0,
      interview: 1,
      system: 1,
    });
    await userEvent.click(
      within(invitations).getByRole("link", { name: /Junior Data Analyst/ }),
    );
    await header.findByRole("link", { name: "Messages, 1 Unread" });
    expect(await unreadCounts(db(), owner)).toEqual({
      application_progress: 0,
      interview: 0,
      system: 1,
    });
  });

  it("shows the employer's reason and the interview format in the page language", async () => {
    await db()
      .update(messages)
      .set({ payload: { format: "onSite", details: "Jl. Contoh 1" } })
      .where(eq(messages.id, "interview"));
    await db()
      .insert(messages)
      .values({
        id: "rejected",
        userId: owner,
        applicationId: "app-invited",
        type: "application_progress",
        title: "applicationStatusUpdate",
        body: "yourApplicationToJobIsNowStatus",
        payload: { status: "not_suitable", reason: "Terima kasih, Ana" },
        createdAt: date(6),
      });
    renderInbox("/id/messages?message=rejected");
    expect(await screen.findByText("Terima kasih, Ana")).toBeInTheDocument();
    expect(screen.getByText("Tatap muka")).toBeInTheDocument();
  });

  it("keeps the filter and selection on language switch, and marks all tabs from a filtered list", async () => {
    await db()
      .insert(messages)
      .values(
        Array.from({ length: 21 }, (_, index) => ({
          id: `system-${index}`,
          userId: owner,
          type: "system" as const,
          title: "systemMessages",
          body: "welcomeBack",
          createdAt: date(1),
        })),
      );
    renderInbox();
    await userEvent.click(
      await screen.findByRole("combobox", { name: "Status" }),
    );
    await userEvent.click(
      await screen.findByRole("option", { name: "Pending confirmation" }),
    );
    const list = screen.getByRole("list", { name: "Application progress" });
    const savedApplication = await within(list).findByRole("link", {
      name: /Pending confirmation/,
    });
    await waitFor(() =>
      expect(within(list).getAllByRole("link")).toHaveLength(1),
    );
    await userEvent.click(savedApplication);
    expect(
      await screen.findByRole("link", { name: /Back to messages/ }),
    ).toHaveAttribute(
      "href",
      "/en/messages?status=pending#inbox-item-app-pending",
    );
    expect(screen.getByText("Application sent")).toBeInTheDocument();

    await userEvent.click(
      screen.getByRole("link", { name: "Bahasa Indonesia" }),
    );
    expect(
      await screen.findByRole("heading", { name: "Pesan" }),
    ).toBeInTheDocument();
    const back = screen.getByRole("link", { name: /Kembali ke Pesan/ });
    expect(back).toHaveAttribute(
      "href",
      "/id/messages?status=pending#inbox-item-app-pending",
    );
    await userEvent.click(screen.getByRole("button", { name: /Tandai semua/ }));

    await waitFor(async () =>
      expect(await unreadCounts(db(), owner)).toEqual({
        application_progress: 0,
        interview: 0,
        system: 0,
      }),
    );
    expect(await unreadCounts(db(), other)).toEqual({
      application_progress: 0,
      interview: 0,
      system: 1,
    });
    await userEvent.click(back);
    await waitFor(() => expect(back).not.toBeInTheDocument());
    expect(
      screen.getByRole("combobox", { name: "Status" }).closest(".ant-select"),
    ).toHaveTextContent("Menunggu konfirmasi");
  });

  it("keeps a newer progress update unread if it arrives after a trace was loaded", async () => {
    const args = loaderArgs("/en/messages?application=app-invited");
    const { opened } = (await loader(args)).data;
    if (!opened)
      throw new Error(
        "Expected opening the application to mark its progress updates read",
      );
    await db()
      .insert(messages)
      .values({
        id: "late-progress",
        userId: owner,
        applicationId: "app-invited",
        type: "application_progress",
        title: "applicationStatusUpdate",
        body: "yourApplicationToJobIsNowStatus",
        createdAt: date(6),
      });
    await action({
      ...args,
      request: new Request(args.url, {
        method: "POST",
        body: new URLSearchParams(opened),
      }),
    });
    const updated = (await loader(args)).data;
    expect(
      updated.timeline
        .filter(
          ({ type, readAt }) => type === "application_progress" && !readAt,
        )
        .map(({ id }) => id),
    ).toEqual(["late-progress"]);
    expect(updated.applications[0].unread).toBe(true);
  });

  it("preserves old bookmarks and rejects attempts to select another student's data", async () => {
    const old = await applicationRedirect(
      loaderArgs("/id/applications?status=pending&cursor=1_app", "id"),
    );
    expect(old.headers.get("Location")).toBe("/id/messages?status=pending");
    const messageArgs = loaderArgs("/en/messages/delivered");
    const oldMessage = await messageRedirect({
      ...messageArgs,
      params: { lang: "en", messageId: "delivered" },
    });
    expect(oldMessage.headers.get("Location")).toBe(
      "/en/messages?message=delivered",
    );
    const detail = await loader(loaderArgs("/en/messages?message=delivered"));
    expect(detail.data).toMatchObject({
      application: { id: "app-invited" },
      message: { id: "delivered", readAt: null },
    });

    for (const query of [
      "application=app-other",
      "tab=system&message=private-system",
    ]) {
      const unavailable = await loader(loaderArgs(`/en/messages?${query}`));
      expect(unavailable.init?.status).toBe(404);
      expect(unavailable.data).toMatchObject({
        application: null,
        message: null,
        timeline: [],
      });
    }
    await expect(
      messageRedirect({
        ...messageArgs,
        params: { lang: "en", messageId: "private-system" },
      }),
    ).rejects.toMatchObject({ init: { status: 404 } });

    vi.mocked(getCurrentUser).mockResolvedValue(null);
    const path = "/id/messages?tab=interview&message=interview";
    const login = await loader(loaderArgs(path, "id")).catch(
      (error: unknown) => error,
    );
    expect(login).toBeInstanceOf(Response);
    expect((login as Response).headers.get("Location")).toBe(
      `/id/login?redirectTo=${encodeURIComponent(path)}`,
    );
  });
});
