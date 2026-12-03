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
import { useState, type KeyboardEvent } from "react";
import { data, Form, Link, useActionData, useLoaderData } from "react-router";

import { REGIONS } from "../data/regions";
import { createDb } from "../db/index.server";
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

export function meta({ params }: Route.MetaArgs) {
  const lang = isLang(params.lang) ? params.lang : DEFAULT_LANG;
  return [{ title: translate(lang, "myProfile") }];
}

export async function loader({ request, params }: Route.LoaderArgs) {
  const user = await requirePageUser(request, params.lang);
  const { content, jobIntention, version } = await getResume(
    createDb(env.DB),
    user.id,
  );
  const { percent, missing } = completeness(content, jobIntention);
  return {
    email: user.email,
    basic: content.basicInformation as BasicInfo | null,
    jobIntention,
    version,
    percent,
    missing,
  };
}

export async function action({ request, params }: Route.ActionArgs) {
  const user = await requirePageUser(request, params.lang);
  const bad = (intent: string) =>
    data(
      { intent, errors: { form: { key: "somethingWentWrong" as const } } },
      { status: 400 },
    );
  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return bad("");
  }
  const intent = String(form.get("intent"));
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

const TABS = [
  "basicInformation",
  "jobIntention",
  "myApplications",
] as const satisfies readonly MessageKey[];
type Tab = (typeof TABS)[number];

const CITY_OPTIONS = Object.entries(REGIONS).map(([province, cities]) => ({
  value: province,
  label: province,
  children: cities.map((city) => ({ value: city, label: city })),
}));

const label = "text-sm font-bold text-[#374151]";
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

export default function Profile() {
  const {
    email,
    basic: loadedBasic,
    jobIntention,
    version,
    percent,
    missing,
  } = useLoaderData<typeof loader>();
  const result = useActionData<typeof action>();
  const t = useT();
  const lang = useLang();
  const [tab, setTab] = useState<Tab>("basicInformation");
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
    }
  }
  const intentionKey = JSON.stringify(jobIntention);
  const [seenIntention, setSeenIntention] = useState(intentionKey);
  if (seenIntention !== intentionKey) {
    setSeenIntention(intentionKey);
    setIntention(jobIntention ?? BLANK_INTENTION);
    intentionTouched.reset();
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

  const onTabKey = (event: KeyboardEvent) => {
    const step =
      event.key === "ArrowDown" ? 1 : event.key === "ArrowUp" ? -1 : 0;
    if (!step) return;
    event.preventDefault();
    const next = TABS[(TABS.indexOf(tab) + step + TABS.length) % TABS.length];
    setTab(next);
    document.getElementById(`tab-${next}`)?.focus();
  };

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
        {saved("saveBasicInfo") && (
          <Alert
            className="sm:col-span-2"
            type="success"
            showIcon
            title={t("saved")}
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
        {saved("saveJobIntention") && (
          <Alert
            className="sm:col-span-2"
            type="success"
            showIcon
            title={t("saved")}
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
            }}
          >
            {t("cancel")}
          </Button>
        </div>
      </Form>
    );
  };

  const panels: Record<Tab, () => React.ReactNode> = {
    basicInformation: basicPanel,
    jobIntention: intentionPanel,
    myApplications: () => (
      // shortcut: empty until the applications API (Rafi, W3) exists.
      <p className="m-0 text-[#6B7280]">{t("noApplicationsYet")}</p>
    ),
  };

  const name = loadedBasic?.fullName || email || "";

  return (
    <ConfigProvider
      theme={{
        token: {
          colorPrimary: "#E8392B",
          borderRadius: 12,
          controlHeight: 44,
        },
      }}
    >
      <main className="mx-auto flex max-w-[1240px] flex-col gap-6 px-5 py-10 text-[#1F2937]">
        <section className="flex flex-col gap-5 rounded-[20px] bg-white p-6 sm:flex-row sm:items-center sm:justify-between md:px-8">
          <div className="flex items-center gap-4">
            <div
              aria-hidden="true"
              className="flex h-16 w-16 flex-none items-center justify-center rounded-full bg-[#1F2937] text-xl font-extrabold text-white"
            >
              {initials(name)}
            </div>
            <div className="flex min-w-0 flex-col gap-0.5">
              <h1 className="m-0 truncate text-2xl leading-tight font-extrabold tracking-tight">
                {name}
              </h1>
              <span className="truncate text-sm text-[#6B7280]">{email}</span>
            </div>
          </div>
          <Form method="post" action="/api/auth/logout">
            <input type="hidden" name="redirectTo" value={`/${lang}/login`} />
            <button
              type="submit"
              className="flex cursor-pointer items-center gap-2 rounded-full border border-solid border-[#D9DCE1] bg-white px-4 py-2 text-sm font-bold text-[#374151] hover:border-[#B42318] hover:text-[#B42318] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1F2937]"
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
        </section>

        <div className="grid gap-6 md:grid-cols-[300px_1fr] md:items-start">
          <aside className="flex flex-col gap-4">
            <div
              role="tablist"
              aria-orientation="vertical"
              aria-label={t("myProfile")}
              onKeyDown={onTabKey}
              className="flex flex-col gap-1 rounded-[20px] bg-white p-2"
            >
              {TABS.map((id) => {
                const selected = tab === id;
                return (
                  <button
                    key={id}
                    id={`tab-${id}`}
                    type="button"
                    role="tab"
                    aria-selected={selected}
                    aria-controls={`panel-${id}`}
                    tabIndex={selected ? 0 : -1}
                    onClick={() => setTab(id)}
                    className={`min-h-11 w-full cursor-pointer rounded-xl border-0 px-4 py-2.5 text-left text-[15px] focus-visible:outline-2 focus-visible:outline-[#1F2937] ${
                      selected
                        ? "bg-[#F4F5F7] font-bold text-[#1F2937]"
                        : "bg-transparent font-medium text-[#374151] hover:bg-[#F4F5F7]"
                    }`}
                  >
                    {t(id)}
                  </button>
                );
              })}
            </div>

            <CompletenessBar percent={percent} missing={missing} />
            <Link
              to={`/${lang}/cv-editor`}
              className="text-sm font-bold text-[#1F2937]"
            >
              {t("completeYourResume")}
            </Link>
          </aside>

          <section
            id={`panel-${tab}`}
            role="tabpanel"
            aria-labelledby={`tab-${tab}`}
            className="rounded-[20px] bg-white p-6 md:p-8"
          >
            <h2 className="mt-0 mb-6 text-xl font-extrabold tracking-tight">
              {t(tab)}
            </h2>
            {panels[tab]()}
          </section>
        </div>
      </main>
    </ConfigProvider>
  );
}
