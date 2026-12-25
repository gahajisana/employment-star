// Editor for the single-object sections: basicInformation, selfEvaluation, careerPlan.
import { Button, Popconfirm } from "antd";
import { useState } from "react";
import { Form, useSubmit } from "react-router";

import { useT } from "../../i18n";
import { validateSection, type SectionErrors } from "../sections";
import { blankDraft, fieldConfig } from "./field-config";
import { FieldInput, type Draft, type EditorProps } from "./field-input";

export function ObjectSectionEditor({
  section,
  value,
  baseVersion,
  serverErrors: serverErrorsIn,
  conflict,
}: EditorProps & { value: object | null }) {
  const t = useT();
  const submit = useSubmit();
  const [draft, setDraft] = useState<Draft>(() => ({
    ...blankDraft(section),
    ...value,
  }));
  const [touched, setTouched] = useState<Set<string>>(new Set());
  // Server errors describe the submitted draft; hide them once it changes.
  const [staleErrors, setStaleErrors] = useState<typeof serverErrorsIn>();
  const serverErrors =
    serverErrorsIn === staleErrors ? undefined : serverErrorsIn;
  const edited = () => setStaleErrors(serverErrorsIn);
  const check = validateSection(section, draft);
  const errors: SectionErrors = check.ok ? {} : check.errors;
  const revealAll = !!serverErrorsIn;

  return (
    <Form method="post" className="flex flex-col gap-6">
      <input type="hidden" name="intent" value="save" />
      <input type="hidden" name="baseVersion" value={baseVersion} />
      <input type="hidden" name="data" value={JSON.stringify(draft)} />
      {fieldConfig[section].map((spec) => {
        const error =
          touched.has(spec.name) || revealAll
            ? spec.kind === "region"
              ? (errors.fields?.province ??
                errors.fields?.city ??
                serverErrors?.fields?.province ??
                serverErrors?.fields?.city)
              : (errors.fields?.[spec.name] ??
                serverErrors?.fields?.[spec.name])
            : undefined;
        return (
          <FieldInput
            key={spec.name}
            spec={spec}
            id={`${section}-${spec.name}`}
            draft={draft}
            patch={(p) => {
              edited();
              setDraft((d) => ({ ...d, ...p }));
            }}
            touch={() => setTouched((s) => new Set(s).add(spec.name))}
            error={error}
          />
        );
      })}
      {serverErrors?.form && (
        <span className="text-[13px] text-[#B42318]">
          {t(serverErrors.form.key, serverErrors.form.vars)}
        </span>
      )}
      <div className="flex flex-row-reverse flex-wrap items-center justify-between gap-3 pt-2">
        <Button
          type="primary"
          htmlType="submit"
          disabled={!check.ok || conflict}
        >
          {t("saveAndContinue")} <span aria-hidden>→</span>
        </Button>
        <Popconfirm
          title={t("clearSection")}
          okText={t("clearSection")}
          cancelText={t("cancel")}
          disabled={value === null}
          onConfirm={() => {
            // Clear stays on this page, so the form must empty itself.
            setDraft(blankDraft(section));
            setTouched(new Set());
            submit(
              {
                intent: "clear",
                baseVersion: String(baseVersion),
                data: "null",
              },
              { method: "post" },
            );
          }}
        >
          <Button
            type="link"
            danger
            className="px-0"
            disabled={value === null || conflict}
          >
            {t("clearSection")}
          </Button>
        </Popconfirm>
      </div>
    </Form>
  );
}
