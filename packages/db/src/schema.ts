import { sql } from "drizzle-orm";
import {
  check,
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";

import {
  APPLICATION_STATUSES,
  INTERVIEW_FORMATS,
  INTERVIEW_RESULTS,
  INTERVIEW_STATES,
  JOB_ORIGINS,
  JOB_STATUSES,
  JOB_TYPES,
  MESSAGE_TYPES,
  SALARY_PERIODS,
  WORK_TYPES,
  type EducationLevel,
  type LanguageRequirement,
  type TimeZone,
} from "./types";

export const users = sqliteTable("users", {
  id: text("id").primaryKey(),
  email: text("email").unique(),
  phone: text("phone").unique(),
  emailVerifiedAt: integer("email_verified_at", { mode: "timestamp_ms" }),
  preferredLang: text("preferred_lang").notNull().default("en"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
});

export const otpChallenges = sqliteTable(
  "otp_challenges",
  {
    id: text("id").primaryKey(),
    channel: text("channel", { enum: ["email"] }).notNull(),
    target: text("target").notNull(),
    codeHash: text("code_hash").notNull(),
    attempts: integer("attempts").notNull().default(0),
    maxAttempts: integer("max_attempts").notNull().default(5),
    expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
    consumedAt: integer("consumed_at", { mode: "timestamp_ms" }),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    index("otp_challenges_channel_target_created_idx").on(
      table.channel,
      table.target,
      table.createdAt,
    ),
  ],
);

export const sessions = sqliteTable(
  "sessions",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    revokedAt: integer("revoked_at", { mode: "timestamp_ms" }),
  },
  (table) => [index("sessions_user_id_idx").on(table.userId)],
);

export const resumes = sqliteTable("resumes", {
  userId: text("user_id")
    .primaryKey()
    .references(() => users.id, { onDelete: "cascade" }),
  content: text("content").notNull(),
  jobIntention: text("job_intention"),
  version: integer("version").notNull().default(0),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
});

export const resumeVersions = sqliteTable(
  "resume_versions",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    number: integer("number").notNull(),
    content: text("content").notNull(),
    completeness: integer("completeness").notNull(),
    change: text("change").notNull(),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    uniqueIndex("resume_versions_user_number_uq").on(
      table.userId,
      table.number,
    ),
  ],
);

export const companies = sqliteTable("companies", {
  id: text("id").primaryKey(),
  name: text("name").notNull(),
  industry: text("industry").notNull(),
  size: text("size"),
  province: text("province").notNull(),
  city: text("city").notNull(),
  // Storage-neutral object key, shared by bundled assets and a future R2 bucket.
  logoKey: text("logo_key"),
  descriptionId: text("description_id"),
  descriptionEn: text("description_en"),
  websiteUrl: text("website_url"),
  sourceUrl: text("source_url").notNull(),
  collectedOn: text("collected_on").notNull(),
  collector: text("collector").notNull(),
});

// Employer accounts are deliberately separate from seeker `users` and use
// their own session table/cookie. A person can hold both accounts with the
// same email without either session granting access to the other side.
export const employerUsers = sqliteTable("employer_users", {
  id: text("id").primaryKey(),
  email: text("email").notNull().unique(),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
});

export const employerSessions = sqliteTable(
  "employer_sessions",
  {
    id: text("id").primaryKey(),
    employerUserId: text("employer_user_id")
      .notNull()
      .references(() => employerUsers.id, { onDelete: "cascade" }),
    expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    revokedAt: integer("revoked_at", { mode: "timestamp_ms" }),
  },
  (table) => [index("employer_sessions_user_id_idx").on(table.employerUserId)],
);

export const jobs = sqliteTable(
  "jobs",
  {
    id: text("id").primaryKey(),
    companyId: text("company_id")
      .notNull()
      .references(() => companies.id),
    titleId: text("title_id").notNull(),
    titleEn: text("title_en"),
    responsibilitiesId: text("responsibilities_id").notNull(),
    responsibilitiesEn: text("responsibilities_en"),
    requirementsId: text("requirements_id").notNull(),
    requirementsEn: text("requirements_en"),
    skills: text("skills", { mode: "json" })
      .$type<string[]>()
      .notNull()
      .default(sql`'[]'`),
    province: text("province").notNull(),
    city: text("city").notNull(),
    workAddress: text("work_address"),
    jobType: text("job_type", { enum: JOB_TYPES }).notNull(),
    workType: text("work_type", { enum: WORK_TYPES }).notNull(),
    // Typed arrays retain alternative degrees and each language's proficiency.
    educationLevels: text("education_levels", { mode: "json" })
      .$type<EducationLevel[]>()
      .notNull()
      .default(sql`'[]'`),
    languageRequirements: text("language_requirements", { mode: "json" })
      .$type<LanguageRequirement[]>()
      .notNull()
      .default(sql`'[]'`),
    experienceMinYears: integer("experience_min_years"),
    experienceMaxYears: integer("experience_max_years"),
    headcount: integer("headcount"),
    salaryMin: integer("salary_min_idr"),
    salaryMax: integer("salary_max_idr"),
    salaryPeriod: text("salary_period", { enum: SALARY_PERIODS }),
    // Sanitized HTML from the employer editor. When set, requirementsId holds
    // its plain text for search; null means an older, plain-text job.
    description: text("description"),
    deadline: text("deadline"), // Last day to apply (YYYY-MM-DD), Jakarta time.
    postedAt: text("posted_at"), // ISO date (YYYY-MM-DD), distinct from collectedOn.
    status: text("status", { enum: JOB_STATUSES }),
    origin: text("origin", { enum: JOB_ORIGINS }).notNull().default("seed"),
    employerUserId: text("employer_user_id").references(
      () => employerUsers.id,
      { onDelete: "set null" },
    ),
    sourceUrl: text("source_url").notNull(),
    collectedOn: text("collected_on").notNull(),
    collector: text("collector").notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }),
  },
  (table) => [
    index("jobs_company_idx").on(table.companyId),
    index("jobs_region_idx").on(table.province, table.city),
    index("jobs_type_idx").on(table.jobType),
    index("jobs_posted_idx").on(table.postedAt, table.collectedOn, table.id),
    index("jobs_employer_user_idx").on(table.employerUserId),
    check(
      "jobs_salary_bounds",
      sql`(${table.salaryMin} IS NULL OR ${table.salaryMin} > 0)
        AND (${table.salaryMax} IS NULL OR ${table.salaryMax} > 0)
        AND (${table.salaryMin} IS NULL OR ${table.salaryMax} IS NULL OR ${table.salaryMin} <= ${table.salaryMax})`,
    ),
    check(
      "jobs_experience_bounds",
      sql`(${table.experienceMinYears} IS NULL AND ${table.experienceMaxYears} IS NULL)
        OR (${table.experienceMinYears} IS NOT NULL AND ${table.experienceMaxYears} IS NOT NULL
          AND ${table.experienceMinYears} >= 0 AND ${table.experienceMinYears} <= ${table.experienceMaxYears})`,
    ),
  ],
);

// A row means the chapter is done; undo deletes it. Class ids live in
// app/classes/catalog.server.ts, so they are checked in code, not by FK.
export const chapterProgress = sqliteTable(
  "chapter_progress",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    classId: text("class_id").notNull(),
    chapter: integer("chapter").notNull(),
    completedAt: integer("completed_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.classId, table.chapter] }),
  ],
);

export const savedJobs = sqliteTable(
  "saved_jobs",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    jobId: text("job_id")
      .notNull()
      .references(() => jobs.id, { onDelete: "cascade" }),
    savedAt: integer("saved_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.jobId] }),
    index("saved_jobs_user_saved_at_idx").on(
      table.userId,
      table.savedAt,
      table.jobId,
    ),
    index("saved_jobs_job_idx").on(table.jobId),
  ],
);

export const applications = sqliteTable(
  "applications",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    jobId: text("job_id")
      .notNull()
      .references(() => jobs.id, { onDelete: "cascade" }),
    // Snapshot: the résumé version the employer sees, frozen at apply time.
    resumeVersionId: text("resume_version_id").references(
      () => resumeVersions.id,
    ),
    status: text("status", { enum: APPLICATION_STATUSES })
      .notNull()
      .default("delivered"),
    messageToEmployer: text("message_to_employer"),
    // P1 attachment upload; storage-neutral object key like companies.logoKey.
    attachmentKey: text("attachment_key"),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    // Duplicate block (F21): one application per user per job.
    uniqueIndex("applications_user_job_uq").on(table.userId, table.jobId),
    index("applications_user_created_idx").on(table.userId, table.createdAt),
    index("applications_job_idx").on(table.jobId),
  ],
);

export const messages = sqliteTable(
  "messages",
  {
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    applicationId: text("application_id").references(() => applications.id, {
      onDelete: "cascade",
    }),
    type: text("type", { enum: MESSAGE_TYPES }).notNull(),
    title: text("title").notNull(),
    body: text("body").notNull(),
    // Interview messages carry { time, format, state } here.
    payload: text("payload", { mode: "json" }),
    readAt: integer("read_at", { mode: "timestamp_ms" }),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [
    index("messages_user_type_read_idx").on(
      table.userId,
      table.type,
      table.readAt,
    ),
    index("messages_application_idx").on(table.applicationId),
  ],
);

// One row per application: a new schedule updates it.
export const interviews = sqliteTable("interviews", {
  applicationId: text("application_id")
    .primaryKey()
    .references(() => applications.id, { onDelete: "cascade" }),
  scheduledAt: integer("scheduled_at", { mode: "timestamp_ms" }).notNull(),
  zone: text("zone").$type<TimeZone>().notNull(),
  format: text("format", { enum: INTERVIEW_FORMATS }).notNull(),
  meetingLink: text("meeting_link"),
  address: text("address"),
  contactNote: text("contact_note"),
  message: text("message"),
  state: text("state", { enum: INTERVIEW_STATES })
    .notNull()
    .default("scheduled"),
  result: text("result", { enum: INTERVIEW_RESULTS })
    .notNull()
    .default("pending"),
  createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
});

// A row means the company paid once and its team sees the seeker's contact.
export const contactUnlocks = sqliteTable(
  "contact_unlocks",
  {
    companyId: text("company_id")
      .notNull()
      .references(() => companies.id, { onDelete: "cascade" }),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    // Tells the request that created the row, so only that one is charged.
    requestId: text("request_id").notNull(),
    cost: integer("cost").notNull(),
    createdAt: integer("created_at", { mode: "timestamp_ms" }).notNull(),
  },
  (table) => [primaryKey({ columns: [table.companyId, table.userId] })],
);

// shortcut: a bare balance per employer account; replace with the membership
// quota ledger once it exists. No row yet means the starting balance.
export const employerPoints = sqliteTable("employer_points", {
  employerUserId: text("employer_user_id")
    .primaryKey()
    .references(() => employerUsers.id, { onDelete: "cascade" }),
  balance: integer("balance").notNull(),
});

// shortcut: how many positions an employer may still publish; replace with the
// membership quota ledger, like employer_points. No row yet means the starting quota.
export const employerQuotas = sqliteTable(
  "employer_quotas",
  {
    employerUserId: text("employer_user_id")
      .primaryKey()
      .references(() => employerUsers.id, { onDelete: "cascade" }),
    publishes: integer("publishes").notNull(),
  },
  // Publishing without quota fails here and rolls the whole batch back.
  (table) => [check("employer_quotas_publishes", sql`${table.publishes} >= 0`)],
);

export type UserRecord = typeof users.$inferSelect;
export type EmployerUserRecord = typeof employerUsers.$inferSelect;
export type EmployerSessionRecord = typeof employerSessions.$inferSelect;
export type OtpChallengeRecord = typeof otpChallenges.$inferSelect;
export type SessionRecord = typeof sessions.$inferSelect;
export type ResumeRecord = typeof resumes.$inferSelect;
export type ResumeVersionRecord = typeof resumeVersions.$inferSelect;
export type ApplicationRecord = typeof applications.$inferSelect;
export type InterviewRecord = typeof interviews.$inferSelect;
export type MessageRecord = typeof messages.$inferSelect;
