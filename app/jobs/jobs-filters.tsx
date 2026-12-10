import { DownOutlined } from "@ant-design/icons";
import { Button, Input, InputNumber, Select } from "antd";
import { useId, useState, type ReactNode } from "react";

import { LOCALES, useLang, useT } from "../i18n";
import {
  KEYWORD_MAX,
  SALARY_RANGE_IDS,
  SALARY_STEP,
  salaryError,
  type JobsFilters,
  type SalaryBounds,
} from "./browse";
import {
  formatEducation,
  formatMoney,
  formatSalaryRange,
  JOB_LANGUAGE_LABELS,
  JOB_SORT_LABELS,
} from "./format";
import type { JobListing } from "./jobs.contracts";
import {
  EDUCATION_LEVELS,
  JOB_LANGUAGES,
  JOB_TYPES,
  WORK_TYPES,
  type JobType,
} from "./types";

const caption = "text-xs font-semibold text-[#4B5563]";
const pill =
  "min-w-32 max-w-60 [&_.ant-select-selector]:!rounded-full [&.ant-select]:!rounded-full";
const pillActive =
  "[&.ant-select]:!border-brand [&.ant-select]:!bg-brand-soft [&_.ant-select-selection-item]:!text-brand-dark";

/** One white bar on the navy band: keyword, province, city, search. */
/** The keyword pill on the light band, shaped like the home search. */
export function JobsSearch({
  keyword,
  resetKey,
  update,
}: {
  keyword: string;
  resetKey: number;
  update: (patch: Partial<JobsFilters>) => void;
}) {
  const t = useT();
  const [draft, setDraft] = useState(keyword);
  // Reset the typed text when the URL keyword changes or filters are cleared.
  const [seen, setSeen] = useState(`${keyword}:${resetKey}`);
  if (seen !== `${keyword}:${resetKey}`) {
    setSeen(`${keyword}:${resetKey}`);
    setDraft(keyword);
  }

  return (
    <form
      role="search"
      className="search-pill flex items-center gap-2 rounded-full border border-solid border-[#DCE3EE] bg-white py-1.5 pr-1.5 pl-5 shadow-[0_12px_32px_-22px_rgba(15,27,61,0.35)]"
      onSubmit={(event) => {
        event.preventDefault();
        update({ keyword: draft.trim() });
      }}
    >
      <Input
        aria-label={t("searchJobsOrCompanies")}
        variant="borderless"
        className="min-w-0 flex-1 px-0 text-base"
        name="q"
        placeholder={t("searchByJobTitleSkillsOrCompany")}
        value={draft}
        maxLength={KEYWORD_MAX}
        allowClear
        onChange={(event) => setDraft(event.target.value)}
        onClear={() => update({ keyword: "" })}
      />
      <Button
        type="primary"
        shape="round"
        htmlType="submit"
        className="h-12 shrink-0 px-8 text-base font-semibold"
      >
        {t("search")}
      </Button>
    </form>
  );
}

function Picker<T extends string>({
  label,
  value,
  allLabel,
  options,
  disabled,
  describedBy,
  onChange,
}: {
  label: string;
  value: T | "";
  allLabel: string;
  options: { value: T; label: string }[];
  disabled?: boolean;
  describedBy?: string;
  onChange: (value: T | "") => void;
}) {
  return (
    <Select<T | "">
      aria-label={label}
      aria-describedby={describedBy}
      className={value ? `${pill} ${pillActive}` : pill}
      options={[{ value: "", label: allLabel }, ...options]}
      // Untouched pills name their filter; a chosen one shows the value.
      labelRender={(option) => (option.value === "" ? label : option.label)}
      popupMatchSelectWidth={false}
      value={value}
      disabled={disabled}
      onChange={onChange}
    />
  );
}

function SalaryFields({
  initial,
  available,
  onApply,
}: {
  initial: SalaryBounds;
  available: boolean;
  onApply: (bounds: SalaryBounds) => void;
}) {
  const lang = useLang();
  const t = useT();
  const number = new Intl.NumberFormat(LOCALES[lang]);
  const [draft, setDraft] = useState(initial);
  const error = salaryError(draft);
  const changed =
    initial.salaryMin !== draft.salaryMin ||
    initial.salaryMax !== draft.salaryMax;
  const apply = () => {
    if (available && changed && !error) onApply(draft);
  };

  return (
    <fieldset className="m-0 mt-3 min-w-0 border-0 p-0">
      <legend className={`${caption} mb-1.5 p-0`}>
        {t("salaryRange")} ({t("perMonth").toLowerCase()})
      </legend>
      <div className="flex max-w-xl flex-wrap items-center gap-2">
        {(["salaryMin", "salaryMax"] as const).map((field) => {
          const label = t(
            field === "salaryMin" ? "minimumSalary" : "maximumSalary",
          );
          return (
            <InputNumber<number | string>
              key={field}
              aria-label={label}
              placeholder={label}
              aria-invalid={!!error}
              className="w-full max-w-52"
              prefix="Rp"
              min={0}
              max={Number.MAX_SAFE_INTEGER}
              step={SALARY_STEP}
              precision={0}
              value={draft[field]}
              disabled={!available}
              status={error ? "error" : undefined}
              formatter={(value, info) =>
                info.userTyping
                  ? info.input
                  : value === undefined || value === ""
                    ? ""
                    : number.format(Number(value))
              }
              parser={(value) => (value ?? "").replace(/[^\d-]/g, "")}
              onChange={(raw) =>
                setDraft((current) => ({
                  ...current,
                  [field]: raw === null ? null : Number(raw),
                }))
              }
              onPressEnter={apply}
            />
          );
        })}
        <Button onClick={apply} disabled={!available || !!error || !changed}>
          {t("applyFilters")}
        </Button>
      </div>
      {error ? (
        <p role="alert" className="mt-1 mb-0 text-xs text-[#B3281E]">
          {t(error)}
        </p>
      ) : (
        <p className="mt-1 mb-0 text-xs text-[#6B7280]">
          {t(
            available
              ? "onlyListingsWithConfirmedMonthlyPayAreIncludedInMonthlySalaryComparisons"
              : "noListingsHaveConfirmedMonthlyPayYet",
          )}
        </p>
      )}
    </fieldset>
  );
}

export function JobsFiltersForm({
  filters,
  facets,
  resetKey,
  update,
  onClear,
  sort,
}: {
  filters: JobsFilters;
  facets: JobListing["facets"];
  resetKey: number;
  update: (patch: Partial<JobsFilters>) => void;
  onClear: () => void;
  /** The sort control, kept at the end of the filter row. */
  sort: ReactNode;
}) {
  const t = useT();
  const lang = useLang();
  const salaryHelpId = useId();
  const hasMonthlyBounds =
    filters.salaryMin !== null || filters.salaryMax !== null;
  const options = <T extends string>(
    values: readonly T[],
    label: (value: T) => string = (value) => value,
  ) => values.map((value) => ({ value, label: label(value) }));

  const chips: { id: string; label: string; clear: Partial<JobsFilters> }[] =
    [];
  const chip = (
    id: string,
    name: string,
    value: string,
    clear: Partial<JobsFilters>,
  ) => {
    if (value) chips.push({ id, label: `${name}: ${value}`, clear });
  };
  chip("q", t("keyword"), filters.keyword, { keyword: "" });
  chip("industry", t("industry"), filters.industry, { industry: "" });
  chip("province", t("province"), filters.province, { province: "", city: "" });
  chip("city", t("city"), filters.city, { city: "" });
  chip(
    "education",
    t("education"),
    filters.education && formatEducation(filters.education, lang),
    { education: "" },
  );
  for (const type of filters.jobTypes) {
    chip(type, t("jobType"), t(type), {
      jobTypes: filters.jobTypes.filter((value) => value !== type),
    });
  }
  chip("workType", t("workType"), filters.workType && t(filters.workType), {
    workType: "",
  });
  chip(
    "language",
    t("language"),
    filters.language && t(JOB_LANGUAGE_LABELS[filters.language]),
    { language: "" },
  );
  chip(
    "salaryRange",
    t("salaryRange"),
    filters.salaryRange && formatSalaryRange(filters.salaryRange, lang),
    { salaryRange: "" },
  );
  chip(
    "salaryMin",
    t("minimumSalary"),
    filters.salaryMin === null ? "" : formatMoney(filters.salaryMin, lang),
    { salaryMin: null },
  );
  chip(
    "salaryMax",
    t("maximumSalary"),
    filters.salaryMax === null ? "" : formatMoney(filters.salaryMax, lang),
    { salaryMax: null },
  );
  if (filters.sort !== "newest")
    chip("sort", t("sortBy"), t(JOB_SORT_LABELS[filters.sort]), {
      sort: "newest",
    });

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <Picker
          label={t("province")}
          allLabel={t("allProvinces")}
          value={filters.province}
          options={options(facets.regions.map(({ province }) => province))}
          onChange={(province) => update({ province, city: "" })}
        />
        <Picker
          label={t("city")}
          allLabel={t("allCities")}
          value={filters.city}
          options={options(
            facets.regions.find(({ province }) => province === filters.province)
              ?.cities ?? [],
          )}
          disabled={!filters.province}
          onChange={(city) => update({ city })}
        />
        <Picker
          label={t("industry")}
          allLabel={t("all")}
          value={filters.industry}
          options={options(facets.industries)}
          onChange={(industry) => update({ industry })}
        />
        <Select<JobType[]>
          aria-label={t("jobType")}
          className={filters.jobTypes.length ? `${pill} ${pillActive}` : pill}
          style={{ minWidth: 184 }}
          mode="multiple"
          maxTagCount="responsive"
          showSearch={false}
          suffix={<DownOutlined aria-hidden className="pointer-events-none" />}
          placeholder={t("jobType")}
          value={filters.jobTypes}
          options={options(JOB_TYPES, (value) => t(value))}
          onChange={(jobTypes) => update({ jobTypes })}
        />
        <Picker
          label={t("language")}
          allLabel={t("all")}
          value={filters.language}
          options={options(JOB_LANGUAGES, (value) =>
            t(JOB_LANGUAGE_LABELS[value]),
          )}
          onChange={(language) => update({ language })}
        />
        <Picker
          label={t("salaryRange")}
          allLabel={t("all")}
          value={filters.salaryRange}
          options={options(SALARY_RANGE_IDS, (id) =>
            formatSalaryRange(id, lang),
          )}
          describedBy={salaryHelpId}
          onChange={(salaryRange) =>
            update({ salaryRange, salaryMin: null, salaryMax: null })
          }
        />
        <details className="group/more relative">
          <summary className="flex h-[42px] cursor-pointer list-none items-center gap-1.5 rounded-full border border-solid border-[#D1D5DB] bg-white px-4 text-sm font-medium text-[#334155] hover:border-[#94A3B8] [&::-webkit-details-marker]:hidden">
            {t("moreFilters")}
            <DownOutlined
              aria-hidden
              className="text-[10px] transition-transform group-open/more:rotate-180"
            />
          </summary>
          <div className="absolute top-full left-0 z-20 mt-2 w-[min(560px,calc(100vw-40px))] rounded-2xl border border-solid border-[#E5E7EB] bg-white p-4 shadow-[0_20px_40px_-20px_rgba(15,23,42,0.3)]">
            <div className="grid max-w-lg grid-cols-2 gap-3">
              {(
                [
                  [
                    "education",
                    t("education"),
                    t("any"),
                    options(EDUCATION_LEVELS, (level) =>
                      formatEducation(level, lang),
                    ),
                  ],
                  [
                    "workType",
                    t("workType"),
                    t("all"),
                    options(WORK_TYPES, (value) => t(value)),
                  ],
                ] as const
              ).map(([field, label, allLabel, choices]) => (
                <label key={field} className="flex min-w-0 flex-col gap-1.5">
                  <span className={caption}>{label}</span>
                  <Select<string>
                    aria-label={label}
                    className="w-full"
                    options={[{ value: "", label: allLabel }, ...choices]}
                    popupMatchSelectWidth={false}
                    value={filters[field]}
                    onChange={(value) => update({ [field]: value })}
                  />
                </label>
              ))}
            </div>
            {(facets.hasMonthlySalary || hasMonthlyBounds) && (
              <SalaryFields
                key={`${filters.salaryMin}:${filters.salaryMax}:${filters.salaryRange}:${resetKey}`}
                initial={{
                  salaryMin: filters.salaryMin,
                  salaryMax: filters.salaryMax,
                }}
                available={facets.hasMonthlySalary}
                onApply={(bounds) => update({ ...bounds, salaryRange: "" })}
              />
            )}
          </div>
        </details>
        <div className="ml-auto">{sort}</div>
      </div>
      <p
        id={salaryHelpId}
        className={
          filters.salaryRange || filters.sort === "highestListedSalary"
            ? "m-0 mt-2 text-xs text-[#64748B]"
            : "sr-only"
        }
      >
        {t(
          "usesListedAmountsWithoutAssumingAPayPeriodKnownHourlyAndYearlyPayAreExcluded",
        )}
      </p>
      {chips.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <ul
            aria-label={t("activeFilters")}
            className="m-0 flex list-none flex-wrap gap-2 p-0"
          >
            {chips.map(({ id, label, clear }) => (
              <li
                key={id}
                className="flex max-w-full items-center gap-1.5 rounded-full border border-solid border-[#E5E7EB] bg-white py-1 pr-1 pl-3 text-sm text-[#334155]"
              >
                <span className="min-w-0 wrap-break-word">{label}</span>
                <button
                  type="button"
                  aria-label={t("removeFilter", { filter: label })}
                  className="grid size-5.5 shrink-0 cursor-pointer place-items-center rounded-full border-0 bg-[#F1F5F9] p-0 text-sm leading-none text-[#475569] hover:bg-[#E2E8F0]"
                  onClick={() => update(clear)}
                >
                  ×
                </button>
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={onClear}
            className="cursor-pointer border-0 bg-transparent p-1 text-sm font-medium text-brand hover:underline"
          >
            {t("clearAll")}
          </button>
        </div>
      )}
    </>
  );
}
