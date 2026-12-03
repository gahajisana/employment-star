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
  serverErrors,
  conflict,
}: EditorProps & { value: object | null }) {
  const t = useT();
  const submit = useSubmit();
  const [draft, setDraft] = useState<Draft>(() => ({
    ...blankDraft(section),
    ...value,
  }));
  const [touched, setTouched] = useState<Set<string>>(new Set());
  const check = validateSection(section, draft);
  const errors: SectionErrors = check.ok ? {} : check.errors;
  const revealAll = !!serverErrors;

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
            patch={(p) => setDraft((d) => ({ ...d, ...p }))}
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
      <div className="flex flex-wrap gap-2 border-0 border-t border-solid border-[#F1F2F4] pt-6">
        <Button
          type="primary"
          htmlType="submit"
          disabled={!check.ok || conflict}
        >
          {t("save")}
        </Button>
        <Popconfirm
          title={t("clearSection")}
          okText={t("clearSection")}
          cancelText={t("cancel")}
          disabled={value === null}
          onConfirm={() =>
            submit(
              {
                intent: "clear",
                baseVersion: String(baseVersion),
                data: "null",
              },
              { method: "post" },
            )
          }
        >
          <Button disabled={value === null || conflict}>
            {t("clearSection")}
          </Button>
        </Popconfirm>
      </div>
    </Form>
  );
}
