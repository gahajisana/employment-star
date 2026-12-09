// Message centre service layer (F24-F26). Every application event leaves
// a message so the student always knows where they stand.
import { and, count, desc, eq, isNull, lt, or } from "drizzle-orm";

import type { AppDb } from "../db/index.server";
import {
  applications,
  jobs,
  messages,
  type ApplicationRecord,
  type MessageRecord,
} from "../db/schema";
import type { InterviewPayload, MessageType } from "./types";

export const MESSAGES_PAGE_SIZE = 20;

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
    .leftJoin(applications, eq(messages.applicationId, applications.id))
    .where(and(eq(messages.id, messageId), eq(messages.userId, userId)))
    .limit(1);
  return row ? { ...row.message, jobId: row.jobId } : null;
}

/** Per-tab unread counts for the badges (F24). */
export async function unreadCounts(
  db: AppDb,
  userId: string,
): Promise<Record<MessageType, number>> {
  const rows = await db
    .select({ type: messages.type, n: count() })
    .from(messages)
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

/** Newest first within one tab; cursor is the last createdAt+id pair. */
export async function listMessages(
  db: AppDb,
  userId: string,
  type: MessageType,
  options: { cursor?: string; limit?: number } = {},
): Promise<{ items: MessageRecord[]; nextCursor: string | null }> {
  const limit = options.limit ?? MESSAGES_PAGE_SIZE;
  const conditions = [eq(messages.userId, userId), eq(messages.type, type)];
  if (options.cursor) {
    const [createdAt, id] = options.cursor.split("_");
    const ts = Number(createdAt);
    if (Number.isFinite(ts)) {
      conditions.push(
        or(
          lt(messages.createdAt, new Date(ts)),
          and(eq(messages.createdAt, new Date(ts)), lt(messages.id, id)),
        )!,
      );
    }
  }
  const rows = await db
    .select()
    .from(messages)
    .where(and(...conditions))
    .orderBy(desc(messages.createdAt), desc(messages.id))
    .limit(limit + 1);
  const pageRows = rows.slice(0, limit);
  const last = pageRows.at(-1);
  return {
    items: pageRows,
    nextCursor:
      rows.length > limit && last
        ? `${last.createdAt.getTime()}_${last.id}`
        : null,
  };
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
