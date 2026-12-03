// Object sections made of free text: selfEvaluation and careerPlan.
import { pick, text, type FieldErrors } from "./fields";
import type { SectionErrors } from "./list";

type Out<T> = { ok: true; value: T } | { ok: false; errors: SectionErrors };

function fromFields<T>(fields: FieldErrors, value: T): Out<T> {
  return Object.keys(fields).length
    ? { ok: false, errors: { fields } }
    : { ok: true, value };
}

const asObject = (input: unknown) =>
  (typeof input === "object" && input ? input : {}) as Record<string, unknown>;

export function validateSelfEvaluation(input: unknown) {
  const f: FieldErrors = {};
  const t = pick(f, "text", text(asObject(input).text, 20, 1000));
  return fromFields(f, { text: t as string });
}

export function validateCareerPlan(input: unknown) {
  const raw = asObject(input);
  const f: FieldErrors = {};
  const targetRole = pick(f, "targetRole", text(raw.targetRole, 2, 60));
  const t = pick(f, "text", text(raw.text, 20, 1000));
  return fromFields(f, { targetRole: targetRole as string, text: t as string });
}
