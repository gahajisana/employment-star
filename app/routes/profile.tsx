import { env } from "cloudflare:workers";
import {
  Alert,
  Button,
  Cascader,
  ConfigProvider,
  Input,
  InputNumber,
  Select,
  Space,
} from "antd";
import { useState, type ReactNode } from "react";
import {
  data,
  Form,
  Link,
  useActionData,
  useFetcher,
  useLoaderData,
} from "react-router";

import { countApplicationsByStatus } from "../applications/applications.server";
import {
  APPLICATION_STATUSES,
  STATUS_KEY,
  STATUS_STYLE,
} from "../applications/types";
import { listClasses } from "../classes/classes.server";
import { REGIONS } from "../data/regions";
import { createDb } from "../db/index.server";
import { DEFAULT_JOBS_FILTERS } from "../jobs/browse";
import {
  browseCatalog,
  listSavedJobs,
  removeSavedJob,
} from "../jobs/catalog.server";
import { formatSalary } from "../jobs/format";
import type { JobSummary } from "../jobs/jobs.contracts";
import { jobDetailLink } from "../jobs/links";
import {
  DEFAULT_LANG,
  isLang,
  LOCALES,
  type MessageKey,
  translate,
  useLang,
  useT,
} from "../i18n";
import {
  type BasicField,
  type BasicInfo,
  NAME_MAX,
  URL_MAX,
  validateBasicInfo,
} from "../profile/basic-info";
import {
  type Field,
  type FieldError,
  JOB_SEEKING_STATUSES,
  type JobIntention,
  ROLE_MAX,
  validateJobIntention,
} from "../profile/job-intention";
import { completeness } from "../resume/completeness";
import { requirePageUser } from "../resume/require-user.server";
import {
  getResume,
  saveJobIntention,
  saveSection,
} from "../resume/resume.server";
import { CompletenessBar } from "../resume/ui/completeness-bar";
import { parseBaseVersion } from "../resume/version-number";
import type { Route } from "./+types/profile";

export const headers: Route.HeadersFunction = () => ({
  "Cache-Control": "private, no-store",
});

export function meta({ params }: Route.MetaArgs) {
  const lang = isLang(params.lang) ? params.lang : DEFAULT_LANG;
  return [{ title: translate(lang, "myProfile") }];
}

export async function loader({ request, params, url }: Route.LoaderArgs) {
  const user = await requirePageUser(request, params.lang, url);
  const lang = isLang(params.lang) ? params.lang : DEFAULT_LANG;
  const db = createDb(env.DB);
  const [{ content, jobIntention, version }, savedJobs, applications, classes] =
    await Promise.all([
      getResume(db, user.id),
      listSavedJobs(db, user.id).catch(() => null),
      countApplicationsByStatus(db, user.id).catch(() => null),
      listClasses(db, user.id, lang).catch(() => null),
    ]);
  const { percent, missing } = completeness(content, jobIntention);
  const role = jobIntention?.expectedRole;
  // Job suggestions are extra: a catalog failure must not break the profile.
  const jobs = role
    ? await browseCatalog(db, {
        ...DEFAULT_JOBS_FILTERS,
        keyword: role,
        size: 3,
      })
        .then((listing) => listing.items)
        .catch(() => [])
    : [];
  return {
    email: user.email,
    basic: content.basicInformation as BasicInfo | null,
    jobIntention,
    version,
    percent,
    missing,
    jobs,
    savedJobs,
    applications,
    // null when progress could not load; the section then shows an error.
    learning: classes && {
      chapters: classes.reduce((sum, c) => sum + (c.done ?? 0), 0),
      classes: classes.filter((c) => c.done === c.chapterCount).length,
    },
  };
}

export async function action({ request, params, url }: Route.ActionArgs) {
  const user = await requirePageUser(request, params.lang, url);
  const bad = (intent: string, status = 400) =>
    data(
      { intent, errors: { form: { key: "somethingWentWrong" as const } } },
      { status },
    );
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return bad("");
  }
  const intent = String(form.get("intent"));
  if (intent === "removeSavedJob") {
    if (request.method !== "POST") return bad(intent, 405);
    const jobId = form.get("jobId");
    if (typeof jobId !== "string" || !jobId || jobId.length > 100) {
      return bad(intent);
    }
    try {
      await removeSavedJob(createDb(env.DB), user.id, jobId);
      return { ok: true as const, intent };
    } catch (error) {
      console.error("Could not remove saved job", error);
      return bad(intent, 500);
    }
  }

  let input: unknown;
  try {
    input = JSON.parse(String(form.get("data")));
  } catch {
    return bad(intent);
  }
  const db = createDb(env.DB);
  if (intent === "saveJobIntention") {
    const result = await saveJobIntention(db, user.id, input);
    return result.ok ? { ok: true as const, intent } : bad(intent);
  }
  const baseVersion = parseBaseVersion(form.get("baseVersion"));
  if (intent !== "saveBasicInfo" || baseVersion === null || input === null)
    return bad(intent);
  const result = await saveSection(
    db,
    user.id,
    "basicInformation",
    input,
    baseVersion,
  );
  if (result.ok) return { ok: true as const, intent };
  if (result.status === 409)
    return data({ intent, conflict: true as const }, { status: 409 });
  return bad(intent);
}

type IntentionForm = Omit<JobIntention, "jobSeekingStatus"> & {
  jobSeekingStatus: JobIntention["jobSeekingStatus"] | "";
};

const BLANK_BASIC: BasicInfo = {
  fullName: "",
  whatsapp: "",
  province: "",
  city: "",
  linkedinUrl: "",
};
const BLANK_INTENTION: IntentionForm = {
  expectedRole: "",
  salaryMin: null,
  salaryMax: null,
  province: "",
  city: "",
  jobSeekingStatus: "",
};

const SECTIONS = [
  "basicInformation",
  "jobIntention",
  "myApplications",
  "growthRecord",
  "savedJobs",
] as const satisfies readonly MessageKey[];

const CITY_OPTIONS = Object.entries(REGIONS).map(([province, cities]) => ({
  value: province,
  label: province,
  children: cities.map((city) => ({ value: city, label: city })),
}));

const label = "text-sm font-bold text-[#374151]";
const primaryButton =
  "inline-flex h-10 cursor-pointer items-center rounded-[10px] border-0 bg-[#1E3A8A] px-4 text-sm font-semibold text-white no-underline hover:bg-[#172554] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A]";
const eyebrow =
  "m-0 text-[11px] font-bold tracking-[0.12em] text-[#64748B] uppercase";
const errorClass = "text-[13px] text-[#B42318]";

const initials = (name: string) =>
  name
    .split(/\s+/)
    .map((word) => word[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

/** Field errors are shown once the user has left any of the given fields. */
function useTouched<F extends string>() {
  const [touched, setTouched] = useState<Set<F>>(new Set());
  const touch = (field: F) =>
    setTouched((s) => (s.has(field) ? s : new Set(s).add(field)));
  const reset = () => setTouched(new Set());
  const firstError = (
    errors: Partial<Record<F, FieldError>>,
    ...fields: F[]
  ): FieldError | undefined =>
    fields.some((f) => touched.has(f))
      ? fields.map((f) => errors[f]).find(Boolean)
      : undefined;
  return { touch, reset, firstError };
}

function SavedJobRow({ job }: { job: JobSummary }) {
  const lang = useLang();
  const t = useT();
  const fetcher = useFetcher<typeof action>();
  const pending = fetcher.state !== "idle";
  const failed = !pending && fetcher.data && "errors" in fetcher.data;

  return (
    <li className="grid gap-3 border-0 border-t border-solid border-[#EEF1F6] py-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
      <Link
        to={jobDetailLink(lang, job.id, "")}
        className="min-w-0 text-sm text-ink no-underline hover:text-[#1E3A8A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A]"
      >
        <span className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
          <strong lang="id" className="font-semibold wrap-break-word">
            {job.title}
          </strong>
          {job.status === "closed" && (
            <span className="rounded-md bg-[#F1F5F9] px-2 py-0.5 text-xs font-medium text-[#475569]">
              {t("jobClosed")}
            </span>
          )}
        </span>
        <span className="block text-[13px] text-[#64748B]">
          {job.company.name} · {formatSalary(job, lang)}
        </span>
      </Link>
      <fetcher.Form
        method="post"
        className="justify-self-start sm:justify-self-end"
      >
        <input type="hidden" name="jobId" value={job.id} />
        <button
          type="submit"
          name="intent"
          value="removeSavedJob"
          aria-label={`${t("removeSavedJob")}: ${job.title}`}
          disabled={pending}
          className="h-10 cursor-pointer rounded-[10px] border border-solid border-[#D9DCE1] bg-white px-3 text-sm font-semibold text-[#1E3A8A] hover:border-[#1E3A8A] hover:bg-[#EEF3FF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A] disabled:cursor-wait disabled:opacity-60"
        >
          {t("removeSavedJob")}
        </button>
      </fetcher.Form>
      {failed && (
        <p role="alert" className={`m-0 sm:col-span-2 ${errorClass}`}>
          {t("couldNotUpdateSavedJob")}
        </p>
      )}
    </li>
  );
}

export default function Profile() {
  const {
    email,
    basic: loadedBasic,
    jobIntention,
    version,
    percent,
    missing,
    jobs,
    savedJobs,
    applications,
    learning,
  } = useLoaderData<typeof loader>();
  const result = useActionData<typeof action>();
  const t = useT();
  const lang = useLang();
  // Sections show a summary; the form opens only on Edit/Add.
  const [editBasic, setEditBasic] = useState(false);
  const [editIntention, setEditIntention] = useState(false);
  const [activeSection, setActiveSection] =
    useState<(typeof SECTIONS)[number]>("basicInformation");
  // Split the sentence around {role} so the role can be set in the serif face.
  const [rolePrefix, roleSuffix = ""] = t("lookingForRole", {
    role: "\u0000",
  }).split("\u0000");
  const saved = (intent: string) =>
    !!result && "ok" in result && result.intent === intent;
  const failed = (intent: string) =>
    !!result && "errors" in result && result.intent === intent;
  const basicConflict =
    !!result && "conflict" in result && result.intent === "saveBasicInfo";

  const savedBasic = loadedBasic ?? BLANK_BASIC;
  const [basic, setBasic] = useState<BasicInfo>(savedBasic);
  const basicTouched = useTouched<BasicField>();
  const basicCheck = validateBasicInfo(basic);
  const basicErrors = basicCheck.ok ? {} : basicCheck.errors;
  const basicChanged =
    basicCheck.ok &&
    (!loadedBasic ||
      JSON.stringify(basicCheck.value) !== JSON.stringify(loadedBasic));

  const savedIntention: IntentionForm = jobIntention ?? BLANK_INTENTION;
  const [intention, setIntention] = useState<IntentionForm>(savedIntention);
  const intentionTouched = useTouched<Field>();
  const intentionCheck = validateJobIntention(intention);
  const intentionErrors = intentionCheck.ok ? {} : intentionCheck.errors;
  const intentionChanged =
    intentionCheck.ok &&
    (!jobIntention ||
      JSON.stringify(intentionCheck.value) !== JSON.stringify(jobIntention));

  // After a save the loader reruns: show the stored (normalized) values.
  // Each form resets only when its own stored data changes, and never while
  // a 409 is showing: the reload would replace what the user typed.
  const basicKey = JSON.stringify(loadedBasic);
  const [seenBasic, setSeenBasic] = useState(basicKey);
  if (seenBasic !== basicKey) {
    setSeenBasic(basicKey);
    if (!basicConflict) {
      setBasic(loadedBasic ?? BLANK_BASIC);
      basicTouched.reset();
      setEditBasic(false);
    }
  }
  const intentionKey = JSON.stringify(jobIntention);
  const [seenIntention, setSeenIntention] = useState(intentionKey);
  if (seenIntention !== intentionKey) {
    setSeenIntention(intentionKey);
    setIntention(jobIntention ?? BLANK_INTENTION);
    intentionTouched.reset();
    setEditIntention(false);
  }

  /** Error text, linked to its field by id so screen readers announce it. */
  const say = (id: string, error?: FieldError) =>
    error && (
      <span id={`${id}-error`} className={errorClass}>
        {t(error.key, error.vars)}
      </span>
    );
  const invalid = (id: string, error?: FieldError) =>
    error
      ? {
          status: "error" as const,
          "aria-invalid": true,
          "aria-describedby": `${id}-error`,
        }
      : {};

  const cityPicker = (
    id: string,
    value: { province: string; city: string },
    onChange: (v: { province: string; city: string }) => void,
    onBlur: () => void,
    error?: FieldError,
  ) => (
    <Cascader
      id={id}
      style={{ width: "100%" }}
      showSearch
      options={CITY_OPTIONS}
      {...invalid(id, error)}
      placeholder={t("selectCity")}
      value={value.province ? [value.province, value.city] : undefined}
      displayRender={(labels) => [...labels].reverse().join(", ")}
      onChange={(path) =>
        onChange({
          province: String(path?.[0] ?? ""),
          city: String(path?.[1] ?? ""),
        })
      }
      onBlur={onBlur}
    />
  );

  const basicPanel = () => {
    const update = (patch: Partial<BasicInfo>) =>
      setBasic((v) => ({ ...v, ...patch }));
    const { touch, firstError } = basicTouched;
    const nameError = firstError(basicErrors, "fullName");
    const whatsappError = firstError(basicErrors, "whatsapp");
    const cityError = firstError(basicErrors, "province", "city");
    const linkedinError = firstError(basicErrors, "linkedinUrl");
    return (
      <Form method="post" className="grid gap-x-5 gap-y-6 sm:grid-cols-2">
        <input type="hidden" name="intent" value="saveBasicInfo" />
        <input type="hidden" name="baseVersion" value={version} />
        <input type="hidden" name="data" value={JSON.stringify(basic)} />
        {basicConflict && (
          <Alert
            className="sm:col-span-2"
            type="warning"
            showIcon
            title={t("thisCvWasChangedInAnotherTabReloadToContinue")}
          />
        )}
        {failed("saveBasicInfo") && (
          <Alert
            className="sm:col-span-2"
            type="error"
            showIcon
            title={t("somethingWentWrong")}
          />
        )}
        <div className="flex flex-col gap-1.5">
          <label className={label} htmlFor="basic-fullName">
            {t("fullName")}
          </label>
          <Input
            id="basic-fullName"
            maxLength={NAME_MAX}
            {...invalid("basic-fullName", nameError)}
            value={basic.fullName}
            onChange={(e) => update({ fullName: e.target.value })}
            onBlur={() => touch("fullName")}
          />
          {say("basic-fullName", nameError)}
        </div>
        <div className="flex flex-col gap-1.5">
          <label className={label} htmlFor="basic-email">
            {t("emailAddress")}
          </label>
          <Input
            id="basic-email"
            variant="filled"
            readOnly
            value={email ?? ""}
          />
        </div>
        <div className="flex flex-col gap-1.5">
          <label className={label} htmlFor="basic-whatsapp">
            {t("whatsappNumber")}
          </label>
          <Input
            id="basic-whatsapp"
            inputMode="tel"
            autoComplete="tel"
            {...invalid("basic-whatsapp", whatsappError)}
            value={basic.whatsapp}
            onChange={(e) => update({ whatsapp: e.target.value })}
            onBlur={() => touch("whatsapp")}
          />
          {say("basic-whatsapp", whatsappError)}
        </div>
        <div className="flex flex-col gap-1.5">
          <label className={label} htmlFor="basic-location">
            {t("location")}
          </label>
          {cityPicker(
            "basic-location",
            basic,
            (v) => update(v),
            () => touch("city"),
            cityError,
          )}
          {say("basic-location", cityError)}
        </div>
        <div className="flex flex-col gap-1.5 sm:col-span-2">
          <label className={label} htmlFor="basic-linkedinUrl">
            {t("linkedinUrl")}
          </label>
          <Input
            id="basic-linkedinUrl"
            type="url"
            maxLength={URL_MAX}
            placeholder="https://www.linkedin.com/in/…"
            {...invalid("basic-linkedinUrl", linkedinError)}
            value={basic.linkedinUrl}
            onChange={(e) => update({ linkedinUrl: e.target.value })}
            onBlur={() => touch("linkedinUrl")}
          />
          {say("basic-linkedinUrl", linkedinError)}
        </div>
        <div className="flex flex-wrap gap-2 border-0 border-t border-solid border-[#F1F2F4] pt-6 sm:col-span-2">
          <Button
            type="primary"
            htmlType="submit"
            disabled={!basicChanged || basicConflict}
          >
            {t("save")}
          </Button>
          <Button
            htmlType="button"
            onClick={() => {
              setBasic(savedBasic);
              basicTouched.reset();
              setEditBasic(false);
            }}
          >
            {t("cancel")}
          </Button>
        </div>
      </Form>
    );
  };

  const intentionPanel = () => {
    const update = (patch: Partial<IntentionForm>) =>
      setIntention((v) => ({ ...v, ...patch }));
    const { touch, firstError } = intentionTouched;
    const roleError = firstError(intentionErrors, "expectedRole");
    const salaryError = firstError(intentionErrors, "salaryMin", "salaryMax");
    const cityError = firstError(intentionErrors, "province", "city");
    const statusError = firstError(intentionErrors, "jobSeekingStatus");
    const rupiah = new Intl.NumberFormat(LOCALES[lang]);
    const salaryInput = (
      field: "salaryMin" | "salaryMax",
      aria: MessageKey,
    ) => (
      <InputNumber<number>
        id={`profile-${field}`}
        aria-label={t(aria)}
        prefix="Rp"
        min={0}
        step={500_000}
        className="flex-1"
        {...invalid("profile-salary", salaryError)}
        value={intention[field]}
        formatter={(v) => (v === undefined ? "" : rupiah.format(v))}
        parser={(v) => Number(v?.replace(/\D/g, "") || 0)}
        onChange={(v) => update({ [field]: v ?? null })}
        onBlur={() => touch(field)}
      />
    );
    return (
      <Form method="post" className="grid gap-x-5 gap-y-6 sm:grid-cols-2">
        <input type="hidden" name="intent" value="saveJobIntention" />
        <input type="hidden" name="data" value={JSON.stringify(intention)} />
        {failed("saveJobIntention") && (
          <Alert
            className="sm:col-span-2"
            type="error"
            showIcon
            title={t("somethingWentWrong")}
          />
        )}
        <div className="flex flex-col gap-1.5">
          <label className={label} htmlFor="profile-expectedRole">
            {t("expectedRole")}
          </label>
          <Input
            id="profile-expectedRole"
            maxLength={ROLE_MAX}
            {...invalid("profile-expectedRole", roleError)}
            value={intention.expectedRole}
            onChange={(e) => update({ expectedRole: e.target.value })}
            onBlur={() => touch("expectedRole")}
          />
          {say("profile-expectedRole", roleError)}
        </div>
        <div className="flex flex-col gap-1.5">
          <label className={label} htmlFor="profile-salaryMin">
            {t("expectedSalary")} ({t("perMonth").toLowerCase()})
          </label>
          <Space.Compact block>
            {salaryInput("salaryMin", "minimumSalary")}
            {salaryInput("salaryMax", "maximumSalary")}
          </Space.Compact>
          {say("profile-salary", salaryError)}
        </div>
        <div className="flex flex-col gap-1.5">
          <label className={label} htmlFor="profile-city">
            {t("preferredCity")}
          </label>
          {cityPicker(
            "profile-city",
            intention,
            (v) => update(v),
            () => touch("city"),
            cityError,
          )}
          {say("profile-city", cityError)}
        </div>
        <div className="flex flex-col gap-1.5">
          <label className={label} htmlFor="profile-jobSeekingStatus">
            {t("jobSeekingStatus")}
          </label>
          <Select
            id="profile-jobSeekingStatus"
            {...invalid("profile-jobSeekingStatus", statusError)}
            value={intention.jobSeekingStatus || undefined}
            options={JOB_SEEKING_STATUSES.map((s) => ({
              value: s,
              label: t(s),
            }))}
            onChange={(jobSeekingStatus) => update({ jobSeekingStatus })}
            onBlur={() => touch("jobSeekingStatus")}
          />
          {say("profile-jobSeekingStatus", statusError)}
        </div>
        <div className="flex flex-wrap gap-2 border-0 border-t border-solid border-[#F1F2F4] pt-6 sm:col-span-2">
          <Button type="primary" htmlType="submit" disabled={!intentionChanged}>
            {t("saveChanges")}
          </Button>
          <Button
            htmlType="button"
            onClick={() => {
              setIntention(savedIntention);
              intentionTouched.reset();
              setEditIntention(false);
            }}
          >
            {t("cancel")}
          </Button>
        </div>
      </Form>
    );
  };

  const name = loadedBasic?.fullName || email || "";
  const salary = jobIntention
    ? formatSalary({ ...jobIntention, salaryPeriod: null }, lang)
    : "";

  /** One label/value pair of a read-only summary. */
  const fact = (term: MessageKey, value: ReactNode, wide = false) => (
    <div
      className={`border-0 border-t border-solid border-[#EEF1F6] py-4 ${wide ? "sm:col-span-2" : ""}`}
    >
      <dt className="text-[13px] text-[#64748B]">{t(term)}</dt>
      <dd className="m-0 mt-1 text-[17px] font-semibold break-words">
        {value || (
          <span className="font-normal text-[#94A3B8]">{t("notFilled")}</span>
        )}
      </dd>
    </div>
  );

  const tile = (term: MessageKey, value: string, green = false) => (
    <div
      className={`rounded-xl p-[18px] ${green ? "bg-[#E6F6F4]" : "bg-[#EEF3FF]"}`}
    >
      <dt className="text-xs text-[#374151]">{t(term)}</dt>
      <dd
        className={`m-0 mt-1.5 font-[family-name:var(--font-display)] text-lg font-bold break-words ${green ? "text-[#065F46]" : ""}`}
      >
        {value || (
          <span className="font-sans text-base font-normal text-[#94A3B8]">
            {t("notFilled")}
          </span>
        )}
      </dd>
    </div>
  );

  const basicSummary = (b: BasicInfo) => (
    <dl className="m-0 grid sm:grid-cols-2 sm:gap-x-6">
      {fact("fullName", b.fullName)}
      {fact("emailAddress", email)}
      {fact("whatsappNumber", b.whatsapp)}
      {fact("location", b.city && `${b.city}, ${b.province}`)}
      {fact(
        "linkedinUrl",
        b.linkedinUrl ? (
          <a href={b.linkedinUrl} target="_blank" rel="noreferrer">
            {b.linkedinUrl}
          </a>
        ) : (
          ""
        ),
        true,
      )}
    </dl>
  );

  const intentionSummary = (j: IntentionForm) => (
    <dl className="m-0 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {tile("position", j.expectedRole)}
      {tile("expectedSalary", jobIntention ? salary : "")}
      {tile("preferredCity", j.city && `${j.city}, ${j.province}`)}
      {tile(
        "status",
        j.jobSeekingStatus && t(j.jobSeekingStatus),
        j.jobSeekingStatus === "lookingForAJob",
      )}
    </dl>
  );

  const emptyJobs = (message: MessageKey) => (
    <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-dashed border-[#D9DCE1] px-6 py-5">
      <span className="text-sm text-[#64748B]">{t(message)}</span>
      <Link
        to={`/${lang}/jobs`}
        className="inline-flex h-10 items-center rounded-[10px] border border-solid border-[#1E3A8A] px-4 text-sm font-semibold text-[#1E3A8A] no-underline hover:bg-[#EEF3FF]"
      >
        {t("findJobs")}
      </Link>
    </div>
  );

  const savedJobsPanel = () => {
    if (savedJobs === null) {
      return <Alert type="error" showIcon title={t("couldNotLoadSavedJobs")} />;
    }
    if (savedJobs.length === 0) return emptyJobs("noSavedJobsYet");
    return (
      <ul className="m-0 list-none p-0">
        {savedJobs.map((job) => (
          <SavedJobRow key={job.id} job={job} />
        ))}
      </ul>
    );
  };

  const applicationsPanel = () => {
    if (applications === null) {
      return (
        <Alert type="error" showIcon title={t("couldNotLoadApplications")} />
      );
    }
    const total = APPLICATION_STATUSES.reduce(
      (sum, s) => sum + applications[s],
      0,
    );
    return (
      <>
        <ul className="m-0 grid list-none gap-2 p-0 sm:grid-cols-2">
          {APPLICATION_STATUSES.map((s) => (
            <li key={s}>
              <Link
                to={`/${lang}/applications?status=${s}`}
                className="flex items-center justify-between gap-3 rounded-[10px] border border-solid border-[#EEF1F6] px-4 py-3 text-ink no-underline hover:border-[#BFD3FE]"
              >
                <span
                  className={`rounded-full px-2.5 py-1 text-xs font-semibold ${STATUS_STYLE[s]}`}
                >
                  {t(STATUS_KEY[s])}
                </span>
                <span className="text-xl font-bold tabular-nums">
                  {applications[s]}
                </span>
              </Link>
            </li>
          ))}
        </ul>
        {total === 0 ? (
          emptyJobs("noApplicationsYet")
        ) : (
          <Link
            to={`/${lang}/applications`}
            className="self-start text-sm font-semibold text-[#1E3A8A] no-underline hover:underline"
          >
            {t("viewMyApplications")} <span aria-hidden>→</span>
          </Link>
        )}
      </>
    );
  };

  const statTile = (
    label: MessageKey,
    value: string | number,
    to: string,
    color: string,
  ) => (
    <Link
      key={label}
      to={`/${lang}${to}`}
      className={`flex flex-col-reverse rounded-xl border-0 border-t-[3px] border-solid bg-[#F7F8FC] px-3 pt-2.5 pb-3 text-ink no-underline hover:bg-[#EEF3FF] ${color}`}
    >
      <span className="text-[13px] text-[#64748B]">{t(label)}</span>
      <span className="font-[family-name:var(--font-display)] text-[28px] font-bold tabular-nums">
        {value}
      </span>
    </Link>
  );

  const growthPanel = () =>
    learning === null ? (
      <Alert type="error" showIcon title={t("somethingWentWrong")} />
    ) : (
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {statTile(
          "chaptersCompleted",
          learning.chapters,
          "/classes",
          "border-[#0D9488]",
        )}
        {statTile(
          "classesCompleted",
          learning.classes,
          "/classes",
          "border-[#0D9488]",
        )}
        {statTile(
          "resumeVersions",
          version,
          "/cv-editor/history",
          "border-[#D97706]",
        )}
        {statTile(
          "resumeCompleteness",
          `${percent}%`,
          "/cv-editor",
          "border-[#1E3A8A]",
        )}
      </div>
    );

  /** A profile section: title, Edit button while summarised, body. */
  const section = (
    id: (typeof SECTIONS)[number],
    body: ReactNode,
    edit?: {
      open: boolean;
      onEdit: () => void;
      intent: string;
      empty: boolean;
    },
  ) => (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className="flex scroll-mt-28 flex-col gap-5 rounded-2xl bg-white p-6 md:px-8 md:py-7 lg:scroll-mt-[88px]"
    >
      <div className="flex items-center justify-between gap-4">
        <h2
          id={`${id}-title`}
          className="m-0 font-[family-name:var(--font-display)]! text-[26px] leading-tight font-bold tracking-[-0.02em]"
        >
          {t(id)}
        </h2>
        {edit && !edit.open && (
          <button
            type="button"
            aria-label={`${t(edit.empty ? "add" : "edit")} ${t(id)}`}
            onClick={edit.onEdit}
            className={primaryButton}
          >
            {t(edit.empty ? "add" : "edit")}
          </button>
        )}
      </div>
      {edit && saved(edit.intent) && !edit.open && (
        <Alert type="success" showIcon title={t("saved")} />
      )}
      {body}
    </section>
  );

  return (
    <ConfigProvider
      theme={{
        token: {
          colorPrimary: "#1E3A8A",
          borderRadius: 10,
          controlHeight: 44,
        },
      }}
    >
      <main className="plain-headings flex w-full flex-col text-ink">
        <section className="hero-wash">
          <div className="page-wrap px-gutter pt-9">
            <div className="flex flex-col gap-7">
              <div className="flex flex-wrap items-center justify-between gap-6">
                <div className="flex min-w-0 items-center gap-6">
                  <div
                    aria-hidden="true"
                    className="flex h-[88px] w-[88px] flex-none items-center justify-center rounded-2xl bg-[#1E3A8A] font-[family-name:var(--font-display)] text-[32px] font-semibold text-white"
                  >
                    {initials(name)}
                  </div>
                  <div className="flex min-w-0 flex-col gap-2">
                    <h1 className="m-0 truncate font-[family-name:var(--font-display)] text-[38px] leading-[1.05] font-semibold tracking-[-0.02em]">
                      {name}
                    </h1>
                    {/* Without a name the heading already shows the email. */}
                    {(jobIntention || name !== email) && (
                      <p className="m-0 text-[17px] text-[#475569]">
                        {jobIntention ? (
                          <>
                            {rolePrefix}
                            <span className="font-[family-name:var(--font-serif)] text-[21px] text-[#1E3A8A] italic">
                              {jobIntention.expectedRole}
                            </span>
                            {roleSuffix} · {jobIntention.city}
                          </>
                        ) : (
                          email
                        )}
                      </p>
                    )}
                  </div>
                </div>
                {jobIntention && (
                  <span
                    className={`rounded-full px-3 py-2 text-[13px] font-bold ${jobIntention.jobSeekingStatus === "lookingForAJob" ? "bg-[#D1FAE5] text-[#065F46]" : "border border-solid border-[#E2E8F0] bg-white text-[#334155]"}`}
                  >
                    {t(jobIntention.jobSeekingStatus)}
                  </span>
                )}
              </div>
              <nav
                aria-label={t("myProfile")}
                className="flex gap-8 overflow-x-auto"
              >
                {SECTIONS.map((id) => (
                  <a
                    key={id}
                    href={`#${id}`}
                    aria-current={id === activeSection ? "true" : undefined}
                    onClick={() => setActiveSection(id)}
                    className={`flex h-12 flex-none items-center border-0 border-b-[3px] border-solid text-[15px] whitespace-nowrap no-underline hover:text-ink ${id === activeSection ? "border-[#1E3A8A] font-semibold text-ink" : "border-transparent text-[#64748B]"}`}
                  >
                    {t(id)}
                  </a>
                ))}
              </nav>
            </div>
          </div>
        </section>

        <div className="page-wrap px-gutter py-7">
          <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
            <div className="flex min-w-0 flex-col gap-5">
              {section(
                "basicInformation",
                editBasic ? basicPanel() : basicSummary(savedBasic),
                {
                  open: editBasic,
                  onEdit: () => setEditBasic(true),
                  intent: "saveBasicInfo",
                  empty: !loadedBasic,
                },
              )}
              {section(
                "jobIntention",
                editIntention
                  ? intentionPanel()
                  : intentionSummary(savedIntention),
                {
                  open: editIntention,
                  onEdit: () => setEditIntention(true),
                  intent: "saveJobIntention",
                  empty: !jobIntention,
                },
              )}
              {section("myApplications", applicationsPanel())}
              {section("growthRecord", growthPanel())}
              {section("savedJobs", savedJobsPanel())}
            </div>

            <aside className="flex flex-col gap-5">
              <CompletenessBar percent={percent} missing={missing} />

              {jobs.length > 0 && (
                <section
                  aria-labelledby="recommended-title"
                  className="flex flex-col rounded-2xl bg-white p-[22px]"
                >
                  <h2 id="recommended-title" className={`${eyebrow} mb-2`}>
                    {t("recommendedJobs")}
                  </h2>
                  {jobs.map((job) => (
                    <Link
                      key={job.id}
                      to={jobDetailLink(lang, job.id, "")}
                      className="border-0 border-t border-solid border-[#EEF1F6] py-2.5 text-sm text-ink no-underline hover:text-[#1E3A8A]"
                    >
                      <strong className="font-semibold">{job.title}</strong>
                      <br />
                      <span className="text-[13px] text-[#64748B]">
                        {job.company.name} · {formatSalary(job, lang)}
                      </span>
                    </Link>
                  ))}
                  <Link
                    to={{
                      pathname: `/${lang}/jobs`,
                      search: `?q=${encodeURIComponent(jobIntention?.expectedRole ?? "")}`,
                    }}
                    className="border-0 border-t border-solid border-[#EEF1F6] pt-2.5 text-sm font-semibold text-[#1E3A8A] no-underline hover:underline"
                  >
                    {t("viewAll")} <span aria-hidden>→</span>
                  </Link>
                </section>
              )}

              <Form method="post" action="/api/auth/logout">
                <input
                  type="hidden"
                  name="redirectTo"
                  value={`/${lang}/login`}
                />
                <button
                  type="submit"
                  className="flex h-11 cursor-pointer items-center gap-2 rounded-[10px] border border-solid border-[#D9DCE1] bg-white px-4 text-sm font-semibold text-[#B42318] hover:border-[#B42318] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A]"
                >
                  <svg
                    aria-hidden
                    viewBox="0 0 20 20"
                    className="h-4 w-4"
                    fill="currentColor"
                  >
                    <path d="M3 4.5A1.5 1.5 0 014.5 3h5a1 1 0 010 2H5v10h4.5a1 1 0 110 2h-5A1.5 1.5 0 013 15.5v-11zm9.3 1.8a1 1 0 011.4 0l3 3a1 1 0 010 1.4l-3 3a1 1 0 01-1.4-1.4l1.3-1.3H8a1 1 0 110-2h5.6l-1.3-1.3a1 1 0 010-1.4z" />
                  </svg>
                  {t("logOut")}
                </button>
              </Form>
            </aside>
          </div>
        </div>
      </main>
    </ConfigProvider>
  );
}
