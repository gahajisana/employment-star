// Resume service: the only code that touches the resumes / resume_versions
// tables. Pages and API routes are thin wrappers over these functions.
import { and, desc, eq } from "drizzle-orm";

import type { AppDb } from "@employment-star/db";
import { resumes, resumeVersions } from "@employment-star/db/schema";
import type { JobIntention } from "../profile/job-intention";
import { validateJobIntention } from "../profile/job-intention";
import { canApply, completeness, type CompletenessPart } from "./completeness";
import { validateSection, type SectionErrors } from "./sections";
import {
  EMPTY_RESUME,
  isListSection,
  type ResumeContent,
  type SectionId,
} from "./types";

export type VersionChange =
  | { kind: "section"; section: SectionId; cleared: boolean }
  | { kind: "restore"; from: number };

type Completeness = { percent: number; missing: CompletenessPart[] };

export type SaveResult =
  | { ok: true; version: number; completeness: Completeness; changed: boolean }
  | { ok: false; status: 400; errors: SectionErrors }
  | { ok: false; status: 409 }
  | { ok: false; status: 404 };

type IntentionErrors = Extract<
  ReturnType<typeof validateJobIntention>,
  { ok: false }
>["errors"];

type State = {
  content: ResumeContent;
  jobIntention: JobIntention | null;
  version: number;
  updatedAt: Date | null;
};

// Rows written before a section existed still load; bad JSON must not crash a read.
function parseContent(json: string): ResumeContent {
  try {
    return { ...EMPTY_RESUME, ...JSON.parse(json) };
  } catch {
    return EMPTY_RESUME;
  }
}

function parseJson<T>(json: string | null): T | null {
  if (!json) return null;
  try {
    return JSON.parse(json) as T;
  } catch {
    return null;
  }
}

export async function getResume(db: AppDb, userId: string): Promise<State> {
  const [row] = await db
    .select()
    .from(resumes)
    .where(eq(resumes.userId, userId))
    .limit(1);
  if (!row)
    return {
      content: EMPTY_RESUME,
      jobIntention: null,
      version: 0,
      updatedAt: null,
    };
  return {
    content: parseContent(row.content),
    jobIntention: parseJson<JobIntention>(row.jobIntention),
    version: row.version,
    updatedAt: row.updatedAt,
  };
}

const isUniqueError = (e: unknown): boolean => {
  for (let err = e as Error | undefined, i = 0; err && i < 4; i++) {
    if (/UNIQUE constraint failed/i.test(String(err.message))) return true;
    err = err.cause as Error | undefined;
  }
  return false;
};

/** Appends version `current.version + 1`. The unique (user_id, number) index is the real stale-tab guard. */
async function writeVersion(
  db: AppDb,
  userId: string,
  current: State,
  content: ResumeContent,
  change: VersionChange,
): Promise<SaveResult> {
  const result = completeness(content, current.jobIntention);
  const version = current.version + 1;
  const now = new Date();
  const json = JSON.stringify(content);
  try {
    // Insert first: the test shim's batch is not transactional, so a lost race
    // must fail before the resume row is touched.
    await db.batch([
      db.insert(resumeVersions).values({
        id: crypto.randomUUID(),
        userId,
        number: version,
        content: json,
        completeness: result.percent,
        change: JSON.stringify(change),
        createdAt: now,
      }),
      db
        .insert(resumes)
        .values({ userId, content: json, version, updatedAt: now })
        .onConflictDoUpdate({
          target: resumes.userId,
          set: { content: json, version, updatedAt: now },
        }),
    ]);
  } catch (e) {
    if (isUniqueError(e)) return { ok: false, status: 409 };
    throw e;
  }
  return { ok: true, version, completeness: result, changed: true };
}

/** Shared by save and restore: stale check, no-op check, write. */
async function commit(
  db: AppDb,
  userId: string,
  baseVersion: number,
  next: (current: State) => ResumeContent,
  change: VersionChange,
): Promise<SaveResult> {
  const current = await getResume(db, userId);
  if (baseVersion !== current.version) return { ok: false, status: 409 };
  const content = next(current);
  if (JSON.stringify(content) === JSON.stringify(current.content))
    return {
      ok: true,
      version: current.version,
      completeness: completeness(current.content, current.jobIntention),
      changed: false,
    };
  return writeVersion(db, userId, current, content, change);
}

export async function saveSection(
  db: AppDb,
  userId: string,
  section: SectionId,
  input: unknown,
  baseVersion: number,
): Promise<SaveResult> {
  let value: ResumeContent[SectionId];
  if (input === null) {
    if (isListSection(section))
      return {
        ok: false,
        status: 400,
        errors: { form: { key: "somethingWentWrong" } },
      };
    value = null;
  } else {
    const r = validateSection(section, input);
    if (!r.ok) return { ok: false, status: 400, errors: r.errors };
    value = r.value;
  }
  const cleared =
    value === null ||
    (typeof value === "object" &&
      "entries" in value &&
      value.entries.length === 0 &&
      !value.none);
  return commit(
    db,
    userId,
    baseVersion,
    (current) => ({ ...current.content, [section]: value }),
    { kind: "section", section, cleared },
  );
}

async function findVersion(db: AppDb, userId: string, number: number) {
  if (!Number.isInteger(number) || number < 1) return null;
  const [row] = await db
    .select()
    .from(resumeVersions)
    .where(
      and(eq(resumeVersions.userId, userId), eq(resumeVersions.number, number)),
    )
    .limit(1);
  return row ?? null;
}

export async function restoreVersion(
  db: AppDb,
  userId: string,
  number: number,
  baseVersion: number,
): Promise<SaveResult> {
  const row = await findVersion(db, userId, number);
  if (!row) return { ok: false, status: 404 };
  return commit(db, userId, baseVersion, () => parseContent(row.content), {
    kind: "restore",
    from: number,
  });
}

export async function saveJobIntention(
  db: AppDb,
  userId: string,
  input: unknown,
): Promise<
  | { ok: true; completeness: Completeness }
  | { ok: false; status: 400; errors: IntentionErrors }
> {
  const r = validateJobIntention(input);
  if (!r.ok) return { ok: false, status: 400, errors: r.errors };
  const json = JSON.stringify(r.value);
  const now = new Date();
  await db
    .insert(resumes)
    .values({
      userId,
      content: JSON.stringify(EMPTY_RESUME),
      jobIntention: json,
      version: 0,
      updatedAt: now,
    })
    .onConflictDoUpdate({
      target: resumes.userId,
      set: { jobIntention: json, updatedAt: now },
    });
  const { content } = await getResume(db, userId);
  return { ok: true, completeness: completeness(content, r.value) };
}

export async function listVersions(
  db: AppDb,
  userId: string,
  limit = 10,
): Promise<
  {
    number: number;
    createdAt: Date;
    change: VersionChange;
    completeness: number;
  }[]
> {
  const rows = await db
    .select()
    .from(resumeVersions)
    .where(eq(resumeVersions.userId, userId))
    .orderBy(desc(resumeVersions.number))
    .limit(limit);
  return rows.map((r) => ({
    number: r.number,
    createdAt: r.createdAt,
    change: JSON.parse(r.change) as VersionChange,
    completeness: r.completeness,
  }));
}

export async function getVersion(
  db: AppDb,
  userId: string,
  number: number,
): Promise<{
  number: number;
  content: ResumeContent;
  createdAt: Date;
  change: VersionChange;
} | null> {
  const row = await findVersion(db, userId, number);
  if (!row) return null;
  return {
    number: row.number,
    content: parseContent(row.content),
    createdAt: row.createdAt,
    change: JSON.parse(row.change) as VersionChange,
  };
}

export async function getApplyCheck(
  db: AppDb,
  userId: string,
): Promise<{
  percent: number;
  missing: CompletenessPart[];
  canApply: boolean;
  versionId: string | null;
}> {
  const state = await getResume(db, userId);
  const { percent, missing } = completeness(state.content, state.jobIntention);
  const row = await findVersion(db, userId, state.version);
  return {
    percent,
    missing,
    canApply: canApply(percent),
    versionId: row?.id ?? null,
  };
}
