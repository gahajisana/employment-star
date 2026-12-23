// Editor for the list sections: entry cards, one inline entry form, "none".
import { Button, Checkbox } from "antd";
import { useState } from "react";
import { Form } from "react-router";

import { useT } from "../../i18n";
import { validateSection } from "../sections";
import { MAX_ENTRIES, NONE_ALLOWED, type ListSectionId } from "../types";
import { blankDraft, fieldConfig } from "./field-config";
import { FieldInput, type Draft, type EditorProps } from "./field-input";

const row =
  "flex flex-col gap-5 border-0 border-b border-solid border-[#EEF1F6] py-4";

export function ListSectionEditor({
  section,
  value,
  baseVersion,
  serverErrors: serverErrorsIn,
  conflict,
}: EditorProps & {
  section: ListSectionId;
  value: { entries: Draft[]; none: boolean };
}) {
  const t = useT();
  const specs = fieldConfig[section];
  const max = MAX_ENTRIES[section];
  const [entries, setEntries] = useState<Draft[]>(() =>
    value.entries.length || value.none ? value.entries : [blankDraft(section)],
  );
  const [none, setNone] = useState(value.none);
  const [editing, setEditing] = useState<number | null>(
    value.entries.length || value.none ? null : 0,
  );
  const [touched, setTouched] = useState<Set<string>>(new Set());
  // Server errors describe the submitted draft; hide them once it changes.
  const [staleErrors, setStaleErrors] = useState<typeof serverErrorsIn>();
  const serverErrors =
    serverErrorsIn === staleErrors ? undefined : serverErrorsIn;
  const edited = () => setStaleErrors(serverErrorsIn);
  const payload = { entries, none };
  const check = validateSection(section, payload);
  const errors = check.ok ? {} : check.errors;
  const formError = errors.form ?? serverErrors?.form;

  const add = () => {
    edited();
    setEntries((list) => [...list, blankDraft(section)]);
    setEditing(entries.length);
  };
  const remove = (i: number) => {
    edited();
    setEntries((list) => list.filter((_, n) => n !== i));
    setEditing(null);
    setTouched(new Set());
  };
  const summary = (entry: Draft) =>
    specs
      .slice(0, 2)
      .map((s) => {
        const v = entry[s.name];
        return s.options && typeof v === "string" && v ? t(v as never) : v;
      })
      .filter(Boolean)
      .join(" · ");

  return (
    <Form method="post" className="flex flex-col gap-4">
      <input type="hidden" name="intent" value="save" />
      <input type="hidden" name="baseVersion" value={baseVersion} />
      <input type="hidden" name="data" value={JSON.stringify(payload)} />
      {NONE_ALLOWED.includes(section) && (
        <Checkbox
          checked={none}
          onChange={(e) => {
            edited();
            setNone(e.target.checked);
            setEntries(e.target.checked ? [] : [blankDraft(section)]);
            setEditing(e.target.checked ? null : 0);
            setTouched(new Set());
          }}
        >
          {t("iDonTHaveAnyYet")}
        </Checkbox>
      )}
      {!none &&
        entries.map((entry, i) => {
          const entryErrors = errors.entries?.[i] ?? serverErrors?.entries?.[i];
          return (
            <section key={i} className={row}>
              <div className="flex items-center justify-between gap-3">
                <span className="min-w-0 truncate font-semibold">
                  {summary(entry)}
                </span>
                <span className="flex flex-none gap-2">
                  <Button
                    type="link"
                    onClick={() => setEditing(editing === i ? null : i)}
                  >
                    {t("edit")}
                  </Button>
                  <Button type="link" danger onClick={() => remove(i)}>
                    {t("delete")}
                  </Button>
                </span>
              </div>
              {editing === i ? (
                <div className="grid gap-x-5 gap-y-6 sm:grid-cols-2">
                  {specs.map((spec) => (
                    <FieldInput
                      key={spec.name}
                      spec={spec}
                      id={`${section}-${i}-${spec.name}`}
                      draft={entry}
                      patch={(p) => {
                        edited();
                        setEntries((list) =>
                          list.map((e, n) => (n === i ? { ...e, ...p } : e)),
                        );
                      }}
                      touch={() =>
                        setTouched((s) => new Set(s).add(`${i}.${spec.name}`))
                      }
                      error={
                        touched.has(`${i}.${spec.name}`) || serverErrorsIn
                          ? (errors.entries?.[i]?.[spec.name] ??
                            serverErrors?.entries?.[i]?.[spec.name])
                          : undefined
                      }
                    />
                  ))}
                </div>
              ) : (
                entryErrors && (
                  <span className="text-[13px] text-[#B42318]">
                    {t(
                      Object.values(entryErrors)[0].key,
                      Object.values(entryErrors)[0].vars,
                    )}
                  </span>
                )
              )}
            </section>
          );
        })}
      {formError && (
        <span className="text-[13px] text-[#B42318]">
          {t(formError.key, formError.vars)}
        </span>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <Button
          type="link"
          className="px-0"
          disabled={none || entries.length >= max}
          onClick={add}
        >
          <span aria-hidden>+</span> {t("addAnother")}
        </Button>
        <Button
          type="primary"
          htmlType="submit"
          disabled={!check.ok || conflict}
        >
          {t("saveAndContinue")} <span aria-hidden>→</span>
        </Button>
      </div>
    </Form>
  );
}
