import { DownOutlined, SearchOutlined } from "@ant-design/icons";
import { Button, Input, InputNumber, Select } from "antd";
import { useId, useState } from "react";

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

const caption = "text-xs font-bold text-[#4B5563]";

function KeywordSearch({
  keyword,
  onSearch,
}: {
  keyword: string;
  onSearch: (value: string) => void;
}) {
  const t = useT();
  const [draft, setDraft] = useState(keyword);
  return (
    <form
      role="search"
      className="mx-auto mb-6 flex max-w-3xl gap-2 sm:gap-3"
      onSubmit={(event) => {
        event.preventDefault();
        onSearch(draft.trim());
      }}
    >
      <Input
        aria-label={t("searchJobsOrCompanies")}
        className="min-w-0 flex-1"
        name="q"
        placeholder={t("searchByJobTitleSkillsOrCompany")}
        prefix={<SearchOutlined aria-hidden className="text-[#9CA3AF]" />}
        value={draft}
        maxLength={KEYWORD_MAX}
        allowClear
        onChange={(event) => setDraft(event.target.value)}
        onClear={() => onSearch("")}
      />
      <Button
        type="primary"
        htmlType="submit"
        className="shrink-0 font-semibold"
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
    <label className="flex min-w-0 flex-col gap-1.5">
      <span className={caption}>{label}</span>
      <Select<T | "">
        aria-label={label}
        aria-describedby={describedBy}
        className="w-full"
        options={[{ value: "", label: allLabel }, ...options]}
        popupMatchSelectWidth={false}
        value={value}
        disabled={disabled}
        onChange={onChange}
      />
    </label>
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
}: {
  filters: JobsFilters;
  facets: JobListing["facets"];
  resetKey: number;
  update: (patch: Partial<JobsFilters>) => void;
}) {
  const t = useT();
  const lang = useLang();
  const salaryHelpId = useId();
  const hasMonthlyBounds =
    filters.salaryMin !== null || filters.salaryMax !== null;
  const cities =
    facets.regions.find(({ province }) => province === filters.province)
      ?.cities ?? [];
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
      <KeywordSearch
        key={`${filters.keyword}:${resetKey}`}
        keyword={filters.keyword}
        onSearch={(keyword) => update({ keyword })}
      />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-6">
        <Picker
          label={t("industry")}
          allLabel={t("all")}
          value={filters.industry}
          options={options(facets.industries)}
          onChange={(industry) => update({ industry })}
        />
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
          options={options(cities)}
          disabled={!filters.province}
          onChange={(city) => update({ city })}
        />
        <label className="flex min-w-0 flex-col gap-1.5">
          <span className={caption}>{t("jobType")}</span>
          <Select<JobType[]>
            aria-label={t("jobType")}
            className="w-full"
            mode="multiple"
            maxTagCount="responsive"
            showSearch={false}
            suffix={
              <DownOutlined aria-hidden className="pointer-events-none" />
            }
            placeholder={t("all")}
            value={filters.jobTypes}
            options={options(JOB_TYPES, (value) => t(value))}
            onChange={(jobTypes) => update({ jobTypes })}
          />
        </label>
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
      </div>
      <div className="mt-2 mb-3 flex flex-wrap items-start justify-between gap-x-4 gap-y-1">
        <p
          id={salaryHelpId}
          className={
            filters.salaryRange || filters.sort === "highestListedSalary"
              ? "m-0 text-xs text-[#6B7280]"
              : "sr-only"
          }
        >
          {t(
            "usesListedAmountsWithoutAssumingAPayPeriodKnownHourlyAndYearlyPayAreExcluded",
          )}
        </p>
        <details className="ml-auto max-w-full open:w-full">
          <summary className="ml-auto w-fit cursor-pointer text-xs font-semibold text-[#4B5563] hover:underline">
            {t("moreFilters")}
          </summary>
          <div className="mt-2 grid max-w-lg grid-cols-2 gap-3">
            <Picker
              label={t("education")}
              allLabel={t("any")}
              value={filters.education}
              options={options(EDUCATION_LEVELS, (level) =>
                formatEducation(level, lang),
              )}
              onChange={(education) => update({ education })}
            />
            <Picker
              label={t("workType")}
              allLabel={t("all")}
              value={filters.workType}
              options={options(WORK_TYPES, (value) => t(value))}
              onChange={(workType) => update({ workType })}
            />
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
        </details>
      </div>
      {chips.length > 0 && (
        <ul
          aria-label={t("activeFilters")}
          className="m-0 mb-4 flex list-none flex-wrap gap-2 p-0"
        >
          {chips.map(({ id, label, clear }) => (
            <li
              key={id}
              className="flex max-w-full items-center gap-1 rounded-full bg-[#FFF2F0] px-2.5 py-1 text-xs text-[#9E2C22]"
            >
              <span className="min-w-0 wrap-break-word">{label}</span>
              <button
                type="button"
                aria-label={t("removeFilter", { filter: label })}
                className="shrink-0 text-base leading-none"
                onClick={() => update(clear)}
              >
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
