import { render, screen } from "@testing-library/react";
import { createRoutesStub } from "react-router";
import { describe, expect, it } from "vitest";

import { CompletenessBar } from "./completeness-bar";

describe("CompletenessBar", () => {
  it("links each gap to where it is filled in, and the CV editor", async () => {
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
      await screen.findByRole("link", { name: /^Job intention/ }),
    ).toHaveAttribute("href", "/en/profile#jobIntention");
    expect(screen.getByRole("link", { name: /^Education/ })).toHaveAttribute(
      "href",
      "/en/cv-editor/education",
    );
    expect(
      screen.getByRole("link", { name: "Complete your résumé" }),
    ).toHaveAttribute("href", "/en/cv-editor");
  });
});
