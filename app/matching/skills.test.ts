import { describe, expect, it } from "vitest";

import { canonicalSkill, extractSkills } from "./skills";

describe("canonicalSkill", () => {
  it("maps aliases and case to the dictionary name", () => {
    expect(canonicalSkill(" JS ")).toBe("javascript");
    expect(canonicalSkill("Analisis Data")).toBe("data analysis");
    expect(canonicalSkill("Figma  Pro")).toBe("figma pro");
  });
});

describe("extractSkills", () => {
  it("reads dictionary skills and skips degree clauses", () => {
    expect(
      extractSkills(
        "Bachelor's degree in Communication; familiar with Java, Go, or Spring Boot.",
      ),
    ).toEqual(["Java", "Go", "Spring Boot"]);
    expect(extractSkills("Fluent in English (SIM A required)")).toEqual([
      "SIM A",
      "English",
    ]);
    expect(extractSkills("willing to travel")).toEqual([]);
  });

  it("keeps skills after 'with' in a degree clause", () => {
    expect(
      extractSkills(
        "Bachelor's degree in Communication with strong leadership skills.",
      ),
    ).toEqual(["Leadership"]);
  });

  it("drops a skill found inside a longer one", () => {
    expect(extractSkills("Kotlin, Swift, or React Native")).toEqual([
      "React Native",
      "Kotlin",
      "Swift",
    ]);
  });
});
