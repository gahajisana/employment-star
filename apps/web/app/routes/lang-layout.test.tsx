import { render, screen } from "@testing-library/react";
import { createRoutesStub, data } from "react-router";
import { expect, it, vi } from "vitest";

import LangLayout, { ErrorBoundary } from "./lang-layout";

vi.mock("cloudflare:workers", () => ({ env: {} }));

it("keeps the header and the language when a page is missing", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  const Stub = createRoutesStub([
    {
      id: "routes/lang-layout",
      path: "/:lang",
      loader: () => ({ email: "a@example.com", unread: null, unreadTotal: 0 }),
      Component: LangLayout,
      // The stub types error boundaries without the route's own props.
      ErrorBoundary: ErrorBoundary as never,
      children: [
        {
          path: "classes/:classId",
          loader: () => {
            throw data(null, { status: 404 });
          },
          Component: () => null,
        },
      ],
    },
  ]);
  render(<Stub initialEntries={["/id/classes/nope"]} />);

  expect(
    await screen.findByRole("heading", { name: "Halaman tidak ditemukan" }),
  ).toBeVisible();
  expect(
    screen.getByRole("link", { name: "Kembali ke beranda" }),
  ).toHaveAttribute("href", "/id");
  // Signed-in menu: the session survives the error.
  expect(screen.getAllByRole("link", { name: "Pesan" })[0]).toBeVisible();
});
