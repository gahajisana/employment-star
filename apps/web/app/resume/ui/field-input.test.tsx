import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { createRoutesStub } from "react-router";
import { describe, expect, it } from "vitest";

import { fieldConfig } from "./field-config";
import { FieldInput, type Draft } from "./field-input";

function SkillField() {
  const [draft, setDraft] = useState<Draft>({ name: "" });
  return (
    <FieldInput
      spec={fieldConfig.professionalSkills[0]}
      id="skill"
      draft={draft}
      patch={(p) => setDraft((d) => ({ ...d, ...p }))}
      touch={() => {}}
    />
  );
}

function InstitutionField() {
  const [draft, setDraft] = useState<Draft>({ institution: "" });
  return (
    <FieldInput
      spec={fieldConfig.education[0]}
      id="institution"
      draft={draft}
      patch={(p) => setDraft((d) => ({ ...d, ...p }))}
      touch={() => {}}
    />
  );
}

describe("FieldInput skill suggestions", () => {
  it("suggests dictionary skills and keeps free text", async () => {
    const Stub = createRoutesStub([
      { path: "/:lang/x", Component: SkillField },
    ]);
    render(<Stub initialEntries={["/en/x"]} />);
    const input = await screen.findByLabelText("Skill");
    fireEvent.change(input, { target: { value: "pyt" } });
    expect((await screen.findAllByText("Python")).length).toBeGreaterThan(0);
    expect(screen.getAllByText("PyTorch").length).toBeGreaterThan(0);
    expect(screen.queryByText("SQL")).toBeNull(); // filtered out
    fireEvent.change(input, { target: { value: "Figma" } });
    expect(input).toHaveValue("Figma");
  });
});

describe("FieldInput institution suggestions", () => {
  it("filters institutions and keeps custom text", async () => {
    const Stub = createRoutesStub([
      { path: "/:lang/x", Component: InstitutionField },
    ]);
    render(<Stub initialEntries={["/en/x"]} />);
    const input = await screen.findByLabelText("Institution");
    fireEvent.change(input, { target: { value: "Universitas Indo" } });
    expect(
      (await screen.findAllByText("Universitas Indonesia")).length,
    ).toBeGreaterThan(0);
    expect(screen.queryByText("Institut Teknologi Bandung")).toBeNull();
    fireEvent.change(input, { target: { value: "My Custom School" } });
    expect(input).toHaveValue("My Custom School");
  });
});
