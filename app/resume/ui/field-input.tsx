// One labelled CV form field, driven by a FieldSpec. Same look as profile.tsx.
import {
  AutoComplete,
  Cascader,
  Checkbox,
  DatePicker,
  Input,
  InputNumber,
  Select,
} from "antd";
import dayjs from "dayjs";

import { REGIONS } from "../../data/regions";
import { useT } from "../../i18n";
import type { FieldError } from "../../profile/job-intention";
import type { SectionErrors } from "../sections";
import type { SectionId } from "../types";
import type { FieldSpec } from "./field-config";

const CITY_OPTIONS = Object.entries(REGIONS).map(([province, cities]) => ({
  value: province,
  label: province,
  children: cities.map((city) => ({ value: city, label: city })),
}));

export type Draft = Record<string, unknown>;

const label = "text-sm font-bold text-[#374151]";
const errorClass = "text-[13px] text-[#B42318]";
const MONTH = "YYYY-MM";

export function FieldInput({
  spec,
  id,
  draft,
  patch,
  touch,
  error,
}: {
  spec: FieldSpec;
  id: string;
  draft: Draft;
  patch: (p: Draft) => void;
  touch: () => void;
  error?: FieldError;
}) {
  const t = useT();
  const { name, kind } = spec;
  const str = (k: string) =>
    typeof draft[k] === "string" ? (draft[k] as string) : "";
  const a11y = error
    ? {
        status: "error" as const,
        "aria-invalid": true,
        "aria-describedby": `${id}-error`,
      }
    : {};
  const present = spec.presentKey !== undefined && draft[name] === null;

  const month = (
    <DatePicker
      id={id}
      picker="month"
      style={{ width: "100%" }}
      placeholder={t("selectDate")}
      disabled={present}
      {...a11y}
      value={str(name) ? dayjs(str(name), MONTH) : null}
      onChange={(d) => patch({ [name]: d ? d.format(MONTH) : "" })}
      // Enter picks the typed month; it must not also submit the form.
      onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
      onBlur={touch}
    />
  );

  const control = {
    text: spec.suggestions ? (
      <AutoComplete
        id={id}
        {...a11y}
        value={str(name)}
        options={spec.suggestions.map((value) => ({ value }))}
        showSearch={{
          filterOption: (input, option) =>
            String(option?.value)
              .toLowerCase()
              .includes(input.trim().toLowerCase()),
        }}
        onChange={(v) => patch({ [name]: v })}
        onBlur={touch}
      >
        <Input maxLength={spec.max} />
      </AutoComplete>
    ) : (
      <Input
        id={id}
        maxLength={spec.max}
        {...a11y}
        value={str(name)}
        onChange={(e) => patch({ [name]: e.target.value })}
        onBlur={touch}
      />
    ),
    url: (
      <Input
        id={id}
        type="url"
        maxLength={spec.max}
        placeholder="https://…"
        {...a11y}
        value={str(name)}
        onChange={(e) => patch({ [name]: e.target.value })}
        onBlur={touch}
      />
    ),
    textarea: (
      <Input.TextArea
        id={id}
        rows={4}
        maxLength={spec.max}
        {...a11y}
        value={str(name)}
        onChange={(e) => patch({ [name]: e.target.value })}
        onBlur={touch}
      />
    ),
    number: (
      <InputNumber<number>
        id={id}
        min={0}
        max={4}
        step={0.01}
        style={{ width: "100%" }}
        {...a11y}
        value={typeof draft[name] === "number" ? (draft[name] as number) : null}
        onChange={(v) => patch({ [name]: v })}
        onBlur={touch}
      />
    ),
    select: (
      <Select
        id={id}
        placeholder={t("selectAnOption")}
        {...a11y}
        value={str(name) || undefined}
        options={(spec.options ?? []).map((key) => ({
          value: key,
          label: t(key),
        }))}
        onChange={(v) => patch({ [name]: v })}
        onBlur={touch}
      />
    ),
    month,
    region: (
      <Cascader
        id={id}
        style={{ width: "100%" }}
        showSearch
        options={CITY_OPTIONS}
        {...a11y}
        placeholder={t("selectCity")}
        value={str("province") ? [str("province"), str("city")] : undefined}
        displayRender={(labels) => [...labels].reverse().join(", ")}
        onChange={(path) =>
          patch({
            province: String(path?.[0] ?? ""),
            city: String(path?.[1] ?? ""),
          })
        }
        onBlur={touch}
      />
    ),
  }[kind];

  return (
    <div className="flex flex-col gap-1.5">
      <label className={label} htmlFor={id}>
        {t(spec.labelKey)}
      </label>
      {control}
      {spec.presentKey && (
        <Checkbox
          checked={present}
          onChange={(e) => {
            patch({ [name]: e.target.checked ? null : "" });
            touch();
          }}
        >
          {t(spec.presentKey)}
        </Checkbox>
      )}
      {error && (
        <span id={`${id}-error`} className={errorClass}>
          {t(error.key, error.vars)}
        </span>
      )}
    </div>
  );
}

/** Props shared by the object and list editors. */
export type EditorProps = {
  section: SectionId;
  baseVersion: number;
  serverErrors?: SectionErrors;
  conflict: boolean;
};
