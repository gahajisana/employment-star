import { render, screen } from "@testing-library/react";
import { createRoutesStub } from "react-router";
import { describe, expect, it } from "vitest";

import { CompletenessBar } from "./completeness-bar";

describe("CompletenessBar", () => {
  it("links the missing job intention to the profile page", async () => {
    const Stub = createRoutesStub([
      {
        path: "/:lang/x",
        Component: () => (
          <CompletenessBar
            percent={20}
            missing={["education", "jobIntention"]}
          />
        ),
      },
    ]);
    render(<Stub initialEntries={["/en/x"]} />);
    expect(
      await screen.findByRole("link", { name: "Job intention" }),
    ).toHaveAttribute("href", "/en/profile");
    expect(screen.queryByRole("link", { name: "Education" })).toBeNull();
  });
});
