import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { createRoutesStub } from "react-router";
import { expect, it, vi } from "vitest";

import JobApply from "./job-apply";

vi.mock("cloudflare:workers", () => ({ env: {} }));

it("counts the message as you type and sends it once", async () => {
  let finish = () => {};
  const action = vi.fn(
    () =>
      new Promise((resolve) => {
        finish = () =>
          resolve({ ok: true, applicationId: "app-1", created: true });
      }),
  );
  const Stub = createRoutesStub([
    {
      path: "/:lang/jobs/:jobId/apply",
      loader: () => ({
        lang: "en",
        demo: false,
        job: { id: "JOB-001", title: "Analis", titleEn: null, status: null },
        state: {
          jobOpen: true,
          existing: null,
          percent: 80,
          missing: [],
          canApply: true,
        },
      }),
      action,
      Component: JobApply,
    },
  ]);
  render(<Stub initialEntries={["/en/jobs/JOB-001/apply"]} />);

  await userEvent.type(await screen.findByRole("textbox"), "Hello");
  expect(screen.getByText("5/500")).toBeVisible();

  const submit = screen.getByRole("button", { name: "Submit application" });
  await userEvent.click(submit);
  expect(submit).toBeDisabled();
  await userEvent.click(submit);
  expect(action).toHaveBeenCalledTimes(1);
  finish();
  expect(await screen.findByRole("link", { name: /View job/ })).toBeVisible();
});
