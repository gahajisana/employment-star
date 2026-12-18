import { DownOutlined, ReloadOutlined } from "@ant-design/icons";
import {
  Button,
  Cascader,
  Flex,
  Form,
  Input,
  Select,
  Tag,
  Tooltip,
} from "antd";
import { useState } from "react";

import { REGIONS } from "../data/regions";
import { useLang, useT } from "../i18n";
import {
  KEYWORD_MAX,
  SALARY_RANGE_IDS,
  type JobsFilters,
} from "../jobs/browse";
import { formatEducation, formatSalaryRange } from "../jobs/format";
import {
  EDUCATION_LEVELS,
  JOB_TYPES,
  WORK_TYPES,
  type JobType,
} from "../jobs/types";
import { FilterPopover } from "./filter-popover";

interface SearchFormProps {
  filters: JobsFilters;
  resetKey: number;
  onChange: (patch: Partial<JobsFilters>) => void;
  onClear: () => void;
}

export function KeywordSearch({
  keyword,
  onSearch,
  withLocation = false,
}: {
  keyword: string;
  onSearch: (
    keyword: string,
    location?: { province: string; city: string },
  ) => void;
  withLocation?: boolean;
}) {
  const t = useT();
  const [draft, setDraft] = useState(keyword);
  const [location, setLocation] = useState<string[]>([]);
  const search = (value = draft.trim()) =>
    onSearch(
      value,
      withLocation
        ? { province: location[0] ?? "", city: location[1] ?? "" }
        : undefined,
    );

  return (
    <Flex align="center" gap={8} className="home-keyword-bar search-pill">
      <Input
        id="home-keyword"
        aria-label={t("searchJobsOrCompanies")}
        placeholder={t("searchByJobTitleSkillsOrCompany")}
        className="home-keyword-input"
        variant="borderless"
        value={draft}
        maxLength={KEYWORD_MAX}
        allowClear
        onChange={(event) => setDraft(event.target.value)}
        onClear={() => search("")}
        onPressEnter={() => search()}
      />
      {withLocation && (
        <Cascader
          aria-label={t("location")}
          className="home-location-cascader"
          allowClear
          changeOnSelect
          displayRender={(labels) => labels[labels.length - 1]}
          options={Object.entries(REGIONS).map(([province, cities]) => ({
            value: province,
            label: province,
            children: cities.map((city) => ({ value: city, label: city })),
          }))}
          placeholder={t("location")}
          showSearch
          value={location.length ? location : undefined}
          onChange={(value) => setLocation((value ?? []).map(String))}
        />
      )}
      <Button type="primary" onClick={() => search()}>
        {t("search")}
      </Button>
    </Flex>
  );
}

export function SearchForm({
  filters,
  resetKey,
  onChange,
  onClear,
}: SearchFormProps) {
  const lang = useLang();
  const t = useT();
  const [openFilter, setOpenFilter] = useState<"type" | "location" | null>(
    null,
  );
  const toggle =
    (filter: NonNullable<typeof openFilter>) => (open: boolean) => {
      setOpenFilter((current) =>
        open ? filter : current === filter ? null : current,
      );
    };
  const chips: {
    key: string;
    label: string;
    displayLabel: string;
    remove: () => void;
  }[] = [];
  const chip = (
    key: string,
    label: string,
    value: string | number | null,
    patch: Partial<JobsFilters>,
  ) => {
    if (value !== "" && value !== null) {
      const text = String(value);
      const limit = key === "q" ? 16 : 32;
      chips.push({
        key,
        label: `${label}: ${value}`,
        displayLabel: `${label}: ${text.length > limit ? `${text.slice(0, limit)}…` : text}`,
        remove: () => onChange(patch),
      });
    }
  };

  chip("q", t("keyword"), filters.keyword, { keyword: "" });
  chip("province", t("province"), filters.province, { province: "", city: "" });
  chip("city", t("city"), filters.city, { city: "" });
  chip(
    "education",
    t("education"),
    filters.education && formatEducation(filters.education, lang),
    { education: "" },
  );
  chip("workType", t("workType"), filters.workType ? t(filters.workType) : "", {
    workType: "",
  });
  chip(
    "language",
    t("jobLanguage"),
    filters.language
      ? t(filters.language === "en" ? "english" : "indonesian")
      : "",
    { language: "" },
  );
  chip(
    "salaryRange",
    t("salaryRange"),
    filters.salaryRange && formatSalaryRange(filters.salaryRange, lang),
    { salaryRange: "" },
  );
  filters.jobTypes.forEach((jobType) => {
    chip(`jobType-${jobType}`, t("jobType"), t(jobType), {
      jobTypes: filters.jobTypes.filter((value) => value !== jobType),
    });
  });

  return (
    <Flex vertical gap={10} className="home-search">
      <Form layout="vertical" component={false}>
        <KeywordSearch
          key={`${filters.keyword}:${resetKey}`}
          keyword={filters.keyword}
          onSearch={(keyword) => onChange({ keyword })}
        />

        <Flex align="center" justify="center" gap={10} wrap>
          <FilterPopover
            id="home-type-filter"
            label={t("jobType")}
            title={`${t("jobType")} · ${t("education")}`}
            open={openFilter === "type"}
            onOpenChange={toggle("type")}
          >
            <Form.Item label={t("jobType")} htmlFor="home-job-type">
              <Select<JobType[]>
                id="home-job-type"
                aria-label={t("jobType")}
                mode="multiple"
                maxTagCount="responsive"
                allowClear
                placeholder={t("all")}
                value={filters.jobTypes}
                options={JOB_TYPES.map((value) => ({ value, label: t(value) }))}
                onChange={(jobTypes) => onChange({ jobTypes })}
              />
            </Form.Item>
            <Form.Item label={t("education")} htmlFor="home-education">
              <Select
                id="home-education"
                aria-label={t("education")}
                allowClear
                placeholder={t("any")}
                value={filters.education || undefined}
                options={EDUCATION_LEVELS.map((value) => ({
                  value,
                  label: formatEducation(value, lang),
                }))}
                onChange={(education) =>
                  onChange({ education: education ?? "" })
                }
              />
            </Form.Item>
          </FilterPopover>

          <Select
            id="home-work-type"
            aria-label={t("workType")}
            className="home-filter"
            allowClear
            placeholder={t("workType")}
            suffix={
              <DownOutlined className="home-filter-chevron" aria-hidden />
            }
            value={filters.workType || undefined}
            options={WORK_TYPES.map((value) => ({ value, label: t(value) }))}
            onChange={(workType) => onChange({ workType: workType ?? "" })}
          />

          <FilterPopover
            id="home-location-filter"
            label={t("location")}
            open={openFilter === "location"}
            onOpenChange={toggle("location")}
          >
            <Form.Item label={t("province")} htmlFor="home-province">
              <Select
                id="home-province"
                aria-label={t("province")}
                showSearch
                optionFilterProp="label"
                allowClear
                placeholder={t("allProvinces")}
                value={filters.province || undefined}
                options={Object.keys(REGIONS).map((value) => ({
                  value,
                  label: value,
                }))}
                onChange={(province) =>
                  onChange({ province: province ?? "", city: "" })
                }
              />
            </Form.Item>
            <Form.Item label={t("city")} htmlFor="home-city">
              <Select
                id="home-city"
                aria-label={t("city")}
                showSearch
                optionFilterProp="label"
                allowClear
                disabled={!filters.province}
                placeholder={t("allCities")}
                value={filters.city || undefined}
                options={(Object.hasOwn(REGIONS, filters.province)
                  ? REGIONS[filters.province]
                  : []
                ).map((value) => ({ value, label: value }))}
                onChange={(city) => onChange({ city: city ?? "" })}
              />
            </Form.Item>
          </FilterPopover>

          <Select
            id="home-salary-range"
            aria-label={t("salaryRange")}
            className="home-filter"
            popupMatchSelectWidth={false}
            allowClear
            placeholder={t("salary")}
            suffix={
              <DownOutlined className="home-filter-chevron" aria-hidden />
            }
            value={filters.salaryRange || undefined}
            options={SALARY_RANGE_IDS.map((value) => ({
              value,
              label: formatSalaryRange(value, lang),
            }))}
            onChange={(salaryRange) =>
              onChange({
                salaryRange: salaryRange ?? "",
                salaryMin: null,
                salaryMax: null,
              })
            }
          />

          <Select
            id="home-job-language"
            aria-label={t("jobLanguage")}
            className="home-filter"
            allowClear
            placeholder={t("language")}
            suffix={
              <DownOutlined className="home-filter-chevron" aria-hidden />
            }
            value={filters.language || undefined}
            options={[
              { value: "en", label: t("english") },
              { value: "id", label: t("indonesian") },
            ]}
            onChange={(language) => onChange({ language: language ?? "" })}
          />

          <Tooltip title={t("clearAll")}>
            <Button
              type="text"
              icon={<ReloadOutlined aria-hidden />}
              aria-label={t("clearAll")}
              className="home-clear"
              onClick={() => {
                setOpenFilter(null);
                onClear();
              }}
            />
          </Tooltip>
        </Flex>
      </Form>

      {!!chips.length && (
        <Flex justify="center" gap={8} wrap>
          {chips.map(({ key, label, displayLabel, remove }) => (
            <Tooltip key={key} title={label} trigger={["hover", "focus"]}>
              <Tag
                classNames={{
                  root: "home-filter-chip",
                  content: "home-filter-chip-label",
                }}
                closable
                onClose={(event) => {
                  event.preventDefault();
                  remove();
                }}
              >
                {displayLabel}
              </Tag>
            </Tooltip>
          ))}
        </Flex>
      )}
    </Flex>
  );
}
