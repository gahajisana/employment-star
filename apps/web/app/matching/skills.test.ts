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
    ).toEqual([["Java", "Go", "Spring Boot"]]);
    expect(extractSkills("Fluent in English (SIM A required)")).toEqual([
      ["English"],
      ["SIM A"],
    ]);
    expect(extractSkills("willing to travel")).toEqual([]);
  });

  it("keeps skills after 'with' in a degree clause", () => {
    expect(
      extractSkills(
        "Bachelor's degree in Communication with strong leadership skills.",
      ),
    ).toEqual([["Leadership"]]);
  });

  it("tells building and battery management systems apart", () => {
    expect(extractSkills("experienced in HVAC and BMS controls")).toEqual([
      ["HVAC"],
      ["Building Management System"],
    ]);
    expect(extractSkills("familiar with CAN bus and BMS testing")).toEqual([
      ["CAN Bus"],
      ["Battery Management System"],
    ]);
  });

  it("drops a skill found inside a longer one", () => {
    expect(extractSkills("Kotlin, Swift, or React Native")).toEqual([
      ["Kotlin", "Swift", "React Native"],
    ]);
  });

  it("groups skills of which one is enough", () => {
    expect(
      extractSkills(
        "experienced with React, JavaScript/TypeScript, and CSS frameworks",
      ),
    ).toEqual([["React"], ["JavaScript", "TypeScript"], ["CSS"]]);
    expect(
      extractSkills("React/Next.js, Node.js or Go, and cloud media delivery"),
    ).toEqual([
      ["React", "Next.js"],
      ["Node.js", "Go"],
    ]);
    expect(extractSkills("menguasai SQL, Python, dan Excel")).toEqual([
      ["SQL"],
      ["Python"],
      ["Excel"],
    ]);
    // the last item of the "or" list is not a known skill
    expect(extractSkills("JavaScript, Kotlin, Python, or Cloud")).toEqual([
      ["JavaScript", "Kotlin", "Python"],
    ]);
  });

  it("finds every named tool", () => {
    expect(
      extractSkills(
        "proficient in React, Next.js, TypeScript, and Core Web Vitals",
      ),
    ).toEqual([["React"], ["Next.js"], ["TypeScript"], ["Core Web Vitals"]]);
  });
});
