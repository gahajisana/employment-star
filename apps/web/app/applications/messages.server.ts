// Message centre service layer (F24-F26). Every application event leaves
// a message so the student always knows where they stand.
import {
  and,
  asc,
  desc,
  eq,
  inArray,
  isNull,
  lt,
  lte,
  or,
  sql,
} from "drizzle-orm";

import type { AppDb } from "@employment-star/db";
import {
  applications,
  companies,
  jobs,
  messages,
  type ApplicationRecord,
  type MessageRecord,
} from "@employment-star/db/schema";
import { parseInboxCursor } from "./cursor";
import type { InterviewPayload, MessageType } from "./types";

export const MESSAGES_PAGE_SIZE = 20;

function ownedApplicationForMessage(userId: string) {
  return and(
    eq(messages.applicationId, applications.id),
    eq(applications.userId, userId),
  );
}

/** Status transitions become application_progress messages (F24). */
export async function writeApplicationProgressMessage(
  db: AppDb,
  application: ApplicationRecord,
): Promise<MessageRecord> {
  const [job] = await db
    .select({ title: jobs.titleId })
    .from(jobs)
    .where(eq(jobs.id, application.jobId))
    .limit(1);
  const record: MessageRecord = {
    id: crypto.randomUUID(),
    userId: application.userId,
    applicationId: application.id,
    type: "application_progress",
    // Glossary keys, not prose: the UI renders them in the active language.
    title: "applicationStatusUpdate",
    body: "yourApplicationToJobIsNowStatus",
    // Var names match the glossary template: "...to {job} is now {status}."
    payload: {
      status: application.status,
      job: job?.title ?? "",
    },
    readAt: null,
    createdAt: new Date(),
  };
  await db.insert(messages).values(record);
  return record;
}

/** Interview invitation with time/format/state payload (F25). */
export async function writeInterviewMessage(
  db: AppDb,
  application: ApplicationRecord,
  payload: InterviewPayload,
): Promise<MessageRecord> {
  const record: MessageRecord = {
    id: crypto.randomUUID(),
    userId: application.userId,
    applicationId: application.id,
    type: "interview",
    title: "interviewInvitation",
    body: "youAreInvitedToAnInterview",
    payload,
    readAt: null,
    createdAt: new Date(),
  };
  await db.insert(messages).values(record);
  return record;
}

export async function getMessage(
  db: AppDb,
  userId: string,
  messageId: string,
): Promise<(MessageRecord & { jobId: string | null }) | null> {
  const [row] = await db
    .select({
      message: messages,
      jobId: applications.jobId,
    })
    .from(messages)
    .leftJoin(applications, ownedApplicationForMessage(userId))
    .where(and(eq(messages.id, messageId), eq(messages.userId, userId)))
    .limit(1);
  return row ? { ...row.message, jobId: row.jobId } : null;
}

/** Progress counts unread applications; the other tabs count individual messages. */
export async function unreadCounts(
  db: AppDb,
  userId: string,
): Promise<Record<MessageType, number>> {
  const rows = await db
    .select({
      type: messages.type,
      n: sql`count(distinct case when ${messages.type} = 'application_progress' then ${applications.id} else ${messages.id} end)`.mapWith(
        Number,
      ),
    })
    .from(messages)
    .leftJoin(applications, ownedApplicationForMessage(userId))
    .where(and(eq(messages.userId, userId), isNull(messages.readAt)))
    .groupBy(messages.type);
  const result: Record<MessageType, number> = {
    application_progress: 0,
    interview: 0,
    system: 0,
  };
  for (const r of rows) result[r.type] = r.n;
  return result;
}

export type InboxMessage = MessageRecord & {
  jobTitle: string | null;
  jobTitleEn: string | null;
  company: string | null;
};

/** Newest first within one tab; cursor is the last createdAt+id pair. */
export async function listMessages(
  db: AppDb,
  userId: string,
  type: MessageType,
  options: { cursor?: string; limit?: number } = {},
): Promise<{ items: InboxMessage[]; nextCursor: string | null }> {
  const limit = options.limit ?? MESSAGES_PAGE_SIZE;
  const conditions = [eq(messages.userId, userId), eq(messages.type, type)];
  const cursor = parseInboxCursor(options.cursor);
  if (cursor) {
    conditions.push(
      or(
        lt(messages.createdAt, cursor.date),
        and(eq(messages.createdAt, cursor.date), lt(messages.id, cursor.id)),
      )!,
    );
  }
  const rows = await db
    .select({
      message: messages,
      jobTitle: jobs.titleId,
      jobTitleEn: jobs.titleEn,
      company: companies.name,
    })
    .from(messages)
    .leftJoin(applications, ownedApplicationForMessage(userId))
    .leftJoin(jobs, eq(applications.jobId, jobs.id))
    .leftJoin(companies, eq(jobs.companyId, companies.id))
    .where(and(...conditions))
    .orderBy(desc(messages.createdAt), desc(messages.id))
    .limit(limit + 1);
  const pageRows = rows.slice(0, limit);
  const last = pageRows.at(-1)?.message;
  return {
    items: pageRows.map(({ message, ...job }) => ({ ...message, ...job })),
    nextCursor:
      rows.length > limit && last
        ? `${last.createdAt.getTime()}_${last.id}`
        : null,
  };
}

export function listApplicationMessages(db: AppDb, userId: string, id: string) {
  return db
    .select()
    .from(messages)
    .where(
      and(
        eq(messages.userId, userId),
        eq(messages.applicationId, id),
        inArray(messages.type, ["application_progress", "interview"]),
      ),
    )
    .orderBy(asc(messages.createdAt), asc(messages.id));
}

/** Mark updates shown in the trace, leaving updates received since then unread. */
export async function markApplicationProgressRead(
  db: AppDb,
  userId: string,
  applicationId: string,
  through: { date: Date; id: string },
): Promise<void> {
  await db
    .update(messages)
    .set({ readAt: new Date() })
    .where(
      and(
        eq(messages.userId, userId),
        eq(messages.applicationId, applicationId),
        eq(messages.type, "application_progress"),
        isNull(messages.readAt),
        or(
          lt(messages.createdAt, through.date),
          and(
            eq(messages.createdAt, through.date),
            lte(messages.id, through.id),
          ),
        ),
      ),
    );
}

export async function markAllRead(db: AppDb, userId: string): Promise<void> {
  await db
    .update(messages)
    .set({ readAt: new Date() })
    .where(and(eq(messages.userId, userId), isNull(messages.readAt)));
}

export async function markRead(
  db: AppDb,
  userId: string,
  messageId: string,
): Promise<void> {
  await db
    .update(messages)
    .set({ readAt: new Date() })
    .where(
      and(
        eq(messages.id, messageId),
        eq(messages.userId, userId),
        isNull(messages.readAt),
      ),
    );
}
