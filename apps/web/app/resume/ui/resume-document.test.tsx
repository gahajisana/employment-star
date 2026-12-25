import { render, screen } from "@testing-library/react";
import { createRoutesStub } from "react-router";
import { describe, expect, it } from "vitest";

import { EMPTY_RESUME, type ResumeContent } from "../types";
import { ResumeDocument } from "./resume-document";

const content: ResumeContent = {
  ...EMPTY_RESUME,
  basicInformation: {
    fullName: "Dewi Lestari",
    whatsapp: "+628123456789",
    province: "DKI Jakarta",
    city: "Jakarta Selatan",
    linkedinUrl: "https://linkedin.com/in/dewi",
  },
  education: {
    entries: [
      {
        institution: "Universitas Indonesia",
        degree: "bachelorSDegree",
        major: "Informatika",
        start: "2020-09",
        end: null,
        gpa: 3.5,
      },
    ],
    none: false,
  },
  workHistory: { entries: [], none: true },
  professionalSkills: {
    entries: [{ name: "TypeScript", level: "advanced" }],
    none: false,
  },
};

function renderDoc(lang: string, value = content) {
  const Stub = createRoutesStub([
    {
      path: "/:lang/x",
      Component: () => (
        <ResumeDocument content={value} email="dewi@example.com" />
      ),
    },
  ]);
  render(<Stub initialEntries={[`/${lang}/x`]} />);
}

describe("ResumeDocument", () => {
  it("renders education with the degree label and Present", async () => {
    renderDoc("en");
    expect(
      await screen.findByText("Universitas Indonesia"),
    ).toBeInTheDocument();
    expect(screen.getByText(/Bachelor/)).toBeInTheDocument();
    expect(screen.getByText(/Sep.* 2020/)).toHaveTextContent("Present");
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(
      "Dewi Lestari",
    );
    // Print CSS hides every <header>; the name must not sit in one.
    expect(
      screen.getByRole("heading", { level: 1 }).closest("header"),
    ).toBeNull();
    expect(screen.getByText("TypeScript")).toBeInTheDocument();
  });

  it("links only http(s) URLs and survives malformed months", async () => {
    renderDoc("en", {
      ...content,
      basicInformation: {
        ...content.basicInformation!,
        linkedinUrl: "javascript:alert(1)",
      },
      projectExperience: {
        entries: [
          {
            name: "Site",
            role: "Dev",
            start: "garbage",
            end: null,
            description: "",
            link: "https://example.com/x",
          },
        ],
        none: false,
      },
    });
    expect(await screen.findByText("javascript:alert(1)")).not.toHaveAttribute(
      "href",
    );
    expect(screen.getByText("https://example.com/x")).toHaveAttribute(
      "href",
      "https://example.com/x",
    );
    expect(screen.getByText(/garbage/)).toBeInTheDocument();
  });

  it("shows a certificate's expiry only when it has one", async () => {
    const cert = { issuer: "Amazon", issueDate: "2025-01" };
    renderDoc("en", {
      ...content,
      certificates: {
        entries: [
          { ...cert, name: "Old" },
          { ...cert, name: "Timed", expiryDate: "2028-01" },
        ],
        none: false,
      },
    });
    const dates = async (name: string) =>
      (await screen.findByText(name)).nextElementSibling;
    expect((await dates("Old"))?.textContent).toBe("Jan 2025");
    expect((await dates("Timed"))?.textContent).toBe("Jan 2025 – Jan 2028");
  });

  it("omits a section marked none", async () => {
    renderDoc("en");
    await screen.findByText("Universitas Indonesia");
    expect(
      screen.queryByRole("heading", { name: "Work history" }),
    ).not.toBeInTheDocument();
  });

  it("uses Indonesian labels", async () => {
    renderDoc("id");
    expect(await screen.findByText(/Sekarang/)).toBeInTheDocument();
    expect(screen.getByText(/Sarjana/)).toBeInTheDocument();
  });
});
