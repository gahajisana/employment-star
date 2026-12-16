// Per-section field lists for the CV editor, mirroring the entry validators.
import { INSTITUTIONS } from "../../data/institutions";
import type { MessageKey } from "../../i18n";
import { SKILLS } from "../../matching/skills";
import {
  DEGREES,
  LANGUAGE_LEVELS,
  SKILL_LEVELS,
  type SectionId,
} from "../types";

export type FieldSpec = {
  name: string;
  labelKey: MessageKey;
  /** "region" is the province + city Cascader (basicInformation only). */
  kind: "text" | "textarea" | "month" | "select" | "number" | "url" | "region";
  /** Glossary keys; the option label is `t(key)`. */
  options?: readonly MessageKey[];
  required: boolean;
  max?: number;
  /** Month fields only: label of the checkbox that stores `null` ("Present"). */
  presentKey?: MessageKey;
  /** Text fields only: suggested values; free text stays allowed. */
  suggestions?: readonly string[];
};

const start: FieldSpec = {
  name: "start",
  labelKey: "startDate",
  kind: "month",
  required: true,
};
const end = (presentKey: MessageKey): FieldSpec => ({
  name: "end",
  labelKey: "endDate",
  kind: "month",
  required: false,
  presentKey,
});
const description: FieldSpec = {
  name: "description",
  labelKey: "description",
  kind: "textarea",
  required: false,
  max: 1000,
};

const experience: FieldSpec[] = [
  {
    name: "company",
    labelKey: "company",
    kind: "text",
    required: true,
    max: 100,
  },
  {
    name: "position",
    labelKey: "position",
    kind: "text",
    required: true,
    max: 60,
  },
  start,
  end("iCurrentlyWorkHere"),
  description,
];

/** Empty form state for one entry (or the whole object) of a section. */
export const blankDraft = (section: SectionId): Record<string, unknown> =>
  Object.fromEntries(
    fieldConfig[section].flatMap((s) =>
      s.kind === "region"
        ? [
            ["province", ""],
            ["city", ""],
          ]
        : [[s.name, ""]],
    ),
  );

export const fieldConfig: Record<SectionId, FieldSpec[]> = {
  basicInformation: [
    {
      name: "fullName",
      labelKey: "fullName",
      kind: "text",
      required: true,
      max: 50,
    },
    {
      name: "whatsapp",
      labelKey: "whatsappNumber",
      kind: "text",
      required: true,
    },
    { name: "city", labelKey: "location", kind: "region", required: true },
    {
      name: "linkedinUrl",
      labelKey: "linkedinUrl",
      kind: "url",
      required: false,
      max: 200,
    },
  ],
  education: [
    {
      name: "institution",
      labelKey: "institution",
      kind: "text",
      required: true,
      max: 100,
      suggestions: INSTITUTIONS,
    },
    {
      name: "degree",
      labelKey: "degree",
      kind: "select",
      options: DEGREES,
      required: true,
    },
    {
      name: "major",
      labelKey: "major",
      kind: "text",
      required: true,
      max: 100,
    },
    start,
    end("present"),
    { name: "gpa", labelKey: "gpa", kind: "number", required: false },
  ],
  workHistory: experience,
  internshipExperience: experience,
  projectExperience: [
    {
      name: "name",
      labelKey: "projectName",
      kind: "text",
      required: true,
      max: 100,
    },
    {
      name: "role",
      labelKey: "yourRole",
      kind: "text",
      required: true,
      max: 60,
    },
    start,
    end("present"),
    description,
    {
      name: "link",
      labelKey: "projectLink",
      kind: "url",
      required: false,
      max: 200,
    },
  ],
  professionalSkills: [
    {
      name: "name",
      labelKey: "skill",
      kind: "text",
      required: true,
      max: 40,
      // Same names the matcher reads from job requirements.
      suggestions: SKILLS.map((s) => s.name),
    },
    {
      name: "level",
      labelKey: "level",
      kind: "select",
      options: SKILL_LEVELS,
      required: true,
    },
  ],
  languageProficiency: [
    {
      name: "language",
      labelKey: "language",
      kind: "text",
      required: true,
      max: 40,
    },
    {
      name: "level",
      labelKey: "level",
      kind: "select",
      options: LANGUAGE_LEVELS,
      required: true,
    },
  ],
  certificates: [
    {
      name: "name",
      labelKey: "certificateName",
      kind: "text",
      required: true,
      max: 100,
    },
    {
      name: "issuer",
      labelKey: "issuingOrganisation",
      kind: "text",
      required: true,
      max: 100,
    },
    { name: "issueDate", labelKey: "issueDate", kind: "month", required: true },
    {
      name: "expiryDate",
      labelKey: "validUntilOptional",
      kind: "month",
      required: false,
    },
  ],
  selfEvaluation: [
    {
      name: "text",
      labelKey: "selfEvaluation",
      kind: "textarea",
      required: true,
      max: 1000,
    },
  ],
  honoursAndAwards: [
    {
      name: "title",
      labelKey: "title",
      kind: "text",
      required: true,
      max: 100,
    },
    {
      name: "issuer",
      labelKey: "issuingOrganisation",
      kind: "text",
      required: true,
      max: 100,
    },
    { name: "date", labelKey: "date", kind: "month", required: true },
  ],
  careerPlan: [
    {
      name: "targetRole",
      labelKey: "targetRole",
      kind: "text",
      required: true,
      max: 60,
    },
    {
      name: "text",
      labelKey: "description",
      kind: "textarea",
      required: true,
      max: 1000,
    },
  ],
};
